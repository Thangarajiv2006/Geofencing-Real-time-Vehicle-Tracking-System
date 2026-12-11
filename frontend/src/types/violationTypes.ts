export type ViolationEventType = "entry" | "exit";

export interface Violation {
  id: string;
  vehicle_id: string;
  vehicle_number: string;
  geofence_id: string;
  geofence_name: string;
  event_type: ViolationEventType;
  latitude: number;
  longitude: number;
  timestamp: string;
}

export interface ViolationFilters {
  vehicle_id?: string;
  geofence_id?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
}

export interface ViolationsResponse {
  violations: Violation[];
  total_count: number;
  time_ns: string;
}

export interface ViolationState {
  violations: Violation[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  filters: ViolationFilters;
}

export const FETCH_VIOLATIONS_REQUEST = "FETCH_VIOLATIONS_REQUEST";
export const FETCH_VIOLATIONS_SUCCESS = "FETCH_VIOLATIONS_SUCCESS";
export const FETCH_VIOLATIONS_FAILURE = "FETCH_VIOLATIONS_FAILURE";

export const CLEAR_VIOLATIONS = "CLEAR_VIOLATIONS";
