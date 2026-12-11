import rootReducer from "@/reducers";
import { applyMiddleware, createStore } from "redux";
import type { AnyAction } from "redux";
import { thunk } from "redux-thunk";
import type { ThunkDispatch } from "redux-thunk";
import type { RootState } from "@/reducers";

const store = createStore(rootReducer, applyMiddleware(thunk));

export type AppDispatch = ThunkDispatch<RootState, unknown, AnyAction>;
export default store;
