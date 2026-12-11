package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"mapup-fleet-tracking/internal/services"
)

type LocationHandler struct {
	Service *services.LocationService
}

func NewLocationHandler(service *services.LocationService) *LocationHandler {
	return &LocationHandler{Service: service}
}

func elapsedNS(start time.Time) string {
	return strconv.FormatInt(time.Since(start).Nanoseconds(), 10)
}

type LocationRequest struct {
	VehicleID string   `json:"vehicle_id"`
	Latitude  *float64 `json:"latitude"`
	Longitude *float64 `json:"longitude"`
	Timestamp string   `json:"timestamp"`
}

type LocationErrorResponse struct {
	Error  string `json:"error"`
	TimeNS string `json:"time_ns"`
}

type LocationHistoryResponse struct {
	VehicleID string        `json:"vehicle_id"`
	Locations []interface{} `json:"locations"`
	TimeNS    string        `json:"time_ns"`
}

var locationUUIDPattern = regexp.MustCompile(
	`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`,
)

func sendLocationJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func sendLocationError(
	w http.ResponseWriter,
	status int,
	message string,
	start time.Time,
) {
	sendLocationJSON(w, status, LocationErrorResponse{
		Error:  message,
		TimeNS: elapsedNS(start),
	})
}

func (h *LocationHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := time.Now()

	switch {
	case r.URL.Path == "/vehicles/location":
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			sendLocationError(w, http.StatusMethodNotAllowed, "Method not allowed. Use POST.", start)
			return
		}
		h.createLocation(w, r, start)

	case strings.HasPrefix(r.URL.Path, "/vehicles/location/"):
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			sendLocationError(w, http.StatusMethodNotAllowed, "Method not allowed. Use GET.", start)
			return
		}
		h.getLocation(w, r, start)

	default:
		sendLocationError(w, http.StatusNotFound, "Location endpoint not found", start)
	}
}

func (h *LocationHandler) createLocation(
	w http.ResponseWriter,
	r *http.Request,
	start time.Time,
) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	var request LocationRequest
	if err := decoder.Decode(&request); err != nil {
		sendLocationError(w, http.StatusBadRequest, "Invalid JSON request body", start)
		return
	}

	var extra interface{}
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		sendLocationError(w, http.StatusBadRequest, "Request must contain only one JSON object", start)
		return
	}

	request.VehicleID = strings.TrimSpace(request.VehicleID)

	if !locationUUIDPattern.MatchString(request.VehicleID) {
		sendLocationError(w, http.StatusBadRequest, "A valid vehicle_id UUID is required", start)
		return
	}

	if request.Latitude == nil ||
		math.IsNaN(*request.Latitude) ||
		math.IsInf(*request.Latitude, 0) ||
		*request.Latitude < -90 || *request.Latitude > 90 {
		sendLocationError(w, http.StatusBadRequest, "Latitude must be between -90 and 90", start)
		return
	}

	if request.Longitude == nil ||
		math.IsNaN(*request.Longitude) ||
		math.IsInf(*request.Longitude, 0) ||
		*request.Longitude < -180 || *request.Longitude > 180 {
		sendLocationError(w, http.StatusBadRequest, "Longitude must be between -180 and 180", start)
		return
	}

	recordedAt, err := time.Parse(time.RFC3339Nano, strings.TrimSpace(request.Timestamp))
	if err != nil {
		sendLocationError(w, http.StatusBadRequest, "timestamp must be a valid ISO 8601 timestamp", start)
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	result, err := h.Service.SaveLocationAndCheckGeofences(
		ctx,
		request.VehicleID,
		*request.Latitude,
		*request.Longitude,
		recordedAt,
	)

	if errors.Is(err, services.ErrVehicleNotFound) {
		sendLocationError(w, http.StatusNotFound, "Vehicle not found", start)
		return
	}
	if err != nil {
		sendLocationError(w, http.StatusInternalServerError, "Failed to update vehicle location and geofence state", start)
		return
	}

	result.TimeNS = elapsedNS(start)
	sendLocationJSON(w, http.StatusOK, result)
}

func (h *LocationHandler) getLocation(
	w http.ResponseWriter,
	r *http.Request,
	start time.Time,
) {
	path := strings.Trim(strings.TrimPrefix(r.URL.Path, "/vehicles/location/"), "/")
	parts := strings.Split(path, "/")

	if len(parts) == 0 || len(parts) > 2 || parts[0] == "" {
		sendLocationError(w, http.StatusBadRequest, "Invalid location endpoint path", start)
		return
	}

	vehicleID := parts[0]
	if !locationUUIDPattern.MatchString(vehicleID) {
		sendLocationError(w, http.StatusBadRequest, "Invalid vehicle ID", start)
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	// The assessment's GET endpoint returns the current location.
	// /latest is retained as an alias for compatibility.
	if len(parts) == 1 || (len(parts) == 2 && parts[1] == "latest") {
		result, err := h.Service.GetCurrentLocation(ctx, vehicleID)

		if errors.Is(err, services.ErrVehicleNotFound) {
			sendLocationError(w, http.StatusNotFound, "Vehicle not found", start)
			return
		}
		if errors.Is(err, services.ErrLocationNotFound) {
			sendLocationError(w, http.StatusNotFound, "No location found for this vehicle", start)
			return
		}
		if err != nil {
			sendLocationError(w, http.StatusInternalServerError, "Failed to retrieve current vehicle location", start)
			return
		}

		result.TimeNS = elapsedNS(start)
		sendLocationJSON(w, http.StatusOK, result)
		return
	}

	// Preserve the previous history endpoint at /{vehicle_id}/history.
	if len(parts) == 2 && parts[1] == "history" {
		locations, err := h.Service.GetLocationHistory(ctx, vehicleID)
		if err != nil {
			sendLocationError(w, http.StatusInternalServerError, "Failed to retrieve location history", start)
			return
		}

		sendLocationJSON(w, http.StatusOK, map[string]interface{}{
			"vehicle_id": vehicleID,
			"locations":  locations,
			"time_ns":    elapsedNS(start),
		})
		return
	}

	sendLocationError(w, http.StatusNotFound, "Location endpoint not found", start)
}
