package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"mapup-fleet-tracking/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrVehicleNotFound = errors.New("vehicle not found")
var ErrLocationNotFound = errors.New("location not found")

type LocationService struct {
	DB             *pgxpool.Pool
	AlertPublisher AlertPublisher
}

// AlertPublisher allows LocationService to publish alerts
// without depending directly on the WebSocket implementation.
type AlertPublisher interface {
	Publish(message []byte) bool
}

func NewLocationService(db *pgxpool.Pool) *LocationService {
	return &LocationService{DB: db}
}

func (s *LocationService) SetAlertPublisher(publisher AlertPublisher) {
	s.AlertPublisher = publisher
}

type CurrentGeofence struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category,omitempty"`
	Status       string `json:"status,omitempty"`
}

type LocationUpdateResult struct {
	VehicleID        string            `json:"vehicle_id"`
	LocationUpdated  bool              `json:"location_updated"`
	CurrentGeofences []CurrentGeofence `json:"current_geofences"`
	TimeNS           string            `json:"time_ns"`
}

type AlertNotification struct {
	EventID   string    `json:"event_id"`
	EventType string    `json:"event_type"`
	Timestamp time.Time `json:"timestamp"`

	Vehicle struct {
		VehicleID     string `json:"vehicle_id"`
		VehicleNumber string `json:"vehicle_number"`
		DriverName    string `json:"driver_name"`
	} `json:"vehicle"`

	Geofence struct {
		GeofenceID   string `json:"geofence_id"`
		GeofenceName string `json:"geofence_name"`
		Category     string `json:"category"`
	} `json:"geofence"`

	Location struct {
		Latitude  float64 `json:"latitude"`
		Longitude float64 `json:"longitude"`
	} `json:"location"`
}

type CurrentVehicleLocation struct {
	Latitude  float64   `json:"latitude"`
	Longitude float64   `json:"longitude"`
	Timestamp time.Time `json:"timestamp"`
}

type CurrentLocationResult struct {
	VehicleID        string                 `json:"vehicle_id"`
	VehicleNumber    string                 `json:"vehicle_number"`
	CurrentLocation  CurrentVehicleLocation `json:"current_location"`
	CurrentGeofences []CurrentGeofence      `json:"current_geofences"`
	TimeNS           string                 `json:"time_ns"`
}

