import type { RealtimeAlertMessage } from "../types/alertTypes";

import {
  RECEIVE_REALTIME_ALERT,
  CLEAR_REALTIME_ALERTS,
} from "../types/alertTypes";

export const receiveRealtimeAlert = (alert: RealtimeAlertMessage) => ({
  type: RECEIVE_REALTIME_ALERT,
  payload: alert,
});

export const clearRealtimeAlerts = () => ({
  type: CLEAR_REALTIME_ALERTS,
});
