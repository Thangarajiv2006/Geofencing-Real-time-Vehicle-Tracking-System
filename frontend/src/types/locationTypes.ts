import type { GeofenceCategory } from "./geofenceTypes";

export interface UpdateVehicleLocationPayload {
  vehicle_id: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

export interface CurrentGeofence {
  geofence_id: string;
  geofence_name: string;
  category: GeofenceCategory;
}

export interface UpdatedGeofence extends CurrentGeofence {
  status: "inside";
}

export interface UpdateVehicleLocationResponse {
  vehicle_id: string;
  location_updated: boolean;
  current_geofences: UpdatedGeofence[];
  time_ns: string;
}

export interface CurrentLocation {
  latitude: number;
  longitude: number;
  timestamp: string;
}

export interface VehicleCurrentLocationResponse {
  vehicle_id: string;
  vehicle_number: string;
  current_location: CurrentLocation;
  current_geofences: CurrentGeofence[];
  time_ns: string;
}

export const UPDATE_LOCATION_REQUEST = "UPDATE_LOCATION_REQUEST";
export const UPDATE_LOCATION_SUCCESS = "UPDATE_LOCATION_SUCCESS";
export const UPDATE_LOCATION_FAILURE = "UPDATE_LOCATION_FAILURE";

export const FETCH_CURRENT_LOCATION_REQUEST = "FETCH_CURRENT_LOCATION_REQUEST";
export const FETCH_CURRENT_LOCATION_SUCCESS = "FETCH_CURRENT_LOCATION_SUCCESS";
export const FETCH_CURRENT_LOCATION_FAILURE = "FETCH_CURRENT_LOCATION_FAILURE";
