package services

import (
	"context"

	"mapup-fleet-tracking/internal/models"

	"github.com/jackc/pgx/v5/pgxpool"
)

type VehicleService struct {
	DB *pgxpool.Pool
}

func NewVehicleService(db *pgxpool.Pool) *VehicleService {
	return &VehicleService{
		DB: db,
	}
}

// Register a new vehicle in PostgreSQL.
func (s *VehicleService) CreateVehicle(
	ctx context.Context,
	vehicle models.Vehicle,
) (*models.Vehicle, error) {

	query := `
		INSERT INTO public.vehicles (
			vehicle_number,
			driver_name,
			vehicle_type,
			phone
		)
		VALUES ($1, $2, $3, $4)
		RETURNING id, vehicle_number, driver_name,
		          vehicle_type, phone, created_at
	`

	var createdVehicle models.Vehicle

	err := s.DB.QueryRow(
		ctx,
		query,
		vehicle.VehicleNumber,
		vehicle.DriverName,
		vehicle.VehicleType,
		vehicle.Phone,
	).Scan(
		&createdVehicle.ID,
		&createdVehicle.VehicleNumber,
		&createdVehicle.DriverName,
		&createdVehicle.VehicleType,
		&createdVehicle.Phone,
		&createdVehicle.CreatedAt,
	)

	if err != nil {
		return nil, err
	}

	return &createdVehicle, nil
}

// Retrieve all registered vehicles.
func (s *VehicleService) GetVehicles(
	ctx context.Context,
) ([]models.Vehicle, error) {

	query := `
		SELECT
			id,
			vehicle_number,
			driver_name,
			vehicle_type,
			phone,
			created_at
		FROM public.vehicles
		ORDER BY created_at DESC
	`

	rows, err := s.DB.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	vehicles := make([]models.Vehicle, 0)

	for rows.Next() {
		var vehicle models.Vehicle

		err := rows.Scan(
			&vehicle.ID,
			&vehicle.VehicleNumber,
			&vehicle.DriverName,
			&vehicle.VehicleType,
			&vehicle.Phone,
			&vehicle.CreatedAt,
		)

		if err != nil {
			return nil, err
		}

		vehicles = append(vehicles, vehicle)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return vehicles, nil
}
