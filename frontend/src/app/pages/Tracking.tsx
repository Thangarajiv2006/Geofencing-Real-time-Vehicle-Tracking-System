import { useAppDispatch, useAppSelector } from "../../store/hook";
import {
  updateVehicleLocation,
  fetchCurrentVehicleLocation,
} from "../../actions/locationActions";

const LocationReduxTest = () => {
  const dispatch = useAppDispatch();

  const {
    updating,
    updateResponse,
    updateError,
    fetchingCurrentLocation,
    currentLocation,
    currentLocationError,
  } = useAppSelector((state) => state.location);

  const vehicleId = "0bcb6205-aa65-4a70-9d96-7cb190b17479";

  const handleUpdate = () => {
    dispatch(
      updateVehicleLocation({
        vehicle_id: vehicleId,
        latitude: 8.710468,
        longitude: 77.420171,
        timestamp: new Date().toISOString(),
      }),
    );
  };

  const handleFetch = () => {
    dispatch(fetchCurrentVehicleLocation(vehicleId));
  };

  return (
    <div>
      <button onClick={handleUpdate} disabled={updating}>
        {updating ? "Updating..." : "Update Location"}
      </button>

      <button onClick={handleFetch} disabled={fetchingCurrentLocation}>
        {fetchingCurrentLocation ? "Fetching..." : "Get Current Location"}
      </button>

      <pre>{JSON.stringify(updateResponse, null, 2)}</pre>
      <pre>{JSON.stringify(currentLocation, null, 2)}</pre>

      {updateError && <p>{updateError}</p>}
      {currentLocationError && <p>{currentLocationError}</p>}
    </div>
  );
};

export default LocationReduxTest;
