import type { AnyAction } from "redux";
import type { ThunkAction } from "redux-thunk";

import type { RootState } from "../reducers";
import type { AppDispatch } from "../store";

import {
  CONFIGURE_ALERT_REQUEST,
  CONFIGURE_ALERT_SUCCESS,
  CONFIGURE_ALERT_FAILURE,
  FETCH_ALERTS_REQUEST,
  FETCH_ALERTS_SUCCESS,
  FETCH_ALERTS_FAILURE,
} from "../types/alertTypes";

import { configureAlertApi, fetchAlertsApi } from "../api/alertApi";

import type { ConfigureAlertPayload, AlertFilters } from "../types/alertTypes";

type AlertThunk = ThunkAction<Promise<void>, RootState, unknown, AnyAction>;

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: {
          data?: {
            error?: string;
            message?: string;
          };
        };
      }
    ).response;

    if (response?.data?.error) return response.data.error;
    if (response?.data?.message) return response.data.message;
  }

  if (error instanceof Error) return error.message;

  return "Something went wrong";
};

export const configureAlert = (payload: ConfigureAlertPayload): AlertThunk => {
  return async (dispatch: AppDispatch) => {
    dispatch({ type: CONFIGURE_ALERT_REQUEST });

    try {
      const data = await configureAlertApi(payload);

      dispatch({
        type: CONFIGURE_ALERT_SUCCESS,
        payload: data,
      });

      // Refresh the rules after successful configuration.
      await dispatch(fetchAlerts());
    } catch (error: unknown) {
      dispatch({
        type: CONFIGURE_ALERT_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };
};

export const fetchAlerts = (filters?: AlertFilters): AlertThunk => {
  return async (dispatch: AppDispatch) => {
    dispatch({ type: FETCH_ALERTS_REQUEST });

    try {
      const data = await fetchAlertsApi(filters);

      dispatch({
        type: FETCH_ALERTS_SUCCESS,
        payload: data.alerts,
      });
    } catch (error: unknown) {
      dispatch({
        type: FETCH_ALERTS_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };
};
