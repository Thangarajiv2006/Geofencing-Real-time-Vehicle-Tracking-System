import api from "./axios";
import type {
  ViolationFilters,
  ViolationsResponse,
} from "../types/violationTypes";

export const fetchViolationsApi = async (
  filters: ViolationFilters = {},
): Promise<ViolationsResponse> => {
  const params = {
    ...filters,
    limit: filters.limit ?? 50,
  };

  const response = await api.get<ViolationsResponse>("/violations/history", {
    params,
  });

  return response.data;
};
