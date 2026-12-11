import { isAxiosError } from "axios";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Bell,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Eye,
  Filter,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { createVehicle, fetchVehicles } from "../../actions/vehicleActions";
import { fetchGeofences } from "../../actions/geofenceActions";
import { fetchCurrentLocationApi } from "../../api/locationApi";
import VehicleMap from "../../components/VehicleMap";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { useAppDispatch, useAppSelector } from "../../store/hook";
import type { Geofence } from "../../types/geofenceTypes";
import type { Vehicle, CreateVehiclePayload } from "../../types/vehicleTypes";
import type { VehicleCurrentLocationResponse } from "../../types/locationTypes";

type VehicleLocationRecord = VehicleCurrentLocationResponse;

type GeofenceState = "inside" | "outside" | "unknown";
type StatusFilter = "all" | GeofenceState;
type TypeFilter = "all" | string;
type GeofenceFilter = "all" | string;

interface VehicleFormData {
  vehicle_number: string;
  driver_name: string;
  vehicle_type: string;
  phone: string;
}

const initialForm: VehicleFormData = {
  vehicle_number: "",
  driver_name: "",
  vehicle_type: "",
  phone: "",
};

const statusStyles: Record<GeofenceState, string> = {
  inside: "border-emerald-500/20 bg-emerald-500/15 text-emerald-300",
  outside: "border-rose-500/20 bg-rose-500/15 text-rose-300",
  unknown: "border-slate-500/20 bg-slate-500/15 text-slate-300",
};

const getGeofenceState = (
  vehicle: Vehicle,
  location: VehicleLocationRecord | undefined,
): GeofenceState => {
  if (vehicle.status !== "active" || !location) return "unknown";
  return location.current_geofences.length > 0 ? "inside" : "outside";
};

const getLocationErrorMessage = (error: unknown) =>
  isAxiosError(error)
    ? error.response?.data?.message || error.message
    : error instanceof Error
      ? error.message
      : "Unable to retrieve vehicle locations.";

