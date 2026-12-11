import type { ThunkAction } from "redux-thunk";
import type { AnyAction } from "redux";

import type { RootState } from "../reducers";

import { fetchViolationsApi } from "../api/violationApi";
import type { ViolationFilters } from "../types/violationTypes";

import {
  FETCH_VIOLATIONS_REQUEST,
  FETCH_VIOLATIONS_SUCCESS,
  FETCH_VIOLATIONS_FAILURE,
  CLEAR_VIOLATIONS,
} from "../types/violationTypes";

type AppThunk = ThunkAction<Promise<void>, RootState, unknown, AnyAction>;

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (
      error as {
        response?: {
          data?: {
            error?: string;
            message?: string;
          };
        };
      }
    ).response;

    return (
      response?.data?.error ||
      response?.data?.message ||
      "Failed to fetch violation history"
    );
  }

  return error instanceof Error
    ? error.message
    : "Failed to fetch violation history";
};

export const fetchViolations =
  (filters: ViolationFilters = {}): AppThunk =>
  async (dispatch) => {
    dispatch({
      type: FETCH_VIOLATIONS_REQUEST,
      payload: filters,
    });

    try {
      if (
        filters.limit !== undefined &&
        (!Number.isInteger(filters.limit) ||
          filters.limit < 1 ||
          filters.limit > 500)
      ) {
        throw new Error("Limit must be an integer between 1 and 500");
      }

      const data = await fetchViolationsApi(filters);

      dispatch({
        type: FETCH_VIOLATIONS_SUCCESS,
        payload: data,
      });
    } catch (error) {
      dispatch({
        type: FETCH_VIOLATIONS_FAILURE,
        payload: getErrorMessage(error),
      });
    }
  };

export const clearViolations = () => ({
  type: CLEAR_VIOLATIONS,
});
