import api from "./axios";

import type {
  Vehicle,
  VehiclesResponse,
  CreateVehiclePayload,
  CreateVehicleResponse,
} from "../types/vehicleTypes";

export const fetchVehiclesApi = async (): Promise<Vehicle[]> => {
  const response = await api.get<VehiclesResponse>("/vehicles");

  return response.data.vehicles;
};

export const createVehicleApi = async (
  payload: CreateVehiclePayload,
): Promise<CreateVehicleResponse> => {
  const response = await api.post<CreateVehicleResponse>("/vehicles", payload);

  return response.data;
};
