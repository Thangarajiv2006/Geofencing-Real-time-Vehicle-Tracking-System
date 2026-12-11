import { useEffect, useMemo, useState } from "react";
import { Circle, Layers, MapPin } from "lucide-react";
import L, { type LatLngExpression } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet";

import { Button } from "./ui/button";
import type { Geofence } from "../types/geofenceTypes";
import type { VehicleCurrentLocationResponse } from "../types/locationTypes";
import "leaflet/dist/leaflet.css";
import "./VehicleMap.css";

const maptilerKey = import.meta.env.VITE_MAPTILER_API_KEY?.trim();
const chennaiCenter: LatLngExpression = [13.0827, 80.2707];

interface VehicleMapProps {
  geofences: Geofence[];
  locations: VehicleCurrentLocationResponse[];
  loading: boolean;
  onVehicleSelect: (vehicleId: string) => void;
}

const VehicleMap = ({
  geofences,
  locations,
  loading,
  onVehicleSelect,
}: VehicleMapProps) => {
  const [satellite, setSatellite] = useState(Boolean(maptilerKey));
  const vehiclePoints = useMemo<LatLngExpression[]>(
    () =>
      locations.map((location) => [
        location.current_location.latitude,
        location.current_location.longitude,
      ]),
    [locations],
  );
  const activeGeofenceIds = useMemo(
    () =>
      new Set(
        locations.flatMap((location) =>
          location.current_geofences.map((geofence) => geofence.geofence_id),
        ),
      ),
    [locations],
  );
  const relevantGeofences = useMemo(
    () => geofences.filter((geofence) => activeGeofenceIds.has(geofence.id)),
    [activeGeofenceIds, geofences],
  );
  const mapCenter = useMemo<LatLngExpression>(() => {
    if (locations.length > 0) {
      return [
        locations[0].current_location.latitude,
        locations[0].current_location.longitude,
      ];
    }

    const firstCoordinate = relevantGeofences.find(
      (geofence) => geofence.coordinates.length > 0,
    )?.coordinates[0];
    return firstCoordinate ?? chennaiCenter;
  }, [locations, relevantGeofences]);

  return (
    <div className="vehicle-map-shell relative isolate z-0 h-[280px] w-full overflow-hidden sm:h-[320px]">
      <MapContainer
        center={mapCenter}
        className="vehicle-map h-full w-full bg-[#182128]"
        scrollWheelZoom
        zoom={12}
        zoomControl={false}
      >
        <MapViewport center={mapCenter} points={vehiclePoints} />
        <ZoomControl position="topleft" />
        <TileLayer
          attribution={
            satellite && maptilerKey
              ? '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          }
          key={satellite && maptilerKey ? "satellite" : "streets"}
          url={
            satellite && maptilerKey
              ? `https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=${encodeURIComponent(maptilerKey)}`
              : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          }
        />
        {relevantGeofences.map((geofence) => {
          if (geofence.coordinates.length < 3) return null;

          return (
            <Polygon
              key={geofence.id}
              pathOptions={{
                color: "#10b981",
                fillColor: "#10b981",
                fillOpacity: 0.18,
                weight: 2,
              }}
              positions={geofence.coordinates.map(([latitude, longitude]) =>
                L.latLng(latitude, longitude),
              )}
            >
              <Tooltip sticky>{geofence.name}</Tooltip>
            </Polygon>
          );
        })}
        {locations.map((location, index) => {
          const inside = location.current_geofences.length > 0;
          const color = inside ? "#10b981" : "#3b82f6";

          return (
            <CircleMarker
              center={[
                location.current_location.latitude,
                location.current_location.longitude,
              ]}
              eventHandlers={{
                click: () => onVehicleSelect(location.vehicle_id),
              }}
              key={location.vehicle_id}
              pathOptions={{
                color: "#0f172a",
                fillColor: color,
                fillOpacity: 1,
                weight: 2,
              }}
              radius={8}
            >
              <Tooltip direction="top" offset={[0, -8]} sticky>
                <span className="font-semibold">
                  {location.vehicle_number || `Vehicle ${index + 1}`}
                </span>
                <br />
                {location.current_location.latitude.toFixed(5)},{" "}
                {location.current_location.longitude.toFixed(5)}
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {maptilerKey && (
        <Button
          aria-label={
            satellite ? "Switch to street map" : "Switch to satellite map"
          }
          className="absolute right-3 top-3 z-10 size-9 border border-white/15 bg-[#141719]/90 text-slate-100 shadow-lg hover:bg-[#24282b]"
          onClick={() => setSatellite((current) => !current)}
          size="icon"
          title={satellite ? "Street map" : "Satellite map"}
          variant="outline"
        >
          <Layers className="size-4" />
        </Button>
      )}

      {!maptilerKey && (
        <div className="absolute bottom-8 left-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-md border border-white/10 bg-[#111315]/90 px-2.5 py-1.5 text-xs text-slate-200 shadow-lg">
          <MapPin className="size-3.5 shrink-0 text-amber-400" />
          <span>
            Street map shown. Add <code>VITE_MAPTILER_API_KEY</code> for
            satellite imagery.
          </span>
        </div>
      )}

      {loading && (
        <div className="absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-md border border-white/10 bg-[#111315]/90 px-3 py-1.5 text-xs text-slate-200 shadow-lg">
          Updating locations...
        </div>
      )}

      {locations.length === 0 && relevantGeofences.length === 0 && !loading && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#111315]/90 px-3 py-2 text-xs text-slate-200 shadow-lg">
            <Circle className="size-3 text-slate-400" />
            No current vehicle locations available
          </div>
        </div>
      )}
    </div>
  );
};

function MapViewport({
  points,
  center,
}: {
  points: LatLngExpression[];
  center?: LatLngExpression;
}) {
  const map = useMap();

  useEffect(() => {
    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points).pad(0.18), { maxZoom: 15 });
    } else if (points.length === 1) {
      map.setView(points[0], 14);
    } else if (center) {
      map.setView(center, 12);
    }
  }, [center, map, points]);

  return null;
}

export default VehicleMap;
