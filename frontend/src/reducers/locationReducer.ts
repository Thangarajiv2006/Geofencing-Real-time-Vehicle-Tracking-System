import {
  UPDATE_LOCATION_REQUEST,
  UPDATE_LOCATION_SUCCESS,
  UPDATE_LOCATION_FAILURE,
  FETCH_CURRENT_LOCATION_REQUEST,
  FETCH_CURRENT_LOCATION_SUCCESS,
  FETCH_CURRENT_LOCATION_FAILURE,
} from "../types/locationTypes";

import type { AnyAction } from "redux";

import type {
  UpdateVehicleLocationResponse,
  VehicleCurrentLocationResponse,
} from "../types/locationTypes";

interface LocationState {
  updating: boolean;
  updateError: string | null;
  updateResponse: UpdateVehicleLocationResponse | null;

  fetchingCurrentLocation: boolean;
  currentLocationError: string | null;
  currentLocation: VehicleCurrentLocationResponse | null;
}

const initialState: LocationState = {
  updating: false,
  updateError: null,
  updateResponse: null,

  fetchingCurrentLocation: false,
  currentLocationError: null,
  currentLocation: null,
};

const locationReducer = (
  state = initialState,
  action: AnyAction,
): LocationState => {
  switch (action.type) {
    case UPDATE_LOCATION_REQUEST:
      return {
        ...state,
        updating: true,
        updateError: null,
        updateResponse: null,
      };

    case UPDATE_LOCATION_SUCCESS:
      return {
        ...state,
        updating: false,
        updateResponse: action.payload,
      };

    case UPDATE_LOCATION_FAILURE:
      return {
        ...state,
        updating: false,
        updateError: action.payload,
      };

    case FETCH_CURRENT_LOCATION_REQUEST:
      return {
        ...state,
        fetchingCurrentLocation: true,
        currentLocationError: null,
      };

    case FETCH_CURRENT_LOCATION_SUCCESS:
      return {
        ...state,
        fetchingCurrentLocation: false,
        currentLocation: action.payload,
      };

    case FETCH_CURRENT_LOCATION_FAILURE:
      return {
        ...state,
        fetchingCurrentLocation: false,
        currentLocationError: action.payload,
      };

    default:
      return state;
  }
};

export default locationReducer;
