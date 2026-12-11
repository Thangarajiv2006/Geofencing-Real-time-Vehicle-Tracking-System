export type GeofenceCategory =
  | "delivery_zone"
  | "restricted_zone"
  | "toll_zone"
  | "customer_area";

export type GeofenceStatus = "active";

export type Coordinate = [latitude: number, longitude: number];

export interface Geofence {
  id: string;
  name: string;
  category: GeofenceCategory;
  description: string;
  coordinates: Coordinate[];
  created_at: string;
}

export interface CreateGeofencePayload {
  name: string;
  description: string;
  coordinates: Coordinate[];
  category: GeofenceCategory;
}

export interface CreateGeofenceResponse {
  id: string;
  name: string;
  status: GeofenceStatus;
  time_ns: string;
}

export interface GeofencesResponse {
  geofences: Geofence[];
  time_ns: string;
}

export const FETCH_GEOFENCES_REQUEST = "FETCH_GEOFENCES_REQUEST";
export const FETCH_GEOFENCES_SUCCESS = "FETCH_GEOFENCES_SUCCESS";
export const FETCH_GEOFENCES_FAILURE = "FETCH_GEOFENCES_FAILURE";

export const CREATE_GEOFENCE_REQUEST = "CREATE_GEOFENCE_REQUEST";
export const CREATE_GEOFENCE_SUCCESS = "CREATE_GEOFENCE_SUCCESS";
export const CREATE_GEOFENCE_FAILURE = "CREATE_GEOFENCE_FAILURE";
