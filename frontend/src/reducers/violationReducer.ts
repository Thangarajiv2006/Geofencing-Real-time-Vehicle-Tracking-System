import type {
  ViolationState,
  ViolationsResponse,
  ViolationFilters,
} from "../types/violationTypes";

import {
  FETCH_VIOLATIONS_REQUEST,
  FETCH_VIOLATIONS_SUCCESS,
  FETCH_VIOLATIONS_FAILURE,
  CLEAR_VIOLATIONS,
} from "../types/violationTypes";

import type { AnyAction } from "redux";

const initialState: ViolationState = {
  violations: [],
  totalCount: 0,
  loading: false,
  error: null,
  filters: {},
};

const violationReducer = (
  state = initialState,
  action: AnyAction,
): ViolationState => {
  switch (action.type) {
    case FETCH_VIOLATIONS_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        filters: action.payload as ViolationFilters,
      };

    case FETCH_VIOLATIONS_SUCCESS: {
      const data = action.payload as ViolationsResponse;

      return {
        ...state,
        loading: false,
        violations: data.violations,
        totalCount: data.total_count,
        error: null,
      };
    }

    case FETCH_VIOLATIONS_FAILURE:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    case CLEAR_VIOLATIONS:
      return initialState;

    default:
      return state;
  }
};

export default violationReducer;
