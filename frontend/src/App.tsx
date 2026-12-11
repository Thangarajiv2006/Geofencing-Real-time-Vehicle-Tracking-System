import { Route, Routes } from "react-router-dom";
import HomeLayout from "./app/layout/HomeLayout";
import { pageContent } from "./lib/constants";
import AlertWebSocketProvider from "./app/layout/AlertWebSocketProvider";

function App() {
  return (
    <>
      <AlertWebSocketProvider />
      <Routes>
        <Route path="/" element={<HomeLayout PageData={pageContent.Home} />} />
        <Route
          path="/vehicles"
          element={<HomeLayout PageData={pageContent.Vehicles} />}
        />
        <Route
          path="/geofences"
          element={<HomeLayout PageData={pageContent.Geofences} />}
        />
        <Route
          path="/tracking"
          element={<HomeLayout PageData={pageContent.Tracking} />}
        />
        <Route path="/alerts">
          <Route index element={<HomeLayout PageData={pageContent.Alerts} />} />
          <Route
            path="recent"
            element={<HomeLayout PageData={pageContent.AlertsRecent} />}
          />
        </Route>
        <Route
          path="/violations"
          element={<HomeLayout PageData={pageContent.Violations} />}
        />
      </Routes>
    </>
  );
}

export default App;
