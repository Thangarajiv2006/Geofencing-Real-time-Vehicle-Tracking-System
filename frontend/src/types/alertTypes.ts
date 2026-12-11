import type { GeofenceCategory } from "./geofenceTypes";

export type AlertEventType = "entry" | "exit" | "both";
export type AlertTransitionType = "entry" | "exit";

export interface ConfigureAlertPayload {
  geofence_id: string;
  vehicle_id?: string | null;
  event_type: AlertEventType;
}

export interface ConfigureAlertResponse {
  alert_id: string;
  geofence_id: string;
  vehicle_id: string | null;
  event_type: AlertEventType;
  status: "active";
  time_ns: string;
}

export interface AlertRule {
  alert_id: string;
  geofence_id: string;
  geofence_name: string;
  vehicle_id: string | null;
  vehicle_number: string | null;
  event_type: AlertEventType;
  status: "active";
  created_at: string;
}

export interface AlertFilters {
  geofence_id?: string;
  vehicle_id?: string;
}

export interface AlertsResponse {
  alerts: AlertRule[];
  time_ns: string;
}

export interface RealtimeAlertMessage {
  event_id: string;
  event_type: AlertTransitionType;
  timestamp: string;
  vehicle: {
    vehicle_id: string;
    vehicle_number: string;
    driver_name: string;
  };
  geofence: {
    geofence_id: string;
    geofence_name: string;
    category: GeofenceCategory;
  };
  location: {
    latitude: number;
    longitude: number;
  };
}

export const CONFIGURE_ALERT_REQUEST = "CONFIGURE_ALERT_REQUEST";
export const CONFIGURE_ALERT_SUCCESS = "CONFIGURE_ALERT_SUCCESS";
export const CONFIGURE_ALERT_FAILURE = "CONFIGURE_ALERT_FAILURE";

export const FETCH_ALERTS_REQUEST = "FETCH_ALERTS_REQUEST";
export const FETCH_ALERTS_SUCCESS = "FETCH_ALERTS_SUCCESS";
export const FETCH_ALERTS_FAILURE = "FETCH_ALERTS_FAILURE";

// Real-time WebSocket events
export const RECEIVE_REALTIME_ALERT = "RECEIVE_REALTIME_ALERT";
export const CLEAR_REALTIME_ALERTS = "CLEAR_REALTIME_ALERTS";
