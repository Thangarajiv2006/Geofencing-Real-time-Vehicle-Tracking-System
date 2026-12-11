package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func assertTimedJSONError(t *testing.T, response *httptest.ResponseRecorder, status int) {
	t.Helper()

	if response.Code != status {
		t.Fatalf("unexpected status: got %d, want %d", response.Code, status)
	}

	var body map[string]interface{}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatalf("response is not valid JSON: %v", err)
	}
	if _, ok := body["time_ns"].(string); !ok {
		t.Fatalf("time_ns must be a string in the JSON response: %#v", body["time_ns"])
	}
}

func TestCreateGeofenceRejectsCoordinatesThatAreNotPairs(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/geofences", strings.NewReader(`{
		"name":"Zone",
		"category":"delivery_zone",
		"coordinates":[[37.0], [38.0,-122.0], [39.0,-121.0], [37.0]]
	}`))
	response := httptest.NewRecorder()

	NewGeofenceHandler(nil).CreateGeofence(response, request)

	assertTimedJSONError(t, response, http.StatusBadRequest)
}

func TestCreateLocationRequiresCoordinates(t *testing.T) {
	request := httptest.NewRequest(http.MethodPost, "/vehicles/location", strings.NewReader(`{
		"vehicle_id":"123e4567-e89b-12d3-a456-426614174000",
		"timestamp":"2025-01-15T10:35:00Z"
	}`))
	response := httptest.NewRecorder()

	NewLocationHandler(nil).ServeHTTP(response, request)

	assertTimedJSONError(t, response, http.StatusBadRequest)
}
