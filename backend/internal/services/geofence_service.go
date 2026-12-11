package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"mapup-fleet-tracking/internal/models"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrInvalidPolygon = errors.New("invalid polygon geometry")

type GeofenceService struct {
	DB *pgxpool.Pool
}

func NewGeofenceService(db *pgxpool.Pool) *GeofenceService {
	return &GeofenceService{
		DB: db,
	}
}

// Converts API coordinates [latitude, longitude]
// into a PostGIS WKT polygon using longitude latitude order.
func coordinatesToWKT(coordinates [][2]float64) string {
	var builder strings.Builder

	builder.WriteString("POLYGON((")

	for i, coordinate := range coordinates {
		if i > 0 {
			builder.WriteString(", ")
		}

		latitude := coordinate[0]
		longitude := coordinate[1]

		builder.WriteString(
			strconv.FormatFloat(longitude, 'f', -1, 64) + " " +
				strconv.FormatFloat(latitude, 'f', -1, 64),
		)
	}

	builder.WriteString("))")

	return builder.String()
}

// Create a new geofence.
func (s *GeofenceService) CreateGeofence(
	ctx context.Context,
	geofence models.Geofence,
) (*models.Geofence, error) {

	wkt := coordinatesToWKT(geofence.Coordinates)

	// Ask PostGIS to validate the polygon.
	var isValid bool

	err := s.DB.QueryRow(
		ctx,
		`SELECT extensions.ST_IsValid(
			extensions.ST_GeomFromText($1, 4326)
		)`,
		wkt,
	).Scan(&isValid)

	if err != nil {
		return nil, err
	}

	if !isValid {
		return nil, ErrInvalidPolygon
	}

	query := `
		INSERT INTO public.geofences (
			name,
			category,
			description,
			boundary
		)
		VALUES (
			$1,
			$2,
			$3,
			extensions.ST_GeomFromText($4, 4326)
		)
		RETURNING
			id,
			name,
			category,
			COALESCE(description, ''),
			extensions.ST_AsGeoJSON(boundary),
			created_at
	`

	var created models.Geofence
	var geoJSON string

	err = s.DB.QueryRow(
		ctx,
		query,
		geofence.Name,
		geofence.Category,
		geofence.Description,
		wkt,
	).Scan(
		&created.ID,
		&created.Name,
		&created.Category,
		&created.Description,
		&geoJSON,
		&created.CreatedAt,
	)

	if err != nil {
		return nil, err
	}

	if err := decodePolygonCoordinates(geoJSON, &created.Coordinates); err != nil {
		return nil, err
	}

	return &created, nil
}

// Retrieve geofences, optionally filtered by category.
func (s *GeofenceService) GetGeofences(
	ctx context.Context,
	category string,
) ([]models.Geofence, error) {

	query := `
		SELECT
			id,
			name,
			category,
			COALESCE(description, ''),
			extensions.ST_AsGeoJSON(boundary),
			created_at
		FROM public.geofences
		WHERE ($1 = '' OR category = $1)
		ORDER BY created_at DESC
	`

	rows, err := s.DB.Query(ctx, query, category)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	geofences := make([]models.Geofence, 0)

	for rows.Next() {
		var geofence models.Geofence
		var geoJSON string

		err := rows.Scan(
			&geofence.ID,
			&geofence.Name,
			&geofence.Category,
			&geofence.Description,
			&geoJSON,
			&geofence.CreatedAt,
		)

		if err != nil {
			return nil, err
		}

		if err := decodePolygonCoordinates(
			geoJSON,
			&geofence.Coordinates,
		); err != nil {
			return nil, err
		}

		geofences = append(geofences, geofence)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return geofences, nil
}

// Convert GeoJSON polygon coordinates from [longitude, latitude]
// back to the API format [latitude, longitude].
func decodePolygonCoordinates(
	geoJSON string,
	result *[][2]float64,
) error {

	var geometry struct {
		Type        string        `json:"type"`
		Coordinates [][][]float64 `json:"coordinates"`
	}

	if err := json.Unmarshal([]byte(geoJSON), &geometry); err != nil {
		return err
	}

	if geometry.Type != "Polygon" || len(geometry.Coordinates) == 0 {
		return fmt.Errorf("unexpected geofence geometry")
	}

	// Our API currently supports one outer polygon ring.
	ring := geometry.Coordinates[0]

	coordinates := make([][2]float64, 0, len(ring))

	for _, point := range ring {
		if len(point) < 2 {
			return fmt.Errorf("invalid polygon coordinate")
		}

		longitude := point[0]
		latitude := point[1]

		coordinates = append(
			coordinates,
			[2]float64{latitude, longitude},
		)
	}

	*result = coordinates

	return nil
}

// Keep pgx imported for errors that may be handled by callers.
var _ = pgx.ErrNoRows
