import {
  CONFIGURE_ALERT_REQUEST,
  CONFIGURE_ALERT_SUCCESS,
  CONFIGURE_ALERT_FAILURE,
  FETCH_ALERTS_REQUEST,
  FETCH_ALERTS_SUCCESS,
  FETCH_ALERTS_FAILURE,
  RECEIVE_REALTIME_ALERT,
  CLEAR_REALTIME_ALERTS,
} from "../types/alertTypes";

import type { AnyAction } from "redux";

import type {
  AlertRule,
  ConfigureAlertResponse,
  RealtimeAlertMessage,
} from "../types/alertTypes";

interface AlertState {
  alerts: AlertRule[];
  loading: boolean;
  error: string | null;

  configuring: boolean;
  configureError: string | null;
  configureSuccess: ConfigureAlertResponse | null;

  realtimeAlerts: RealtimeAlertMessage[];
}

const initialState: AlertState = {
  alerts: [],
  loading: false,
  error: null,

  configuring: false,
  configureError: null,
  configureSuccess: null,

  realtimeAlerts: [],
};

const alertReducer = (state = initialState, action: AnyAction): AlertState => {
  switch (action.type) {
    case CONFIGURE_ALERT_REQUEST:
      return {
        ...state,
        configuring: true,
        configureError: null,
        configureSuccess: null,
      };

    case CONFIGURE_ALERT_SUCCESS:
      return {
        ...state,
        configuring: false,
        configureSuccess: action.payload,
      };

    case CONFIGURE_ALERT_FAILURE:
      return {
        ...state,
        configuring: false,
        configureError: action.payload,
      };

    case FETCH_ALERTS_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
      };

    case FETCH_ALERTS_SUCCESS:
      return {
        ...state,
        loading: false,
        alerts: action.payload,
      };

    case FETCH_ALERTS_FAILURE:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    case RECEIVE_REALTIME_ALERT:
      return {
        ...state,
        realtimeAlerts: [
          action.payload,
          ...state.realtimeAlerts.filter(
            (alert) => alert.event_id !== action.payload.event_id,
          ),
        ].slice(0, 100),
      };

    case CLEAR_REALTIME_ALERTS:
      return {
        ...state,
        realtimeAlerts: [],
      };

    default:
      return state;
  }
};

export default alertReducer;
