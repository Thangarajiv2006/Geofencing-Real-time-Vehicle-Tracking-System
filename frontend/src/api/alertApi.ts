import api from "./axios";

import type {
  ConfigureAlertPayload,
  ConfigureAlertResponse,
  AlertFilters,
  AlertsResponse,
} from "../types/alertTypes";

export const configureAlertApi = async (
  payload: ConfigureAlertPayload,
): Promise<ConfigureAlertResponse> => {
  const response = await api.post<ConfigureAlertResponse>(
    "/alerts/configure",
    payload,
  );

  return response.data;
};

export const fetchAlertsApi = async (
  filters?: AlertFilters,
): Promise<AlertsResponse> => {
  const response = await api.get<AlertsResponse>("/alerts", {
    params: filters,
  });

  return response.data;
};
