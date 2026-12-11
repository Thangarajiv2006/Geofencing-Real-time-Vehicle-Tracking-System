package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"mapup-fleet-tracking/internal/services"

	"github.com/jackc/pgx/v5/pgconn"
)

type AlertHandler struct {
	Service *services.AlertService
}

func NewAlertHandler(service *services.AlertService) *AlertHandler {
	return &AlertHandler{Service: service}
}

type ConfigureAlertRequest struct {
	GeofenceID string  `json:"geofence_id"`
	VehicleID  *string `json:"vehicle_id"`
	EventType  string  `json:"event_type"`
}

var alertUUIDPattern = regexp.MustCompile(
	`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`,
)
var uuidRegex = regexp.MustCompile(
	`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`,
)

func sendAlertError(w http.ResponseWriter, status int, message string, start time.Time) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"error":   message,
		"time_ns": elapsedNS(start),
	})
}

func (h *AlertHandler) ConfigureAlert(
	w http.ResponseWriter,
	r *http.Request,
) {
	start := time.Now()

	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST")
		sendAlertError(w, http.StatusMethodNotAllowed, "Method not allowed", start)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	defer r.Body.Close()

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	var request ConfigureAlertRequest

	if err := decoder.Decode(&request); err != nil {
		sendAlertError(w, http.StatusBadRequest, "Invalid JSON request body", start)
		return
	}

	var extra interface{}
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		sendAlertError(w, http.StatusBadRequest, "Request must contain only one JSON object", start)
		return
	}

	request.GeofenceID = strings.TrimSpace(request.GeofenceID)
	request.EventType = strings.ToLower(strings.TrimSpace(request.EventType))

	if !alertUUIDPattern.MatchString(request.GeofenceID) {
		sendAlertError(w, http.StatusBadRequest, "A valid geofence_id UUID is required", start)
		return
	}

	if request.VehicleID != nil {
		vehicleID := strings.TrimSpace(*request.VehicleID)

		if vehicleID == "" {
			request.VehicleID = nil
		} else {
			if !alertUUIDPattern.MatchString(vehicleID) {
				sendAlertError(w, http.StatusBadRequest, "A valid vehicle_id UUID is required", start)
				return
			}
			request.VehicleID = &vehicleID
		}
	}

	if request.EventType != "entry" &&
		request.EventType != "exit" &&
		request.EventType != "both" {
		sendAlertError(w, http.StatusBadRequest, "event_type must be entry, exit, or both", start)
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	result, err := h.Service.ConfigureAlert(
		ctx,
		request.GeofenceID,
		request.VehicleID,
		request.EventType,
	)

	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			sendAlertError(w, http.StatusNotFound, "Geofence or vehicle not found", start)
			return
		}
		log.Printf("Alert configuration failed: %v", err)
		sendAlertError(w, http.StatusInternalServerError, "Failed to configure alert", start)
		return
	}

	result.TimeNS = elapsedNS(start)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(result)
}

func (h *AlertHandler) GetAlerts(
	w http.ResponseWriter,
	r *http.Request,
) {
	start := time.Now()

	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		sendAlertError(w, http.StatusMethodNotAllowed, "Method not allowed", start)
		return
	}

	geofenceID := strings.TrimSpace(r.URL.Query().Get("geofence_id"))
	vehicleID := strings.TrimSpace(r.URL.Query().Get("vehicle_id"))

	if geofenceID != "" && !alertUUIDPattern.MatchString(geofenceID) {
		sendAlertError(w, http.StatusBadRequest, "Invalid geofence_id", start)
		return
	}

	if vehicleID != "" && !alertUUIDPattern.MatchString(vehicleID) {
		sendAlertError(w, http.StatusBadRequest, "Invalid vehicle_id", start)
		return
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	result, err := h.Service.GetAlerts(ctx, geofenceID, vehicleID)

	if err != nil {
		log.Printf("Alert retrieval failed: %v", err)
		sendAlertError(w, http.StatusInternalServerError, "Failed to retrieve alerts", start)
		return
	}

	result.TimeNS = elapsedNS(start)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(result)
}

func (h *AlertHandler) GetViolationsHistory(w http.ResponseWriter, r *http.Request) {
	start := time.Now()

	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		sendAlertError(w, http.StatusMethodNotAllowed, "Method not allowed", start)
		return
	}

	query := r.URL.Query()

	vehicleID := query.Get("vehicle_id")
	geofenceID := query.Get("geofence_id")
	startDate := query.Get("start_date")
	endDate := query.Get("end_date")

	// Validate UUID filters.
	if vehicleID != "" && !uuidRegex.MatchString(vehicleID) {
		sendAlertError(w, http.StatusBadRequest, "Invalid vehicle_id", start)
		return
	}

	if geofenceID != "" && !uuidRegex.MatchString(geofenceID) {
		sendAlertError(w, http.StatusBadRequest, "Invalid geofence_id", start)
		return
	}

	// Validate date filters.
	var startTime, endTime time.Time

	if startDate != "" {
		parsed, err := time.Parse(time.RFC3339Nano, startDate)
		if err != nil {
			sendAlertError(w, http.StatusBadRequest, "Invalid start_date. Use ISO 8601 format.", start)
			return
		}
		startTime = parsed
	}

	if endDate != "" {
		parsed, err := time.Parse(time.RFC3339Nano, endDate)
		if err != nil {
			sendAlertError(w, http.StatusBadRequest, "Invalid end_date. Use ISO 8601 format.", start)
			return
		}
		endTime = parsed
	}

	if !startTime.IsZero() && !endTime.IsZero() && startTime.After(endTime) {
		sendAlertError(w, http.StatusBadRequest, "start_date cannot be after end_date", start)
		return
	}

	// Default limit = 50, maximum = 500.
	limit := 50

	if limitValue := query.Get("limit"); limitValue != "" {
		parsed, err := strconv.Atoi(limitValue)

		if err != nil || parsed < 1 || parsed > 500 {
			sendAlertError(w, http.StatusBadRequest, "limit must be between 1 and 500", start)
			return
		}

		limit = parsed
	}

	ctx, cancel := contextWithTimeout(r)
	defer cancel()

	result, err := h.Service.GetViolationsHistory(
		ctx,
		vehicleID,
		geofenceID,
		startDate,
		endDate,
		limit,
	)

	if err != nil {
		log.Printf("Violation history retrieval failed: %v", err)
		sendAlertError(w, http.StatusInternalServerError, "Failed to retrieve violation history", start)
		return
	}

	result.TimeNS = elapsedNS(start)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(result)
}
