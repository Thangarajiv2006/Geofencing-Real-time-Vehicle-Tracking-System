import type { AnyAction } from "redux";
import type { ThunkAction } from "redux-thunk";

import {
  FETCH_VEHICLES_REQUEST,
  FETCH_VEHICLES_SUCCESS,
  FETCH_VEHICLES_FAILURE,
  CREATE_VEHICLE_REQUEST,
  CREATE_VEHICLE_SUCCESS,
  CREATE_VEHICLE_FAILURE,
} from "../types/vehicleTypes";

import { fetchVehiclesApi, createVehicleApi } from "../api/vehicleApi";

import type {
  CreateVehiclePayload,
  CreateVehicleResponse,
} from "../types/vehicleTypes";

import type { RootState } from "../reducers";

type VehicleThunk<ReturnType = Promise<void>> = ThunkAction<
  ReturnType,
  RootState,
  unknown,
  AnyAction
>;

// Fetch all vehicles
export const fetchVehicles = (): VehicleThunk => async (dispatch) => {
  dispatch({ type: FETCH_VEHICLES_REQUEST });

  try {
    const vehicles = await fetchVehiclesApi();

    dispatch({
      type: FETCH_VEHICLES_SUCCESS,
      payload: vehicles,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch vehicles";

    dispatch({
      type: FETCH_VEHICLES_FAILURE,
      payload: message,
    });
  }
};

// Create a new vehicle
export const createVehicle =
  (
    payload: CreateVehiclePayload,
  ): VehicleThunk<Promise<CreateVehicleResponse | undefined>> =>
  async (dispatch) => {
    dispatch({ type: CREATE_VEHICLE_REQUEST });

    try {
      const response: CreateVehicleResponse = await createVehicleApi(payload);

      // The backend can return HTTP success with success: false.
      if (response.success === false) {
        throw new Error(response.message || "Unable to create vehicle");
      }

      dispatch({
        type: CREATE_VEHICLE_SUCCESS,
        payload: response,
      });

      // POST does not return the complete vehicle record.
      // Fetch the list again to get the newly created vehicle.
      await dispatch(fetchVehicles());
      return response;
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to create vehicle";

      dispatch({
        type: CREATE_VEHICLE_FAILURE,
        payload: message,
      });
      return undefined;
    }
  };
