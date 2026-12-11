import type { AnyAction } from "redux";

import {
  FETCH_GEOFENCES_REQUEST,
  FETCH_GEOFENCES_SUCCESS,
  FETCH_GEOFENCES_FAILURE,
  CREATE_GEOFENCE_REQUEST,
  CREATE_GEOFENCE_SUCCESS,
  CREATE_GEOFENCE_FAILURE,
} from "../types/geofenceTypes";

import type { Geofence, CreateGeofenceResponse } from "../types/geofenceTypes";

export interface GeofenceState {
  geofences: Geofence[];

  loading: boolean;
  error: string | null;

  creating: boolean;
  createError: string | null;
  createSuccess: CreateGeofenceResponse | null;
}

const initialState: GeofenceState = {
  geofences: [],

  loading: false,
  error: null,

  creating: false,
  createError: null,
  createSuccess: null,
};

const geofenceReducer = (
  state: GeofenceState = initialState,
  action: AnyAction,
): GeofenceState => {
  switch (action.type) {
    case FETCH_GEOFENCES_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
      };

    case FETCH_GEOFENCES_SUCCESS:
      return {
        ...state,
        loading: false,
        geofences: action.payload,
        error: null,
      };

    case FETCH_GEOFENCES_FAILURE:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    case CREATE_GEOFENCE_REQUEST:
      return {
        ...state,
        creating: true,
        createError: null,
        createSuccess: null,
      };

    case CREATE_GEOFENCE_SUCCESS:
      return {
        ...state,
        creating: false,
        createSuccess: action.payload,
        createError: null,
      };

    case CREATE_GEOFENCE_FAILURE:
      return {
        ...state,
        creating: false,
        createError: action.payload,
      };

    default:
      return state;
  }
};

export default geofenceReducer;