const VehiclePage = () => {
  const dispatch = useAppDispatch();
  const {
    vehicles,
    loading,
    error,
    creating,
    createError,
  } = useAppSelector((state) => state.vehicles);
  const { geofences, error: geofenceError } = useAppSelector(
    (state) => state.geofences,
  );

  const [locations, setLocations] = useState<VehicleLocationRecord[]>([]);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [geofenceFilter, setGeofenceFilter] =
    useState<GeofenceFilter>("all");
  const [appliedFilters, setAppliedFilters] = useState({
    status: "all" as StatusFilter,
    type: "all" as TypeFilter,
    geofence: "all" as GeofenceFilter,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState<VehicleFormData>(initialForm);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    void dispatch(fetchVehicles());
    void dispatch(fetchGeofences());
  }, [dispatch]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (vehicles.length === 0) {
        setLocations([]);
        setLocationError(null);
        setLocationLoading(false);
        return;
      }

      setLocationLoading(true);
      setLocationError(null);

      const results = await Promise.all(
        vehicles.map(async (vehicle) => {
          try {
            return await fetchCurrentLocationApi(vehicle.id);
          } catch (requestError) {
            if (
              isAxiosError(requestError) &&
              requestError.response?.status === 404
            ) {
              return null;
            }
            return { error: getLocationErrorMessage(requestError) };
          }
        }),
      );

      if (!active) return;

      const foundLocations: VehicleLocationRecord[] = [];
      const failures: string[] = [];
      results.forEach((result) => {
        if (result === null) return;
        if ("error" in result) {
          failures.push(result.error);
          return;
        }
        foundLocations.push(result);
      });

      setLocations(foundLocations);
      setLocationError(failures.length > 0 ? failures[0] : null);
      setLocationLoading(false);
    };

    void load();
    const timer = window.setInterval(() => void load(), 30_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [vehicles]);

  const locationByVehicleId = useMemo(
    () => new Map(locations.map((location) => [location.vehicle_id, location])),
    [locations],
  );

  const vehicleGeofence = useCallback(
    (vehicle: Vehicle): { id: string; name: string } | null => {
      const currentLocation = locationByVehicleId.get(vehicle.id);
      const currentGeofence = currentLocation?.current_geofences[0];
      if (!currentGeofence) return null;

      return (
        geofences.find((geofence) => geofence.id === currentGeofence.geofence_id) ??
        ({
          id: currentGeofence.geofence_id,
          name: currentGeofence.geofence_name,
        } satisfies Pick<Geofence, "id" | "name">)
      );
    },
    [geofences, locationByVehicleId],
  );

  const filteredVehicles = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return vehicles.filter((vehicle) => {
      const location = locationByVehicleId.get(vehicle.id);
      const geofence = vehicleGeofence(vehicle);
      const geofenceState = getGeofenceState(vehicle, location);

      if (
        appliedFilters.status !== "all" &&
        geofenceState !== appliedFilters.status
      ) {
        return false;
      }
      if (
        appliedFilters.type !== "all" &&
        vehicle.vehicle_type !== appliedFilters.type
      ) {
        return false;
      }
      if (
        appliedFilters.geofence !== "all" &&
        geofence?.id !== appliedFilters.geofence
      ) {
        return false;
      }
      if (!normalizedSearch) return true;

      return [
        vehicle.vehicle_number,
        vehicle.driver_name,
        vehicle.vehicle_type,
        vehicle.phone,
        geofence?.name ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [
    appliedFilters,
    locationByVehicleId,
    search,
    vehicleGeofence,
    vehicles,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const visibleVehicles = filteredVehicles.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const activeCount = vehicles.filter(
    (vehicle) => vehicle.status === "active",
  ).length;
  const insideCount = vehicles.filter(
    (vehicle) =>
      getGeofenceState(vehicle, locationByVehicleId.get(vehicle.id)) ===
      "inside",
  ).length;
  const outsideCount = vehicles.filter(
    (vehicle) =>
      getGeofenceState(vehicle, locationByVehicleId.get(vehicle.id)) ===
      "outside",
  ).length;
  const vehicleTypes = Array.from(
    new Set(vehicles.map((vehicle) => vehicle.vehicle_type)),
  ).sort((a, b) => a.localeCompare(b));
  const firstVehicle =
    filteredVehicles.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastVehicle = Math.min(page * pageSize, filteredVehicles.length);

  const openAddDialog = () => {
    setFormError(null);
    setFormData(initialForm);
    setIsAddOpen(true);
  };

  const submitVehicle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const payload: CreateVehiclePayload = {
      vehicle_number: formData.vehicle_number.trim(),
      driver_name: formData.driver_name.trim(),
      vehicle_type: formData.vehicle_type.trim(),
      phone: formData.phone.trim(),
    };

    if (
      !payload.vehicle_number ||
      !payload.driver_name ||
      !payload.vehicle_type ||
      !payload.phone
    ) {
      setFormError("Complete all fields before registering the vehicle.");
      return;
    }

    void dispatch(createVehicle(payload)).then((response) => {
      if (!response) return;
      setIsAddOpen(false);
      setFormData(initialForm);
      setFormError(null);
    });
  };

  const applyFilters = () => {
    setAppliedFilters({
      status: statusFilter,
      type: typeFilter,
      geofence: geofenceFilter,
    });
    setPage(1);
  };

  const clearFilters = () => {
    setStatusFilter("all");
    setTypeFilter("all");
    setGeofenceFilter("all");
    setAppliedFilters({ status: "all", type: "all", geofence: "all" });
    setSearch("");
    setPage(1);
  };

  const selectValueLabel = (value: string, allLabel: string) => {
    if (value === "all") return allLabel;
    return (
      geofences.find((geofence) => geofence.id === value)?.name ??
      vehicleTypes.find((type) => type === value) ??
      value
    );
  };

  return (
    <main className="dark min-h-[calc(100vh-1rem)] space-y-4 rounded-xl bg-[#111315] p-4 text-slate-100 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="relative w-full max-w-2xl">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="Search vehicles and drivers"
            className="h-10 border-white/[0.08] bg-white/[0.04] pl-10 text-sm placeholder:text-slate-400"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search vehicles, drivers..."
            value={search}
          />
        </div>
        <div className="flex items-center gap-3">
          <Badge className="gap-2 border-0 bg-transparent text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-400" />
            Live
          </Badge>
          <span className="h-6 w-px bg-white/10" />
          <Button
            aria-label="Notifications"
            className="relative text-slate-300 hover:bg-white/10 hover:text-white"
            size="icon"
            variant="ghost"
          >
            <Bell className="size-5" />
            <span className="absolute right-1 top-1 size-2 rounded-full bg-rose-500" />
          </Button>
          <Badge className="size-8 justify-center rounded-full bg-slate-700 text-xs text-white">
            TS
          </Badge>
        </div>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <CarFront className="size-8" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Vehicle Management
            </h1>
            <p className="text-sm text-slate-400">
              Register and manage your fleet vehicles
            </p>
          </div>
        </div>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-500"
          onClick={openAddDialog}
        >
          <Plus />
          Add Vehicle
        </Button>
      </section>

      {(error || geofenceError || locationError || createError) && (
        <div
          aria-live="polite"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          role="alert"
        >
          {error || geofenceError || locationError || createError}
        </div>
      )}

      <section
        aria-label="Vehicle summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <SummaryCard
          accent="emerald"
          icon={<CarFront className="size-7" />}
          label="Total Vehicles"
          value={vehicles.length}
        />
        <SummaryCard
          accent="green"
          icon={<CheckCircle2 className="size-7" />}
          label="Active Vehicles"
          value={activeCount}
        />
        <SummaryCard
          accent="amber"
          icon={<CircleAlert className="size-7" />}
          label="In Geofence"
          value={insideCount}
        />
        <SummaryCard
          accent="rose"
          icon={<TriangleAlert className="size-7" />}
          label="Outside Zone"
          value={outsideCount}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,2.7fr)_minmax(260px,1fr)]">
        <Card className="gap-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#191b1d] py-0 text-slate-100 shadow-none ring-0">
          <CardHeader className="flex-row items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2 font-semibold">
              <MapPin className="size-5 text-emerald-400" />
              Fleet Map
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <Legend color="bg-emerald-400" label="Inside" />
              <Legend color="bg-blue-500" label="Outside" />
              <Legend color="bg-amber-400" label="No location" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <VehicleMap
              geofences={geofences}
              loading={locationLoading}
              locations={locations.filter((location) =>
                filteredVehicles.some(
                  (vehicle) => vehicle.id === location.vehicle_id,
                ),
              )}
              onVehicleSelect={(vehicleId) =>
                setSelectedVehicle(
                  vehicles.find((vehicle) => vehicle.id === vehicleId) ?? null,
                )
              }
            />
          </CardContent>
        </Card>

        <Card className="gap-0 rounded-xl border border-white/[0.08] bg-[#191b1d] py-0 text-slate-100 shadow-none ring-0">
          <CardHeader className="flex-row items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <div className="flex items-center gap-2 font-semibold">
              <Filter className="size-5 text-emerald-400" />
              Filters
            </div>
            <Button
              className="h-auto p-0 text-xs text-emerald-400 hover:bg-transparent hover:text-emerald-300"
              onClick={clearFilters}
              variant="ghost"
            >
              Clear All
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 p-4">
            <FilterSelect
              label="Status"
              onValueChange={(value) => {
                if (
                  value === "all" ||
                  value === "inside" ||
                  value === "outside" ||
                  value === "unknown"
                ) {
                  setStatusFilter(value);
                }
              }}
              selectedLabel={
                statusFilter === "all"
                  ? "All Status"
                  : statusFilter === "inside"
                    ? "Inside Geofence"
                    : statusFilter === "outside"
                      ? "Outside Geofence"
                      : "No Location"
              }
              value={statusFilter}
            >
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="inside">Inside Geofence</SelectItem>
              <SelectItem value="outside">Outside Geofence</SelectItem>
              <SelectItem value="unknown">No Location</SelectItem>
            </FilterSelect>
            <FilterSelect
              label="Vehicle Type"
              onValueChange={(value) => {
                if (value !== null) setTypeFilter(value);
              }}
              selectedLabel={selectValueLabel(typeFilter, "All Types")}
              value={typeFilter}
            >
              <SelectItem value="all">All Types</SelectItem>
              {vehicleTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Geofence"
              onValueChange={(value) => {
                if (value !== null) setGeofenceFilter(value);
              }}
              selectedLabel={selectValueLabel(
                geofenceFilter,
                "All Geofences",
              )}
              value={geofenceFilter}
            >
              <SelectItem value="all">All Geofences</SelectItem>
              {geofences.map((geofence) => (
                <SelectItem key={geofence.id} value={geofence.id}>
                  {geofence.name}
                </SelectItem>
              ))}
            </FilterSelect>
            <Button
              className="w-full border border-emerald-500/70 bg-transparent text-emerald-400 hover:bg-emerald-500/10"
              onClick={applyFilters}
              variant="outline"
            >
              <Filter />
              Apply Filters
            </Button>
          </CardContent>
        </Card>
      </section>

      <Card className="gap-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#191b1d] py-0 text-slate-100 shadow-none ring-0">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-2 font-semibold">
            <CarFront className="size-5 text-emerald-400" />
            Vehicles List
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Items per page:</span>
            <Select
              onValueChange={(value) => {
                if (value === null) return;
                setPageSize(Number(value));
                setPage(1);
              }}
              value={String(pageSize)}
            >
              <SelectTrigger
                aria-label="Items per page"
                className="h-8 w-[72px] border-white/[0.1] bg-white/[0.04] text-slate-200"
              >
                <SelectValue>{String(pageSize)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {[5, 10, 25].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              aria-label="Previous page"
              className="size-8 text-slate-300"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronLeft />
            </Button>
            <span className="min-w-8 text-center text-slate-100">{page}</span>
            <Button
              aria-label="Next page"
              className="size-8 text-slate-300"
              disabled={page >= pageCount}
              onClick={() =>
                setPage((current) => Math.min(current + 1, pageCount))
              }
              size="icon-sm"
              variant="ghost"
            >
              <ChevronRight />
            </Button>
          </div>
        </CardHeader>
        <Table>
          <TableHeader className="bg-white/[0.025]">
            <TableRow className="border-white/[0.07] hover:bg-transparent">
              <TableHead className="w-10 pl-4 text-xs text-slate-300">
                #
              </TableHead>
              <TableHead className="text-xs text-slate-300">
                Vehicle No.
              </TableHead>
              <TableHead className="text-xs text-slate-300">
                Driver Name
              </TableHead>
              <TableHead className="text-xs text-slate-300">
                Vehicle Type
              </TableHead>
              <TableHead className="text-xs text-slate-300">Phone</TableHead>
              <TableHead className="text-xs text-slate-300">
                Current Location
              </TableHead>
              <TableHead className="text-xs text-slate-300">
                Geofence Status
              </TableHead>
              <TableHead className="text-xs text-slate-300">Status</TableHead>
              <TableHead className="pr-4 text-right text-xs text-slate-300">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && vehicles.length === 0 ? (
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableCell
                  className="h-24 text-center text-slate-400"
                  colSpan={9}
                >
                  Loading vehicles...
                </TableCell>
              </TableRow>
            ) : visibleVehicles.length === 0 ? (
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableCell
                  className="h-24 text-center text-slate-400"
                  colSpan={9}
                >
                  {error
                    ? "Unable to load vehicles."
                    : "No vehicles match these filters."}
                </TableCell>
              </TableRow>
            ) : (
              visibleVehicles.map((vehicle, index) => {
                const rowNumber = (page - 1) * pageSize + index + 1;
                const location = locationByVehicleId.get(vehicle.id);
                const state = getGeofenceState(vehicle, location);
                const geofence = vehicleGeofence(vehicle);

                return (
                  <TableRow
                    className="border-white/[0.055] text-slate-200 hover:bg-white/[0.025]"
                    key={vehicle.id}
                  >
                    <TableCell className="pl-4 text-slate-300">
                      {rowNumber}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <CarFront className="size-4 text-emerald-400" />
                        <span className="font-medium">
                          {vehicle.vehicle_number}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{vehicle.driver_name}</TableCell>
                    <TableCell>{vehicle.vehicle_type}</TableCell>
                    <TableCell>{vehicle.phone}</TableCell>
                    <TableCell className="text-slate-300">
                      {location ? (
                        `${location.current_location.latitude.toFixed(4)}, ${location.current_location.longitude.toFixed(4)}`
                      ) : (
                        <span className="text-slate-500">
                          {locationLoading ? "Loading..." : "Unavailable"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-48 truncate">
                      {geofence?.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`border px-2 py-0.5 capitalize ${statusStyles[state]}`}
                      >
                        {state === "inside"
                          ? "Inside"
                          : state === "outside"
                            ? "Outside"
                            : "No Location"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          vehicle.status === "active"
                            ? "border border-emerald-500/20 bg-emerald-500/15 text-emerald-300"
                            : "border border-slate-500/20 bg-slate-500/15 text-slate-300"
                        }
                      >
                        {vehicle.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end gap-1">
                        <Button
                          aria-label={`View ${vehicle.vehicle_number}`}
                          className="size-7 text-slate-300 hover:bg-white/10 hover:text-white"
                          onClick={() => setSelectedVehicle(vehicle)}
                          size="icon-xs"
                          title="View vehicle"
                          variant="ghost"
                        >
                          <Eye />
                        </Button>
                        <Button
                          aria-label={`Edit ${vehicle.vehicle_number}`}
                          className="size-7 text-slate-500"
                          disabled
                          size="icon-xs"
                          title="Vehicle editing is not available in the backend API"
                          variant="ghost"
                        >
                          <Pencil />
                        </Button>
                        <Button
                          aria-label={`Delete ${vehicle.vehicle_number}`}
                          className="size-7 text-rose-500/60"
                          disabled
                          size="icon-xs"
                          title="Vehicle deletion is not available in the backend API"
                          variant="ghost"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-3 text-xs text-slate-400">
          <span>
            Showing {firstVehicle}–{lastVehicle} of {filteredVehicles.length}{" "}
            vehicles
          </span>
          <div className="flex items-center gap-1">
            <Button
              aria-label="First page"
              className="size-8 text-slate-300"
              disabled={page <= 1}
              onClick={() => setPage(1)}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronLeft />
            </Button>
            <span className="px-2 text-slate-200">
              Page {page} of {pageCount}
            </span>
            <Button
              aria-label="Last page"
              className="size-8 text-slate-300"
              disabled={page >= pageCount}
              onClick={() => setPage(pageCount)}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronRight />
            </Button>
          </div>
        </footer>
      </Card>

      <Dialog
        onOpenChange={(open) => {
          setIsAddOpen(open);
          if (!open) setFormError(null);
        }}
        open={isAddOpen}
      >
        <DialogContent className="border-white/10 bg-[#1b1d1f] text-slate-100 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              Add Vehicle
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Register a vehicle in your fleet.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={submitVehicle}>
            <FormField
              label="Vehicle Number"
              onChange={(value) =>
                setFormData((current) => ({
                  ...current,
                  vehicle_number: value,
                }))
              }
              placeholder="e.g. TN01AB1234"
              value={formData.vehicle_number}
            />
            <FormField
              label="Driver Name"
              onChange={(value) =>
                setFormData((current) => ({ ...current, driver_name: value }))
              }
              placeholder="Driver's full name"
              value={formData.driver_name}
            />
            <FormField
              label="Vehicle Type"
              onChange={(value) =>
                setFormData((current) => ({ ...current, vehicle_type: value }))
              }
              placeholder="e.g. Truck, Van, Car"
              value={formData.vehicle_type}
            />
            <FormField
              label="Phone"
              onChange={(value) =>
                setFormData((current) => ({ ...current, phone: value }))
              }
              placeholder="Driver contact number"
              type="tel"
              value={formData.phone}
            />
            {(formError || createError) && (
              <p className="text-sm text-rose-300" role="alert">
                {formError || createError}
              </p>
            )}
            <DialogFooter>
              <Button
                className="border-white/10 text-slate-200"
                onClick={() => setIsAddOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                className="bg-emerald-600 text-white hover:bg-emerald-500"
                disabled={creating}
                type="submit"
              >
                {creating ? "Registering..." : "Register Vehicle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        onOpenChange={(open) => {
          if (!open) setSelectedVehicle(null);
        }}
        open={selectedVehicle !== null}
      >
        {selectedVehicle && (
          <DialogContent className="border-white/10 bg-[#1b1d1f] text-slate-100">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">
                Vehicle Details
              </DialogTitle>
              <DialogDescription className="text-slate-400">
                Fleet vehicle information and latest reported location.
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              <Detail label="Vehicle Number">
                {selectedVehicle.vehicle_number}
              </Detail>
              <Detail label="Driver">{selectedVehicle.driver_name}</Detail>
              <Detail label="Vehicle Type">
                {selectedVehicle.vehicle_type}
              </Detail>
              <Detail label="Phone">{selectedVehicle.phone}</Detail>
              <Detail label="Status">{selectedVehicle.status}</Detail>
              <Detail label="Geofence">
                {vehicleGeofence(selectedVehicle)?.name ?? "Outside geofences"}
              </Detail>
              <Detail label="Current Location">
                {locationByVehicleId.has(selectedVehicle.id)
                  ? `${locationByVehicleId.get(selectedVehicle.id)?.current_location.latitude.toFixed(5)}, ${locationByVehicleId.get(selectedVehicle.id)?.current_location.longitude.toFixed(5)}`
                  : "No location reported"}
              </Detail>
            </dl>
          </DialogContent>
        )}
      </Dialog>

    </main>
  );
};

function SummaryCard({
  accent,
  icon,
  label,
  value,
}: {
  accent: "emerald" | "green" | "amber" | "rose";
  icon: ReactNode;
  label: string;
  value: number;
}) {
  const styles = {
    emerald: {
      border: "border-l-emerald-500",
      icon: "bg-emerald-500/10 text-emerald-400",
      value: "text-slate-100",
    },
    green: {
      border: "border-l-emerald-500",
      icon: "bg-emerald-500/10 text-emerald-400",
      value: "text-slate-100",
    },
    amber: {
      border: "border-l-amber-500",
      icon: "bg-amber-500/10 text-amber-400",
      value: "text-slate-100",
    },
    rose: {
      border: "border-l-rose-500",
      icon: "bg-rose-500/10 text-rose-400",
      value: "text-slate-100",
    },
  }[accent];

  return (
    <Card
      className={`min-h-[76px] flex-row items-center gap-3 rounded-xl border border-white/[0.07] border-l-[3px] ${styles.border} bg-[#191b1d] px-3 py-3 text-slate-100 shadow-none ring-0 sm:px-4`}
    >
      <CardContent className="flex-row items-center gap-3 px-0">
        <div
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${styles.icon}`}
        >
          {icon}
        </div>
        <div>
          <p className={`text-2xl font-semibold leading-tight ${styles.value}`}>
            {value.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}

function FilterSelect({
  children,
  label,
  onValueChange,
  selectedLabel,
  value,
}: {
  children: ReactNode;
  label: string;
  onValueChange: (value: string | null) => void;
  selectedLabel: string;
  value: string;
}) {
  return (
    <label className="grid gap-1.5 text-xs text-slate-300">
      <span>{label}</span>
      <Select onValueChange={onValueChange} value={value}>
        <SelectTrigger className="h-9 w-full border-white/[0.1] bg-white/[0.025] text-slate-100">
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </label>
  );
}

function FormField({
  label,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  value: string;
}) {
  const id = `vehicle-${label.toLowerCase().replaceAll(" ", "-")}`;

  return (
    <div className="grid gap-2">
      <Label className="text-sm text-slate-200" htmlFor={id}>
        {label}
      </Label>
      <Input
        autoComplete="off"
        className="border-white/10 bg-white/[0.03] text-slate-100 placeholder:text-slate-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required
        type={type}
        value={value}
      />
    </div>
  );
}

function Detail({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs text-slate-400">{label}</dt>
      <dd className="break-all font-medium capitalize text-slate-100">
        {children}
      </dd>
    </div>
  );
}

export default VehiclePage;
