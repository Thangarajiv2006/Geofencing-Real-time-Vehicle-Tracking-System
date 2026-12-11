# Backend API

This document describes the HTTP and WebSocket API currently registered by the Go backend.

## Base URL and response conventions

The default base URL is `http://localhost:8080`. Set the `PORT` environment variable to use a different port. Set `CORS_ORIGIN` in the backend environment to the exact browser origin that may access the API, for example `CORS_ORIGIN=http://localhost:5173`. Include the scheme and port when applicable, but do not include a path or trailing slash. Only that origin is allowed; an unset value disables cross-origin access. Requests with a JSON body should send `Content-Type: application/json`.

All JSON responses from the registered endpoints include `time_ns`, the elapsed handler execution time in nanoseconds, serialized as a decimal string. The value in the examples is illustrative.

The REST API uses UUIDs for vehicle, geofence, alert, and event IDs. Use IDs returned by the API in later requests; sample UUIDs below are placeholders.

## Endpoints

### 1. Create a geofence

`POST /geofences`

Creates a polygonal geofence. `coordinates` must be an array of `[latitude, longitude]` pairs. The polygon must have at least four points, at least three distinct vertices, and identical first and last points. Latitude must be between -90 and 90; longitude between -180 and 180. The polygon must also pass PostGIS geometry validation.

Allowed categories: `delivery_zone`, `restricted_zone`, `toll_zone`, `customer_area`.

**Request body**

```json
{
  "name": "Downtown Delivery Zone",
  "description": "Main delivery area for downtown customers",
  "coordinates": [
    [37.7749, -122.4194],
    [37.7849, -122.4194],
    [37.7849, -122.4094],
    [37.7749, -122.4094],
    [37.7749, -122.4194]
  ],
  "category": "delivery_zone"
}
```

**Successful response — `201 Created`**

```json
{
  "id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
  "name": "Downtown Delivery Zone",
  "status": "active",
  "time_ns": "1234567"
}
```

### 2. List geofences

`GET /geofences`

Optional query parameter:

| Parameter | Description |
|---|---|
| `category` | Filter by one of the supported geofence categories |

Example: `GET /geofences?category=delivery_zone`

**Successful response — `200 OK`**

```json
{
  "geofences": [
    {
      "id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
      "name": "Downtown Delivery Zone",
      "category": "delivery_zone",
      "description": "Main delivery area for downtown customers",
      "coordinates": [
        [37.7749, -122.4194],
        [37.7849, -122.4194],
        [37.7849, -122.4094],
        [37.7749, -122.4094],
        [37.7749, -122.4194]
      ],
      "created_at": "2025-01-15T10:30:00Z"
    }
  ],
  "time_ns": "987654"
}
```

An empty result is returned as `"geofences": []`.

### 3. Register a vehicle

`POST /vehicles`

All four fields are required. The vehicle number is trimmed and converted to uppercase before it is stored.

**Request body**

```json
{
  "vehicle_number": "KA-01-AB-1234",
  "driver_name": "John Doe",
  "vehicle_type": "truck",
  "phone": "+1234567890"
}
```

**Successful response — `201 Created`**

```json
{
  "id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "vehicle_number": "KA-01-AB-1234",
  "status": "active",
  "time_ns": "1123456"
}
```

### 4. List vehicles

`GET /vehicles`

**Successful response — `200 OK`**

```json
{
  "vehicles": [
    {
      "id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
      "vehicle_number": "KA-01-AB-1234",
      "driver_name": "John Doe",
      "vehicle_type": "truck",
      "phone": "+1234567890",
      "status": "active",
      "created_at": "2025-01-15T09:00:00Z"
    }
  ],
  "time_ns": "876543"
}
```

An empty result is returned as `"vehicles": []`.

### 5. Update a vehicle location

`POST /vehicles/location`

Stores a location, calculates the geofences containing it, detects geofence entry/exit transitions, and creates/broadcasts alert events when a matching alert rule exists. `vehicle_id` must be a UUID. `timestamp` must be an ISO 8601/RFC 3339 timestamp.

**Request body**

```json
{
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "latitude": 37.7849,
  "longitude": -122.4194,
  "timestamp": "2025-01-15T10:35:00Z"
}
```

**Successful response — `200 OK`**

```json
{
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "location_updated": true,
  "current_geofences": [
    {
      "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
      "geofence_name": "Downtown Delivery Zone",
      "category": "delivery_zone",
      "status": "inside"
    }
  ],
  "time_ns": "2345678"
}
```

`current_geofences` is an empty array when the point is outside all geofences. `status` is `inside` for each returned geofence.

### 6. Get a vehicle's current location

`GET /vehicles/location/{vehicle_id}`

The path parameter must be a vehicle UUID. The response includes the latest stored location and geofences covering that point. The current-location query uses the latest `recorded_at` timestamp.

**Successful response — `200 OK`**

```json
{
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "vehicle_number": "KA-01-AB-1234",
  "current_location": {
    "latitude": 37.7849,
    "longitude": -122.4194,
    "timestamp": "2025-01-15T10:35:00Z"
  },
  "current_geofences": [
    {
      "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
      "geofence_name": "Downtown Delivery Zone",
      "category": "delivery_zone"
    }
  ],
  "time_ns": "876543"
}
```

The backend also accepts `GET /vehicles/location/{vehicle_id}/latest` as an alias.

### 7. Configure an alert rule

`POST /alerts/configure`

`vehicle_id` is optional. Omit it or send `null` to configure the rule for all vehicles. `event_type` must be `entry`, `exit`, or `both`. IDs must be UUIDs.

