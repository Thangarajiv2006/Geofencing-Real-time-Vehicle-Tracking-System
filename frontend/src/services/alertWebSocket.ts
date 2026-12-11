import type { Dispatch, AnyAction } from "redux";
import type { RealtimeAlertMessage } from "../types/alertTypes";
import { receiveRealtimeAlert } from "../actions/realtimeAlertActions";

const WS_URL = import.meta.env.VITE_WS_BASE_URL;

export const connectAlertWebSocket = (
  dispatch: Dispatch<AnyAction>,
): (() => void) => {
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let manuallyDisconnected = false;

  const connect = () => {
    if (manuallyDisconnected) return;

    socket = new WebSocket(WS_URL);

    socket.onopen = () => {
      console.log("Alert WebSocket connected");
    };

    socket.onmessage = (message: MessageEvent) => {
      try {
        const alert: RealtimeAlertMessage = JSON.parse(message.data);

        if (
          !alert.event_id ||
          !["entry", "exit"].includes(alert.event_type) ||
          !alert.vehicle?.vehicle_id ||
          !alert.geofence?.geofence_id
        ) {
          console.warn("Received an invalid alert message", alert);
          return;
        }

        dispatch(receiveRealtimeAlert(alert));
      } catch (error) {
        console.error("Failed to parse WebSocket alert:", error);
      }
    };

    socket.onclose = () => {
      console.log("Alert WebSocket disconnected");

      if (!manuallyDisconnected) {
        reconnectTimer = setTimeout(connect, 3000);
      }
    };

    socket.onerror = (error) => {
      console.error("Alert WebSocket error:", error);
      socket?.close();
    };
  };

  connect();

  // Return a cleanup function.
  return () => {
    manuallyDisconnected = true;

    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    socket?.close();
    socket = null;
  };
};
