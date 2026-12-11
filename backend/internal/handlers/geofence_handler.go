package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"math"
	"net/http"
	"strings"
	"time"

	"mapup-fleet-tracking/internal/models"
	"mapup-fleet-tracking/internal/services"
)

type GeofenceHandler struct {
	Service *services.GeofenceService
}

func NewGeofenceHandler(service *services.GeofenceService) *GeofenceHandler {
	return &GeofenceHandler{
		Service: service,
	}
}

var validGeofenceCategories = map[string]bool{
	"delivery_zone":   true,
	"restricted_zone": true,
	"toll_zone":       true,
	"customer_area":   true,
}

// POST /geofences
func (h *GeofenceHandler) CreateGeofence(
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

	var request struct {
		Name        string      `json:"name"`
		Description string      `json:"description"`
		Coordinates [][]float64 `json:"coordinates"`
		Category    string      `json:"category"`
	}

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&request); err != nil {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Invalid JSON request",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	var extra interface{}
	if err := decoder.Decode(&extra); err != io.EOF {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Request must contain only one JSON object",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// Normalize text fields.
	request.Name = strings.TrimSpace(request.Name)
	request.Category = strings.TrimSpace(request.Category)
	request.Description = strings.TrimSpace(request.Description)

	// Validate required fields.
	if request.Name == "" {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Geofence name is required",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	if !validGeofenceCategories[request.Category] {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Invalid geofence category",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// A closed polygon needs at least 4 points:
	// 3 distinct vertices plus the repeated first point.
	if len(request.Coordinates) < 4 {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Polygon must contain at least 4 coordinate pairs",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	coordinates := make([][2]float64, 0, len(request.Coordinates))
	for _, point := range request.Coordinates {
		if len(point) != 2 {
			sendJSON(w, http.StatusBadRequest, APIResponse{
				Success: false,
				Message: "Each coordinate must contain exactly a latitude and longitude",
				TimeNS:  elapsedNS(start),
			})
			return
		}

		latitude := point[0]
		longitude := point[1]

		if math.IsNaN(latitude) || math.IsInf(latitude, 0) ||
			math.IsNaN(longitude) || math.IsInf(longitude, 0) ||
			latitude < -90 || latitude > 90 ||
			longitude < -180 || longitude > 180 {

			sendJSON(w, http.StatusBadRequest, APIResponse{
				Success: false,
				Message: "Invalid latitude or longitude",
				TimeNS:  elapsedNS(start),
			})
			return
		}
		coordinates = append(coordinates, [2]float64{latitude, longitude})
	}

	geofence := models.Geofence{
		Name:        request.Name,
		Description: request.Description,
		Category:    request.Category,
		Coordinates: coordinates,
	}

	// Ensure the polygon is closed.
	first := geofence.Coordinates[0]
	last := geofence.Coordinates[len(geofence.Coordinates)-1]

	if first != last {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Polygon must be closed: first and last coordinates must match",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	// Ensure there are at least 3 distinct vertices.
	uniquePoints := make(map[[2]float64]bool)

	for _, point := range geofence.Coordinates[:len(geofence.Coordinates)-1] {
		uniquePoints[point] = true
	}

	if len(uniquePoints) < 3 {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Polygon must have at least 3 distinct vertices",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	created, err := h.Service.CreateGeofence(ctx, geofence)

	if err != nil {
		if errors.Is(err, services.ErrInvalidPolygon) {
			sendJSON(w, http.StatusBadRequest, APIResponse{
				Success: false,
				Message: "Polygon geometry is invalid",
				TimeNS:  elapsedNS(start),
			})
			return
		}

		log.Printf("Geofence creation failed: %v", err)

		sendJSON(w, http.StatusInternalServerError, APIResponse{
			Success: false,
			Message: "Failed to create geofence",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	sendJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      created.ID,
		"name":    created.Name,
		"status":  "active",
		"time_ns": elapsedNS(start),
	})
}

// GET /geofences
// GET /geofences?category=restricted_zone
func (h *GeofenceHandler) GetGeofences(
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

	category := strings.TrimSpace(r.URL.Query().Get("category"))

	if category != "" && !validGeofenceCategories[category] {
		sendJSON(w, http.StatusBadRequest, APIResponse{
			Success: false,
			Message: "Invalid geofence category filter",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	geofences, err := h.Service.GetGeofences(ctx, category)

	if err != nil {
		log.Printf("Geofence retrieval failed: %v", err)

		sendJSON(w, http.StatusInternalServerError, APIResponse{
			Success: false,
			Message: "Failed to retrieve geofences",
			TimeNS:  elapsedNS(start),
		})
		return
	}

	sendJSON(w, http.StatusOK, map[string]interface{}{
		"geofences": geofences,
		"time_ns":   elapsedNS(start),
	})
}