**Request body**

```json
{
  "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "event_type": "entry"
}
```

**Successful response — `201 Created`**

```json
{
  "alert_id": "26ec7c11-82d0-44bf-bca2-8ab27d10bfd7",
  "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "event_type": "entry",
  "status": "active",
  "time_ns": "1567890"
}
```

If `vehicle_id` is omitted or `null`, the successful response has `"vehicle_id": null`.

### 8. List alert rules

`GET /alerts`

Optional query parameters:

| Parameter | Description |
|---|---|
| `geofence_id` | Filter by geofence UUID |
| `vehicle_id` | Filter by vehicle UUID |

Example: `GET /alerts?geofence_id=8b74e420-6b0d-4c58-b55e-1499f0c62c10&vehicle_id=18af57b6-923a-45e9-a0af-2b764cfe8e82`

**Successful response — `200 OK`**

```json
{
  "alerts": [
    {
      "alert_id": "26ec7c11-82d0-44bf-bca2-8ab27d10bfd7",
      "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
      "geofence_name": "Downtown Delivery Zone",
      "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
      "vehicle_number": "KA-01-AB-1234",
      "event_type": "entry",
      "status": "active",
      "created_at": "2025-01-15T09:15:00Z"
    }
  ],
  "time_ns": "654321"
}
```

For an all-vehicles rule, `vehicle_id` and `vehicle_number` are `null`. An empty result is returned as `"alerts": []`.

### 9. Get violation and alert-event history

`GET /violations/history`

Optional query parameters:

| Parameter | Description |
|---|---|
| `vehicle_id` | Filter by vehicle UUID |
| `geofence_id` | Filter by geofence UUID |
| `start_date` | Inclusive lower timestamp bound in ISO 8601/RFC 3339 format |
| `end_date` | Inclusive upper timestamp bound in ISO 8601/RFC 3339 format |
| `limit` | Number of returned records; defaults to `50`, range `1`–`500` |

Example: `GET /violations/history?vehicle_id=18af57b6-923a-45e9-a0af-2b764cfe8e82&limit=100`

`total_count` is the count of all records matching the filters, not only the records returned under `limit`.

**Successful response — `200 OK`**

```json
{
  "violations": [
    {
      "id": "7ef7c530-1c14-4ba9-a807-285c9d6c42bf",
      "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
      "vehicle_number": "KA-01-AB-1234",
      "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
      "geofence_name": "Downtown Delivery Zone",
      "event_type": "entry",
      "latitude": 37.7849,
      "longitude": -122.4194,
      "timestamp": "2025-01-15T10:35:00Z"
    }
  ],
  "total_count": 245,
  "time_ns": "3456789"
}
```

The `violations` array is empty when there are no matching alert events.

### 10. Health check

`GET /health`

**Successful response — `200 OK`**

```json
{
  "success": true,
  "message": "MapUp Fleet Tracking API is running",
  "time_ns": "12345"
}
```

### 11. Database health check

`GET /db/health`

**Successful response — `200 OK`**

```json
{
  "success": true,
  "message": "Supabase PostgreSQL connection successful",
  "time_ns": "23456"
}
```

If the database cannot be reached, the endpoint responds with `503 Service Unavailable`:

```json
{
  "success": false,
  "message": "Database connection failed",
  "time_ns": "23456"
}
```

### 12. Real-time alert WebSocket

Connect using `ws://localhost:8080/ws/alerts` (or `wss://` when served over TLS). The endpoint upgrades the HTTP connection; there is no request body. Clients receive JSON text messages when a configured entry/exit transition occurs.

**Example message**

```json
{
  "event_id": "7ef7c530-1c14-4ba9-a807-285c9d6c42bf",
  "event_type": "entry",
  "timestamp": "2025-01-15T10:35:00Z",
  "vehicle": {
    "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
    "vehicle_number": "KA-01-AB-1234",
    "driver_name": "John Doe"
  },
  "geofence": {
    "geofence_id": "8b74e420-6b0d-4c58-b55e-1499f0c62c10",
    "geofence_name": "Downtown Delivery Zone",
    "category": "delivery_zone"
  },
  "location": {
    "latitude": 37.7849,
    "longitude": -122.4194
  }
}
```

An event is created and broadcast only when the vehicle changes inside/outside state for a geofence with a matching rule. `event_type: "both"` matches either transition. Events are also stored for `/violations/history`.

## Error responses

Error JSON shapes vary by handler:

- Vehicle and geofence endpoints generally return `success`, `message`, and `time_ns`.
- Location and alert endpoints return `error` and `time_ns`.

For example, an invalid request may return HTTP `400 Bad Request`:

```json
{
  "error": "A valid vehicle_id UUID is required",
  "time_ns": "12345"
}
```

Common status codes include `400` for invalid input, `404` for missing resources, `409` for duplicate vehicle numbers, and `500` for server/database errors. Method mismatches return `405 Method Not Allowed`.

## Additional location-history route

The backend also retains `GET /vehicles/location/{vehicle_id}/history` as a location-history route. It returns stored GPS points, not geofence alert events:

```json
{
  "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
  "locations": [
    {
      "id": "cb9b63b1-6571-4667-a367-a2f43325f080",
      "vehicle_id": "18af57b6-923a-45e9-a0af-2b764cfe8e82",
      "latitude": 37.7849,
      "longitude": -122.4194,
      "recorded_at": "2025-01-15T10:35:00Z"
    }
  ],
  "time_ns": "34567"
}
```