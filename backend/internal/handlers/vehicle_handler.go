package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"mapup-fleet-tracking/internal/models"
	"mapup-fleet-tracking/internal/services"

	"github.com/jackc/pgx/v5/pgconn"
)

type VehicleHandler struct {
	Service *services.VehicleService
}

func contextWithTimeout(r *http.Request) (context.Context, context.CancelFunc) {
	return context.WithTimeout(r.Context(), 5*time.Second)
}

func NewVehicleHandler(service *services.VehicleService) *VehicleHandler {
	return &VehicleHandler{
		Service: service,
	}
}

type APIResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
	TimeNS  string      `json:"time_ns"`
}

func sendJSON(
	w http.ResponseWriter,
	status int,
	response interface{},
) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(response)
}

// POST /vehicles
func (h *VehicleHandler) CreateVehicle(
	w http.ResponseWriter,
	r *http.Request,
) {
	start := time.Now()

	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, APIResponse{
			Success: false,
			Message: "Method not allowed",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	defer r.Body.Close()

	var vehicle models.Vehicle

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&vehicle); err != nil {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Invalid JSON request",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// Reject additional JSON values after the first object.
	var extra interface{}
	if err := decoder.Decode(&extra); err != io.EOF {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Request must contain only one JSON object",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// Normalize input values.
	vehicle.VehicleNumber = strings.ToUpper(strings.TrimSpace(vehicle.VehicleNumber))
	vehicle.DriverName = strings.TrimSpace(vehicle.DriverName)
	vehicle.VehicleType = strings.TrimSpace(vehicle.VehicleType)
	vehicle.Phone = strings.TrimSpace(vehicle.Phone)

	// Validate required fields.
	if vehicle.VehicleNumber == "" ||
		vehicle.DriverName == "" ||
		vehicle.VehicleType == "" ||
		vehicle.Phone == "" {

		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "All fields are required",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// Create vehicle with a request timeout.
	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	createdVehicle, err := h.Service.CreateVehicle(ctx, vehicle)

	if err != nil {
		var pgErr *pgconn.PgError

		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			sendJSON(w, http.StatusConflict, APIResponse{
				Success: false,
				Message: "Vehicle number already exists",
				TimeNS:  elapsedNS(start),
			})
			return
		}

		log.Printf("Vehicle registration failed: %v", err)

		sendJSON(w, http.StatusInternalServerError, APIResponse{
			Success: false,
			Message: "Failed to register vehicle",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	createdVehicle.Status = "active"
	sendJSON(w, http.StatusCreated, map[string]interface{}{
		"id":             createdVehicle.ID,
		"vehicle_number": createdVehicle.VehicleNumber,
		"status":         createdVehicle.Status,
		"time_ns":        elapsedNS(start),
	})
}

// GET /vehicles
func (h *VehicleHandler) GetVehicles(
	w http.ResponseWriter,
	r *http.Request,
) {
	start := time.Now()

	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, APIResponse{
			Success: false,
			Message: "Method not allowed",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	vehicles, err := h.Service.GetVehicles(ctx)

	if err != nil {
		log.Printf("Vehicle retrieval failed: %v", err)

		sendJSON(w, http.StatusInternalServerError, APIResponse{
			Success: false,
			Message: "Failed to retrieve vehicles",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	for i := range vehicles {
		vehicles[i].Status = "active"
	}

	sendJSON(w, http.StatusOK, map[string]interface{}{
		"vehicles": vehicles,
		"time_ns":  elapsedNS(start),
	})
}
