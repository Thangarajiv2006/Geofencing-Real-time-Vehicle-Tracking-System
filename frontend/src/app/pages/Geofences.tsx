import { useEffect } from "react";

import { useAppDispatch, useAppSelector } from "../../store/hook";

import { fetchGeofences, createGeofence } from "../../actions/geofenceActions";

import type { GeofenceCategory } from "../../types/geofenceTypes";

export default function GeofenceReduxTest() {
  const dispatch = useAppDispatch();

  const { geofences, loading, error, creating, createError, createSuccess } =
    useAppSelector((state) => state.geofences);

  useEffect(() => {
    dispatch(fetchGeofences());
  }, [dispatch]);

  const handleFilter = (category: string) => {
    if (category === "all") {
      dispatch(fetchGeofences());
    } else {
      dispatch(fetchGeofences(category as GeofenceCategory));
    }
  };

  const handleCreate = () => {
    dispatch(
      createGeofence({
        name: "Redux Test Geofence",
        description: "Testing geofence Redux integration",
        category: "delivery_zone",
        coordinates: [
          [37.7749, -122.4194],
          [37.7849, -122.4194],
          [37.7849, -122.4094],
          [37.7749, -122.4094],
          [37.7749, -122.4194],
        ],
      }),
    );
  };

  return (
    <div className="space-y-5 p-6">
      <h1 className="text-2xl font-bold">Geofence Redux Test</h1>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => handleFilter("all")} disabled={loading}>
          All Geofences
        </button>

        <button
          onClick={() => handleFilter("delivery_zone")}
          disabled={loading}
        >
          Delivery Zones
        </button>

        <button
          onClick={() => handleFilter("restricted_zone")}
          disabled={loading}
        >
          Restricted Zones
        </button>

        <button onClick={handleCreate} disabled={creating}>
          {creating ? "Creating..." : "Create Test Geofence"}
        </button>
      </div>

      {loading && <p>Loading geofences...</p>}

      {error && <p className="text-red-500">{error}</p>}

      {createError && <p className="text-red-500">{createError}</p>}

      {createSuccess && (
        <p className="text-green-500">
          Successfully created: {createSuccess.name}
        </p>
      )}

      <h2 className="font-semibold">Geofences ({geofences.length})</h2>

      {geofences.map((geofence) => (
        <div key={geofence.id} className="space-y-1 border-b py-3">
          <p className="font-medium">{geofence.name}</p>
          <p>Category: {geofence.category}</p>
          <p>Description: {geofence.description}</p>
          <p>Coordinates: {geofence.coordinates.length} points</p>
        </div>
      ))}
    </div>
  );
}
