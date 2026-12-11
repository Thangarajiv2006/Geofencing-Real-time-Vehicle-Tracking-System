package server

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"mapup-fleet-tracking/internal/database"
	"mapup-fleet-tracking/internal/handlers"
	"mapup-fleet-tracking/internal/realtime"
	"mapup-fleet-tracking/internal/services"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

func healthHandler(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "MapUp Fleet Tracking API is running",
		"time_ns": elapsedNS(start),
	})
}

func databaseHealthHandler(pool *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()

		if err := pool.Ping(ctx); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
				"success": false,
				"message": "Database connection failed",
				"time_ns": elapsedNS(start),
			})
			return
		}

		writeJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"message": "Supabase PostgreSQL connection successful",
			"time_ns": elapsedNS(start),
		})
	}
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func elapsedNS(start time.Time) string {
	return strconv.FormatInt(time.Since(start).Nanoseconds(), 10)
}

func Run() error {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found; using system environment variables")
	}

	pool, err := database.Connect()
	if err != nil {
		return err
	}
	defer pool.Close()

	log.Println("Connected to Supabase PostgreSQL successfully")

	vehicleService := services.NewVehicleService(pool)
	geofenceService := services.NewGeofenceService(pool)
	locationService := services.NewLocationService(pool)
	alertService := services.NewAlertService(pool)

	vehicleHandler := handlers.NewVehicleHandler(vehicleService)
	geofenceHandler := handlers.NewGeofenceHandler(geofenceService)
	locationHandler := handlers.NewLocationHandler(locationService)
	alertHandler := handlers.NewAlertHandler(alertService)

	alertHub := realtime.NewHub()
	go alertHub.Run()
	locationService.SetAlertPublisher(alertHub)
	alertWSHandler := realtime.NewHandler(alertHub)

	mux := http.NewServeMux()
	mux.HandleFunc("/health", healthHandler)
	mux.HandleFunc("/db/health", databaseHealthHandler(pool))

	mux.HandleFunc("/vehicles", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/vehicles" {
			http.NotFound(w, r)
			return
		}

		switch r.Method {
		case http.MethodPost:
			vehicleHandler.CreateVehicle(w, r)
		case http.MethodGet:
			vehicleHandler.GetVehicles(w, r)
		default:
			start := time.Now()
			w.Header().Set("Allow", "GET, POST")
			writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{
				"success": false,
				"message": "Method not allowed",
				"time_ns": elapsedNS(start),
			})
		}
	})

	mux.HandleFunc("/geofences", func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPost:
			geofenceHandler.CreateGeofence(w, r)
		case http.MethodGet:
			geofenceHandler.GetGeofences(w, r)
		default:
			start := time.Now()
			w.Header().Set("Allow", "GET, POST")
			writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{
				"success": false,
				"message": "Method not allowed",
				"time_ns": elapsedNS(start),
			})
		}
	})

	mux.Handle("/vehicles/location", locationHandler)
	mux.Handle("/vehicles/location/", locationHandler)
	mux.HandleFunc("/alerts/configure", alertHandler.ConfigureAlert)
	mux.HandleFunc("/alerts", alertHandler.GetAlerts)
	mux.HandleFunc("/violations/history", alertHandler.GetViolationsHistory)
	mux.Handle("/ws/alerts", alertWSHandler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("MapUp backend running on port %s", port)
	return http.ListenAndServe(":"+port, corsMiddleware(os.Getenv("CORS_ORIGIN"), mux))
}
