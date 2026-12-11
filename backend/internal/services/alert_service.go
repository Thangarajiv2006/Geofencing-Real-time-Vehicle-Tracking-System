package services

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type AlertService struct {
	DB *pgxpool.Pool
}

func NewAlertService(db *pgxpool.Pool) *AlertService {
	return &AlertService{DB: db}
}

type ConfigureAlertResult struct {
	AlertID    string  `json:"alert_id"`
	GeofenceID string  `json:"geofence_id"`
	VehicleID  *string `json:"vehicle_id"`
	EventType  string  `json:"event_type"`
	Status     string  `json:"status"`
	TimeNS     string  `json:"time_ns"`
}

type ViolationDetails struct {
	ID            string    `json:"id"`
	VehicleID     string    `json:"vehicle_id"`
	VehicleNumber string    `json:"vehicle_number"`
	GeofenceID    string    `json:"geofence_id"`
	GeofenceName  string    `json:"geofence_name"`
	EventType     string    `json:"event_type"`
	Latitude      float64   `json:"latitude"`
	Longitude     float64   `json:"longitude"`
	Timestamp     time.Time `json:"timestamp"`
}

type ViolationsHistoryResult struct {
	Violations []ViolationDetails `json:"violations"`
	TotalCount int                `json:"total_count"`
	TimeNS     string             `json:"time_ns"`
}

func (s *AlertService) ConfigureAlert(
	ctx context.Context,
	geofenceID string,
	vehicleID *string,
	eventType string,
) (*ConfigureAlertResult, error) {
	var result ConfigureAlertResult

	err := s.DB.QueryRow(ctx, `
		INSERT INTO public.alert_rules (
			geofence_id,
			vehicle_id,
			event_type
		)
		VALUES ($1, $2, $3)
		RETURNING id, geofence_id, vehicle_id, event_type
	`, geofenceID, vehicleID, eventType).Scan(
		&result.AlertID,
		&result.GeofenceID,
		&result.VehicleID,
		&result.EventType,
	)

	if err != nil {
		return nil, fmt.Errorf("configure alert: %w", err)
	}

	result.Status = "active"

	return &result, nil
}

type AlertDetails struct {
	AlertID       string    `json:"alert_id"`
	GeofenceID    string    `json:"geofence_id"`
	GeofenceName  string    `json:"geofence_name"`
	VehicleID     *string   `json:"vehicle_id"`
	VehicleNumber *string   `json:"vehicle_number"`
	EventType     string    `json:"event_type"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

type GetAlertsResult struct {
	Alerts []AlertDetails `json:"alerts"`
	TimeNS string         `json:"time_ns"`
}

func (s *AlertService) GetAlerts(
	ctx context.Context,
	geofenceID string,
	vehicleID string,
) (*GetAlertsResult, error) {

	query := `
		SELECT
			ar.id,
			ar.geofence_id,
			g.name,
			ar.vehicle_id,
			v.vehicle_number,
			ar.event_type,
			ar.created_at
		FROM public.alert_rules ar
		JOIN public.geofences g ON g.id = ar.geofence_id
		LEFT JOIN public.vehicles v ON v.id = ar.vehicle_id
		WHERE
			($1 = '' OR ar.geofence_id::text = $1)
			AND
			($2 = '' OR ar.vehicle_id::text = $2)
		ORDER BY ar.created_at DESC
	`

	rows, err := s.DB.Query(ctx, query, geofenceID, vehicleID)
	if err != nil {
		return nil, fmt.Errorf("retrieve alerts: %w", err)
	}
	defer rows.Close()

	result := &GetAlertsResult{
		Alerts: make([]AlertDetails, 0),
	}

	for rows.Next() {
		var alert AlertDetails

		err := rows.Scan(
			&alert.AlertID,
			&alert.GeofenceID,
			&alert.GeofenceName,
			&alert.VehicleID,
			&alert.VehicleNumber,
			&alert.EventType,
			&alert.CreatedAt,
		)

		if err != nil {
			return nil, fmt.Errorf("scan alert: %w", err)
		}

		alert.Status = "active"
		result.Alerts = append(result.Alerts, alert)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read alerts: %w", err)
	}

	return result, nil
}

func (s *AlertService) GetViolationsHistory(
	ctx context.Context,
	vehicleID string,
	geofenceID string,
	startDate string,
	endDate string,
	limit int,
) (*ViolationsHistoryResult, error) {

	result := &ViolationsHistoryResult{
		Violations: []ViolationDetails{},
	}

	// Count all matching violation records.
	countQuery := `
        SELECT COUNT(*)
        FROM public.alert_events ae
        WHERE ($1 = '' OR ae.vehicle_id::text = $1)
          AND ($2 = '' OR ae.geofence_id::text = $2)
          AND ($3 = '' OR ae.occurred_at >= $3::timestamptz)
          AND ($4 = '' OR ae.occurred_at <= $4::timestamptz)
    `

	err := s.DB.QueryRow(
		ctx,
		countQuery,
		vehicleID,
		geofenceID,
		startDate,
		endDate,
	).Scan(&result.TotalCount)

	if err != nil {
		return nil, fmt.Errorf("count violations: %w", err)
	}

	// Retrieve matching violation records.
	query := `
        SELECT
            ae.id,
            ae.vehicle_id,
            v.vehicle_number,
            ae.geofence_id,
            g.name,
            ae.event_type,
            extensions.ST_Y(ae.location) AS latitude,
            extensions.ST_X(ae.location) AS longitude,
            ae.occurred_at
        FROM public.alert_events ae
        JOIN public.vehicles v ON v.id = ae.vehicle_id
        JOIN public.geofences g ON g.id = ae.geofence_id
        WHERE ($1 = '' OR ae.vehicle_id::text = $1)
          AND ($2 = '' OR ae.geofence_id::text = $2)
          AND ($3 = '' OR ae.occurred_at >= $3::timestamptz)
          AND ($4 = '' OR ae.occurred_at <= $4::timestamptz)
        ORDER BY ae.occurred_at DESC
        LIMIT $5
    `

	rows, err := s.DB.Query(
		ctx,
		query,
		vehicleID,
		geofenceID,
		startDate,
		endDate,
		limit,
	)

	if err != nil {
		return nil, fmt.Errorf("get violations: %w", err)
	}

	defer rows.Close()

	for rows.Next() {
		var violation ViolationDetails

		err := rows.Scan(
			&violation.ID,
			&violation.VehicleID,
			&violation.VehicleNumber,
			&violation.GeofenceID,
			&violation.GeofenceName,
			&violation.EventType,
			&violation.Latitude,
			&violation.Longitude,
			&violation.Timestamp,
		)

		if err != nil {
			return nil, fmt.Errorf("scan violation: %w", err)
		}

		result.Violations = append(result.Violations, violation)
	}

	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate violations: %w", err)
	}

	return result, nil
}
