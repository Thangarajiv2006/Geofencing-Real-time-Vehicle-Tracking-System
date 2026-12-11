import type { AnyAction } from "redux";
import type { ThunkAction } from "redux-thunk";
import { isAxiosError } from "axios";

import {
  FETCH_GEOFENCES_REQUEST,
  FETCH_GEOFENCES_SUCCESS,
  FETCH_GEOFENCES_FAILURE,
  CREATE_GEOFENCE_REQUEST,
  CREATE_GEOFENCE_SUCCESS,
  CREATE_GEOFENCE_FAILURE,
} from "../types/geofenceTypes";

import { fetchGeofencesApi, createGeofenceApi } from "../api/geofenceApi";

import type {
  GeofenceCategory,
  CreateGeofencePayload,
} from "../types/geofenceTypes";

import type { RootState } from "../reducers";

type GeofenceThunk = ThunkAction<Promise<void>, RootState, unknown, AnyAction>;

const getErrorMessage = (error: unknown): string => {
  if (isAxiosError(error)) {
    return (
      error.response?.data?.message || error.message || "Something went wrong"
    );
  }

  return error instanceof Error ? error.message : "Something went wrong";
};

// Fetch geofences
export const fetchGeofences =
  (category?: GeofenceCategory): GeofenceThunk =>
  async (dispatch) => {
    dispatch({ type: FETCH_GEOFENCES_REQUEST });

    try {
      const geofences = await fetchGeofencesApi(category);

      dispatch({
        type: FETCH_GEOFENCES_SUCCESS,
        payload: geofences,
      });
    } catch (error: unknown) {
      dispatch({
        type: FETCH_GEOFENCES_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };

// Create geofence
export const createGeofence =
  (payload: CreateGeofencePayload): GeofenceThunk =>
  async (dispatch) => {
    dispatch({ type: CREATE_GEOFENCE_REQUEST });

    try {
      const response = await createGeofenceApi(payload);

      dispatch({
        type: CREATE_GEOFENCE_SUCCESS,
        payload: response,
      });

      // Refresh the list after successful creation
      await dispatch(fetchGeofences());
    } catch (error: unknown) {
      dispatch({
        type: CREATE_GEOFENCE_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };
