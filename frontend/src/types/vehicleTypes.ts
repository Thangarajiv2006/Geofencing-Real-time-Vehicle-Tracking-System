export interface Vehicle {
  id: string;
  vehicle_number: string;
  driver_name: string;
  vehicle_type: string;
  phone: string;
  status: "active" | "inactive";
  created_at: string;
}

export interface CreateVehiclePayload {
  vehicle_number: string;
  driver_name: string;
  vehicle_type: string;
  phone: string;
}

export interface VehiclesResponse {
  time_ns: string;
  vehicles: Vehicle[];
}

export interface CreateVehicleResponse {
  id?: string;
  status?: "active" | "inactive";
  time_ns: string;
  vehicle_number?: string;
  success?: boolean;
  message?: string;
}

export const FETCH_VEHICLES_REQUEST = "FETCH_VEHICLES_REQUEST";
export const FETCH_VEHICLES_SUCCESS = "FETCH_VEHICLES_SUCCESS";
export const FETCH_VEHICLES_FAILURE = "FETCH_VEHICLES_FAILURE";

export const CREATE_VEHICLE_REQUEST = "CREATE_VEHICLE_REQUEST";
export const CREATE_VEHICLE_SUCCESS = "CREATE_VEHICLE_SUCCESS";
export const CREATE_VEHICLE_FAILURE = "CREATE_VEHICLE_FAILURE";
