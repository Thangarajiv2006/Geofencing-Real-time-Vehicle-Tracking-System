import api from "./axios";

import type {
  Geofence,
  GeofenceCategory,
  GeofencesResponse,
  CreateGeofencePayload,
  CreateGeofenceResponse,
} from "../types/geofenceTypes";

// Fetch all geofences or filter by category
export const fetchGeofencesApi = async (
  category?: GeofenceCategory,
): Promise<Geofence[]> => {
  const response = await api.get<GeofencesResponse>("/geofences", {
    params: category ? { category } : {},
  });

  return response.data.geofences;
};

// Create a new geofence
export const createGeofenceApi = async (
  payload: CreateGeofencePayload,
): Promise<CreateGeofenceResponse> => {
  const response = await api.post<CreateGeofenceResponse>(
    "/geofences",
    payload,
  );

  return response.data;
};