// SaveLocationAndCheckGeofences stores the GPS update, detects transitions,
// updates vehicle/geofence state, and creates configured alert events.
func (s *LocationService) SaveLocationAndCheckGeofences(
	ctx context.Context,
	vehicleID string,
	latitude float64,
	longitude float64,
	recordedAt time.Time,
) (*LocationUpdateResult, error) {

	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin location transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// Lock the vehicle row so concurrent updates for this vehicle
	// are processed in sequence.
	var exists bool
	err = tx.QueryRow(ctx,
		`SELECT EXISTS (
			SELECT 1 FROM public.vehicles WHERE id = $1
		)`,
		vehicleID,
	).Scan(&exists)

	if err != nil {
		return nil, fmt.Errorf("check vehicle: %w", err)
	}
	if !exists {
		return nil, ErrVehicleNotFound
	}

	var lockedVehicleID string
	err = tx.QueryRow(ctx,
		`SELECT id FROM public.vehicles WHERE id = $1 FOR UPDATE`,
		vehicleID,
	).Scan(&lockedVehicleID)

	if err != nil {
		return nil, fmt.Errorf("lock vehicle: %w", err)
	}

	// Save latitude/longitude and the PostGIS point.
	_, err = tx.Exec(ctx, `
		INSERT INTO public.vehicle_locations (
			vehicle_id, latitude, longitude, location, recorded_at
		)
		VALUES (
			$1, $2, $3,
			extensions.ST_SetSRID(
				extensions.ST_MakePoint($3, $2), 4326
			),
			$4
		)
	`, vehicleID, latitude, longitude, recordedAt)

	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return nil, ErrVehicleNotFound
		}
		return nil, fmt.Errorf("save location: %w", err)
	}

	// Find every geofence containing this vehicle's current point.
	rows, err := tx.Query(ctx, `
		SELECT
			id,
			name,
			category
		FROM public.geofences
		WHERE extensions.ST_Covers(
			boundary,
			extensions.ST_SetSRID(
				extensions.ST_MakePoint($1, $2), 4326
			)
		)
	`, longitude, latitude)

	if err != nil {
		return nil, fmt.Errorf("find current geofences: %w", err)
	}

	current := make(map[string]CurrentGeofence)
	for rows.Next() {
		var fence CurrentGeofence
		if err := rows.Scan(
			&fence.GeofenceID,
			&fence.GeofenceName,
			&fence.Category,
		); err != nil {
			rows.Close()
			return nil, fmt.Errorf("scan geofence: %w", err)
		}
		fence.Status = "inside"
		current[fence.GeofenceID] = fence
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, fmt.Errorf("read geofences: %w", err)
	}
	rows.Close()

	// Read the previous state for this vehicle.
	stateRows, err := tx.Query(ctx, `
		SELECT geofence_id, is_inside
		FROM public.vehicle_geofence_states
		WHERE vehicle_id = $1
		FOR UPDATE
	`, vehicleID)

	if err != nil {
		return nil, fmt.Errorf("read previous geofence states: %w", err)
	}

	previous := make(map[string]bool)
	for stateRows.Next() {
		var geofenceID string
		var isInside bool

		if err := stateRows.Scan(&geofenceID, &isInside); err != nil {
			stateRows.Close()
			return nil, fmt.Errorf("scan geofence state: %w", err)
		}
		previous[geofenceID] = isInside
	}
	if err := stateRows.Err(); err != nil {
		stateRows.Close()
		return nil, fmt.Errorf("read geofence states: %w", err)
	}
	stateRows.Close()

	// Process both currently occupied geofences and previously occupied
	// geofences. The latter are needed to detect exits.
	allGeofenceIDs := make(map[string]bool)
	for id := range current {
		allGeofenceIDs[id] = true
	}
	for id := range previous {
		allGeofenceIDs[id] = true
	}
	// Keep alert notifications until the database transaction commits.
	notifications := make([]AlertNotification, 0)
	for geofenceID := range allGeofenceIDs {
		_, isCurrentlyInside := current[geofenceID]
		wasInside := previous[geofenceID]

		// Store the latest state, including false for exited geofences.
		_, err := tx.Exec(ctx, `
			INSERT INTO public.vehicle_geofence_states (
				vehicle_id, geofence_id, is_inside, updated_at
			)
			VALUES ($1, $2, $3, $4)
			ON CONFLICT (vehicle_id, geofence_id)
			DO UPDATE SET
				is_inside = EXCLUDED.is_inside,
				updated_at = EXCLUDED.updated_at
		`, vehicleID, geofenceID, isCurrentlyInside, recordedAt)

		if err != nil {
			return nil, fmt.Errorf("update geofence state: %w", err)
		}

		// No transition means no event.
		if wasInside == isCurrentlyInside {
			continue
		}

		eventType := "exit"
		if isCurrentlyInside {
			eventType = "entry"
		}

		// Only create an event if an applicable alert rule exists.
		var hasRule bool
		err = tx.QueryRow(ctx, `
			SELECT EXISTS (
				SELECT 1
				FROM public.alert_rules
				WHERE geofence_id = $1
				AND (vehicle_id IS NULL OR vehicle_id = $2)
				AND (event_type = $3 OR event_type = 'both')
			)
		`, geofenceID, vehicleID, eventType).Scan(&hasRule)

		if err != nil {
			return nil, fmt.Errorf("check alert rule: %w", err)
		}

		if hasRule {
			var notification AlertNotification

			// Save the event and retrieve its generated ID and timestamp.
			err = tx.QueryRow(ctx, `
				INSERT INTO public.alert_events (
					vehicle_id,
					geofence_id,
					event_type,
					location,
					occurred_at
				)
				VALUES (
					$1, $2, $3,
					extensions.ST_SetSRID(
						extensions.ST_MakePoint($4, $5), 4326
					),
					$6
				)
				RETURNING id::text, occurred_at
			`,
				vehicleID,
				geofenceID,
				eventType,
				longitude,
				latitude,
				recordedAt,
			).Scan(
				&notification.EventID,
				&notification.Timestamp,
			)

			if err != nil {
				return nil, fmt.Errorf("create alert event: %w", err)
			}

			// Retrieve vehicle and geofence details for the notification.
			err = tx.QueryRow(ctx, `
				SELECT
					v.vehicle_number,
					COALESCE(v.driver_name, ''),
					g.name,
					g.category
				FROM public.vehicles v
				CROSS JOIN public.geofences g
				WHERE v.id = $1
				AND g.id = $2
			`,
				vehicleID,
				geofenceID,
			).Scan(
				&notification.Vehicle.VehicleNumber,
				&notification.Vehicle.DriverName,
				&notification.Geofence.GeofenceName,
				&notification.Geofence.Category,
			)

			if err != nil {
				return nil, fmt.Errorf("get alert notification details: %w", err)
			}

			// Build the notification payload.
			notification.EventType = eventType
			notification.Vehicle.VehicleID = vehicleID
			notification.Geofence.GeofenceID = geofenceID
			notification.Location.Latitude = latitude
			notification.Location.Longitude = longitude

			notifications = append(notifications, notification)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("commit location transaction: %w", err)
	}

	// Publish only after the database transaction succeeds.
	if s.AlertPublisher != nil {
		log.Println("WebSocket publisher is connected")
		log.Println("Number of notifications:", len(notifications))
		for _, notification := range notifications {
			log.Println("Publishing alert:", notification.EventID)
			message, err := json.Marshal(notification)
			if err != nil {
				log.Println("Failed to encode alert notification:", err)
				continue
			}

			if !s.AlertPublisher.Publish(message) {
				log.Println("Failed to queue WebSocket alert:", notification.EventID)
			}
		}
	}

	geofences := make([]CurrentGeofence, 0, len(current))
	for _, fence := range current {
		geofences = append(geofences, fence)
	}

	return &LocationUpdateResult{
		VehicleID:        vehicleID,
		LocationUpdated:  true,
		CurrentGeofences: geofences,
	}, nil
}

