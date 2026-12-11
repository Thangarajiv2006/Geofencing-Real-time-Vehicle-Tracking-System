import {
  FETCH_VEHICLES_REQUEST,
  FETCH_VEHICLES_SUCCESS,
  FETCH_VEHICLES_FAILURE,
  CREATE_VEHICLE_REQUEST,
  CREATE_VEHICLE_SUCCESS,
  CREATE_VEHICLE_FAILURE,
} from "../types/vehicleTypes";

import type { Vehicle, CreateVehicleResponse } from "../types/vehicleTypes";

import type { AnyAction } from "redux";

export interface VehicleState {
  vehicles: Vehicle[];
  loading: boolean;
  error: string | null;

  creating: boolean;
  createError: string | null;
  createSuccess: CreateVehicleResponse | null;
}

const initialState: VehicleState = {
  vehicles: [],
  loading: false,
  error: null,

  creating: false,
  createError: null,
  createSuccess: null,
};

const vehicleReducer = (
  state: VehicleState = initialState,
  action: AnyAction,
): VehicleState => {
  console.log("Vehicle Reducer Action:", action.type); // Debugging line
  switch (action.type) {
    case FETCH_VEHICLES_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
      };

    case FETCH_VEHICLES_SUCCESS:
      return {
        ...state,
        loading: false,
        vehicles: action.payload,
        error: null,
      };

    case FETCH_VEHICLES_FAILURE:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    case CREATE_VEHICLE_REQUEST:
      return {
        ...state,
        creating: true,
        createError: null,
        createSuccess: null,
      };

    case CREATE_VEHICLE_SUCCESS:
      return {
        ...state,
        creating: false,
        createSuccess: action.payload,
        createError: null,
      };

    case CREATE_VEHICLE_FAILURE:
      return {
        ...state,
        creating: false,
        createError: action.payload,
      };

    default:
      return state;
  }
};

export default vehicleReducer;
