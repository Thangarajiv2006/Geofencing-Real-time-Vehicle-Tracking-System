import { combineReducers } from "redux";

import vehicleReducer from "./vehicleReducer";
import geofenceReducer from "./geofenceReducer";
import locationReducer from "./locationReducer";
import alertReducer from "./alertReducer";
import violationReducer from "./violationReducer";

const rootReducer = combineReducers({
  vehicles: vehicleReducer,
  geofences: geofenceReducer,
  location: locationReducer,
  alerts: alertReducer,
  violations: violationReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export default rootReducer;