// GetCurrentLocation retrieves the latest location, vehicle number,
// and geofences containing that latest location.

func (s *LocationService) GetCurrentLocation(
	ctx context.Context,
	vehicleID string,
) (*CurrentLocationResult, error) {

	var result CurrentLocationResult

	// First verify that the vehicle exists.
	err := s.DB.QueryRow(ctx, `
		SELECT id, vehicle_number
		FROM public.vehicles
		WHERE id = $1
	`, vehicleID).Scan(
		&result.VehicleID,
		&result.VehicleNumber,
	)

	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrVehicleNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("get vehicle: %w", err)
	}

	// Then retrieve its latest GPS update.
	err = s.DB.QueryRow(ctx, `
		SELECT latitude, longitude, recorded_at
		FROM public.vehicle_locations
		WHERE vehicle_id = $1
		ORDER BY recorded_at DESC
		LIMIT 1
	`, vehicleID).Scan(
		&result.CurrentLocation.Latitude,
		&result.CurrentLocation.Longitude,
		&result.CurrentLocation.Timestamp,
	)

	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrLocationNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("get latest location: %w", err)
	}

	latitude := result.CurrentLocation.Latitude
	longitude := result.CurrentLocation.Longitude

	rows, err := s.DB.Query(ctx, `
		SELECT id, name, category
		FROM public.geofences
		WHERE extensions.ST_Covers(
			boundary,
			extensions.ST_SetSRID(
				extensions.ST_MakePoint($1, $2), 4326
			)
		)
	`, longitude, latitude)

	if err != nil {
		return nil, fmt.Errorf("get current geofences: %w", err)
	}
	defer rows.Close()

	result.CurrentGeofences = make([]CurrentGeofence, 0)

	for rows.Next() {
		var fence CurrentGeofence

		if err := rows.Scan(
			&fence.GeofenceID,
			&fence.GeofenceName,
			&fence.Category,
		); err != nil {
			return nil, fmt.Errorf("scan current geofence: %w", err)
		}

		result.CurrentGeofences = append(result.CurrentGeofences, fence)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read current geofences: %w", err)
	}

	return &result, nil
}

// SaveLocation stores a GPS update using the supplied timestamp.
// Kept for compatibility with any existing callers.
func (s *LocationService) SaveLocation(
	ctx context.Context,
	vehicleID string,
	latitude float64,
	longitude float64,
) (*models.VehicleLocation, error) {
	return nil, errors.New("use SaveLocationAndCheckGeofences for location updates")
}

// GetLocationHistory retrieves a vehicle's recorded locations.
func (s *LocationService) GetLocationHistory(
	ctx context.Context,
	vehicleID string,
) ([]models.VehicleLocation, error) {
	query := `
		SELECT id, vehicle_id, latitude, longitude, recorded_at
		FROM public.vehicle_locations
		WHERE vehicle_id = $1
		ORDER BY recorded_at DESC
	`
	rows, err := s.DB.Query(ctx, query, vehicleID)
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve location history: %w", err)
	}
	defer rows.Close()

	locations := make([]models.VehicleLocation, 0)
	for rows.Next() {
		var location models.VehicleLocation
		if err := rows.Scan(
			&location.ID,
			&location.VehicleID,
			&location.Latitude,
			&location.Longitude,
			&location.RecordedAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan location: %w", err)
		}
		locations = append(locations, location)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return locations, nil
}

// GetLatestLocation retrieves the most recent vehicle location.
func (s *LocationService) GetLatestLocation(
	ctx context.Context,
	vehicleID string,
) (*models.VehicleLocation, error) {
	var location models.VehicleLocation

	err := s.DB.QueryRow(ctx, `
		SELECT id, vehicle_id, latitude, longitude, recorded_at
		FROM public.vehicle_locations
		WHERE vehicle_id = $1
		ORDER BY recorded_at DESC
		LIMIT 1
	`, vehicleID).Scan(
		&location.ID,
		&location.VehicleID,
		&location.Latitude,
		&location.Longitude,
		&location.RecordedAt,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrLocationNotFound
		}
		return nil, fmt.Errorf("failed to retrieve latest location: %w", err)
	}
	return &location, nil
}
