package models

import "time"

// Vehicle represents a registered vehicle.
type Vehicle struct {
	ID            string    `json:"id"`
	VehicleNumber string    `json:"vehicle_number"`
	DriverName    string    `json:"driver_name"`
	VehicleType   string    `json:"vehicle_type"`
	Phone         string    `json:"phone"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

// Geofence represents a polygonal geographic boundary.
type Geofence struct {
	ID          string       `json:"id"`
	Name        string       `json:"name"`
	Category    string       `json:"category"`
	Description string       `json:"description,omitempty"`
	Coordinates [][2]float64 `json:"coordinates"`
	CreatedAt   time.Time    `json:"created_at"`
}

// VehicleLocation represents a GPS location update.
type VehicleLocation struct {
	ID         string    `json:"id"`
	VehicleID  string    `json:"vehicle_id"`
	Latitude   float64   `json:"latitude"`
	Longitude  float64   `json:"longitude"`
	RecordedAt time.Time `json:"recorded_at"`
}

// VehicleGeofenceState tracks whether a vehicle is inside a geofence.
type VehicleGeofenceState struct {
	ID         string    `json:"id"`
	VehicleID  string    `json:"vehicle_id"`
	GeofenceID string    `json:"geofence_id"`
	IsInside   bool      `json:"is_inside"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// AlertRule represents an alert configuration.
type AlertRule struct {
	ID         string    `json:"id"`
	GeofenceID string    `json:"geofence_id"`
	VehicleID  *string   `json:"vehicle_id,omitempty"`
	EventType  string    `json:"event_type"`
	CreatedAt  time.Time `json:"created_at"`
}

// AlertEvent represents a generated entry or exit alert.
type AlertEvent struct {
	ID         string    `json:"id"`
	VehicleID  string    `json:"vehicle_id"`
	GeofenceID string    `json:"geofence_id"`
	EventType  string    `json:"event_type"`
	Latitude   float64   `json:"latitude"`
	Longitude  float64   `json:"longitude"`
	OccurredAt time.Time `json:"occurred_at"`
}
