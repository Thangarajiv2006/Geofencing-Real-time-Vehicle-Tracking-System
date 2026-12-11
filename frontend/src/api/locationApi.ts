import api from "./axios";
import type {
  UpdateVehicleLocationPayload,
  UpdateVehicleLocationResponse,
  VehicleCurrentLocationResponse,
} from "../types/locationTypes";

export const updateVehicleLocationApi = async (
  payload: UpdateVehicleLocationPayload,
): Promise<UpdateVehicleLocationResponse> => {
  const response = await api.post<UpdateVehicleLocationResponse>(
    "/vehicles/location",
    payload,
  );

  return response.data;
};

export const fetchCurrentLocationApi = async (
  vehicleId: string,
): Promise<VehicleCurrentLocationResponse> => {
  const response = await api.get<VehicleCurrentLocationResponse>(
    `/vehicles/location/${vehicleId}`,
  );

  return response.data;
};
