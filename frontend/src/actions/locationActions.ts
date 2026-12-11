import type { AnyAction } from "redux";
import type { ThunkAction } from "redux-thunk";

import type { RootState } from "../reducers";
import type { AppDispatch } from "../store";

import {
  UPDATE_LOCATION_REQUEST,
  UPDATE_LOCATION_SUCCESS,
  UPDATE_LOCATION_FAILURE,
  FETCH_CURRENT_LOCATION_REQUEST,
  FETCH_CURRENT_LOCATION_SUCCESS,
  FETCH_CURRENT_LOCATION_FAILURE,
} from "../types/locationTypes";

import {
  updateVehicleLocationApi,
  fetchCurrentLocationApi,
} from "../api/locationApi";

import type { UpdateVehicleLocationPayload } from "../types/locationTypes";

type LocationThunk = ThunkAction<Promise<void>, RootState, unknown, AnyAction>;

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: {
          data?: { message?: string };
        };
      }
    ).response;

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong";
};

export const updateVehicleLocation = (
  payload: UpdateVehicleLocationPayload,
): LocationThunk => {
  return async (dispatch: AppDispatch) => {
    dispatch({ type: UPDATE_LOCATION_REQUEST });

    try {
      const data = await updateVehicleLocationApi(payload);

      dispatch({
        type: UPDATE_LOCATION_SUCCESS,
        payload: data,
      });
    } catch (error: unknown) {
      dispatch({
        type: UPDATE_LOCATION_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };
};

export const fetchCurrentVehicleLocation = (
  vehicleId: string,
): LocationThunk => {
  return async (dispatch: AppDispatch) => {
    dispatch({ type: FETCH_CURRENT_LOCATION_REQUEST });

    try {
      const data = await fetchCurrentLocationApi(vehicleId);

      dispatch({
        type: FETCH_CURRENT_LOCATION_SUCCESS,
        payload: data,
      });
    } catch (error: unknown) {
      dispatch({
        type: FETCH_CURRENT_LOCATION_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };
};
