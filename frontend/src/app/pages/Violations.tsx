import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CalendarDays,
  CarFront,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Filter,
  History,
  MapPin,
  RotateCcw,
  Search,
} from "lucide-react";

import { fetchGeofences } from "../../actions/geofenceActions";
import { fetchVehicles } from "../../actions/vehicleActions";
import { fetchViolations } from "../../actions/violationActions";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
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
import type { Violation, ViolationFilters } from "../../types/violationTypes";

const pageSizes = [10, 25, 50];
const vehicleColors = [
  "text-emerald-400",
  "text-sky-400",
  "text-violet-400",
  "text-amber-400",
];
const geofenceColors = [
  "text-emerald-400",
  "text-amber-400",
  "text-violet-400",
  "text-rose-400",
];

type DateRange = "7" | "30" | "90" | "all";
type EventFilter = "all" | "entry" | "exit";

interface FilterSelection {
  vehicleId: string;
  geofenceId: string;
  eventType: EventFilter;
  dateRange: DateRange;
}

const defaultFilters: FilterSelection = {
  vehicleId: "all",
  geofenceId: "all",
  eventType: "all",
  dateRange: "30",
};

const buildApiFilters = (
  filters: FilterSelection,
): ViolationFilters => {
  const apiFilters: ViolationFilters = { limit: 500 };

  if (filters.vehicleId !== "all") {
    apiFilters.vehicle_id = filters.vehicleId;
  }
  if (filters.geofenceId !== "all") {
    apiFilters.geofence_id = filters.geofenceId;
  }
  if (filters.dateRange !== "all") {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - Number(filters.dateRange));
    apiFilters.start_date = start.toISOString();
    apiFilters.end_date = end.toISOString();
  }

  return apiFilters;
};

const formatTimestamp = (timestamp: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(timestamp));

const formatPeriod = (range: DateRange) => {
  if (range === "all") return "All recorded history";

  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - Number(range));

  const dateOptions: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
  };
  const startLabel = new Intl.DateTimeFormat(undefined, dateOptions).format(
    start,
  );
  const endLabel = new Intl.DateTimeFormat(undefined, {
    ...dateOptions,
    year: "numeric",
  }).format(end);

  return `${startLabel} – ${endLabel}`;
};

const escapeCsv = (value: string | number) =>
  `"${String(value).replaceAll('"', '""')}"`;

const Violations = () => {
  const dispatch = useAppDispatch();
  const { violations, totalCount, loading, error } = useAppSelector(
    (state) => state.violations,
  );
  const { vehicles, error: vehicleError } = useAppSelector(
    (state) => state.vehicles,
  );
  const { geofences, error: geofenceError } = useAppSelector(
    (state) => state.geofences,
  );

  const [filters, setFilters] = useState<FilterSelection>(defaultFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<FilterSelection>(defaultFilters);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedViolation, setSelectedViolation] =
    useState<Violation | null>(null);

  useEffect(() => {
    void dispatch(fetchVehicles());
    void dispatch(fetchGeofences());
    void dispatch(fetchViolations(buildApiFilters(defaultFilters)));
  }, [dispatch]);

  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );

  const filteredViolations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return violations.filter((violation) => {
      if (
        appliedFilters.eventType !== "all" &&
        violation.event_type.toLowerCase() !== appliedFilters.eventType
      ) {
        return false;
      }

      if (!normalizedSearch) return true;

      const driver = vehicleById.get(violation.vehicle_id)?.driver_name ?? "";
      return [
        violation.vehicle_number,
        driver,
        violation.geofence_name,
        violation.event_type,
        violation.latitude,
        violation.longitude,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [appliedFilters.eventType, search, vehicleById, violations]);

  const pageCount = Math.max(1, Math.ceil(filteredViolations.length / pageSize));
  const visibleViolations = filteredViolations.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const entryCount = violations.filter(
    (violation) => violation.event_type.toLowerCase() === "entry",
  ).length;
  const exitCount = violations.filter(
    (violation) => violation.event_type.toLowerCase() === "exit",
  ).length;
  const displayTotal =
    appliedFilters.eventType === "all" && !search.trim()
      ? totalCount
      : filteredViolations.length;
  const firstResult =
    filteredViolations.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastResult = Math.min(page * pageSize, filteredViolations.length);
  const periodLabel = formatPeriod(appliedFilters.dateRange);

  const updateFilter = <K extends keyof FilterSelection>(
    key: K,
    value: FilterSelection[K],
  ) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = () => {
    setPage(1);
    setAppliedFilters(filters);
    void dispatch(fetchViolations(buildApiFilters(filters)));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    setAppliedFilters(defaultFilters);
    setSearch("");
    setPage(1);
    void dispatch(fetchViolations(buildApiFilters(defaultFilters)));
  };

  const exportReport = () => {
    const rows = [
      [
        "Vehicle",
        "Driver",
        "Geofence",
        "Event Type",
        "Latitude",
        "Longitude",
        "Timestamp",
      ],
      ...filteredViolations.map((violation) => [
        violation.vehicle_number,
        vehicleById.get(violation.vehicle_id)?.driver_name ?? "",
        violation.geofence_name,
        violation.event_type,
        violation.latitude,
        violation.longitude,
        violation.timestamp,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "violation-history.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="dark min-h-[calc(100vh-1rem)] space-y-4 rounded-xl bg-[#111315] p-4 text-slate-100 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="Search violation history"
            className="h-10 border-white/[0.08] bg-white/[0.04] pl-10 text-sm placeholder:text-slate-400"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search vehicles, geofences..."
            value={search}
          />
        </div>
        <div className="flex items-center gap-3">
          <Button
            aria-label="Notifications"
            className="relative text-slate-300 hover:bg-white/10 hover:text-white"
            size="icon"
            variant="ghost"
          >
            <Bell className="size-5" />
            <span className="absolute right-1 top-1 size-2 rounded-full bg-rose-500" />
          </Button>
          <Badge className="h-8 gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-400" />
            Live
          </Badge>
        </div>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
            <History className="size-8" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Violation History
            </h1>
            <p className="text-sm text-slate-400">
              View and analyze past geofence violations and events
            </p>
          </div>
        </div>
        <Button
          className="border-white/[0.09] bg-white/[0.04] text-slate-100 hover:bg-white/10"
          onClick={exportReport}
          variant="outline"
        >
          <Download />
          Export Report
        </Button>
      </section>

      {(error || vehicleError || geofenceError) && (
        <div
          aria-live="polite"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          role="alert"
        >
          {error || vehicleError || geofenceError}
        </div>
      )}

      <section
        aria-label="Violation summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <SummaryCard
          accent="emerald"
          icon={<CarFront className="size-7" />}
          label="Total Violations"
          value={totalCount.toLocaleString()}
        />
        <SummaryCard
          accent="emerald"
          icon={<ArrowRight className="size-7" />}
          label="Entry Events"
          value={entryCount.toLocaleString()}
        />
        <SummaryCard
          accent="rose"
          icon={<ArrowLeftRight className="size-7" />}
          label="Exit Events"
          value={exitCount.toLocaleString()}
        />
        <SummaryCard
          accent="violet"
          icon={<CalendarDays className="size-7" />}
          label="Selected Period"
          value={periodLabel}
        />
      </section>

      <Card className="gap-0 rounded-xl border border-white/[0.08] bg-[#191b1d] py-3 text-slate-100 shadow-none ring-0">
        <CardContent className="grid items-end gap-3 px-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:px-4">
          <FilterSelect
            label="Vehicle"
            onValueChange={(value) => {
              if (value !== null) updateFilter("vehicleId", value);
            }}
            selectedLabel={
              filters.vehicleId === "all"
                ? "All Vehicles"
                : (vehicles.find(
                    (vehicle) => vehicle.id === filters.vehicleId,
                  )?.vehicle_number ?? "Select Vehicle")
            }
            value={filters.vehicleId}
          >
            <SelectItem value="all">All Vehicles</SelectItem>
            {vehicles.map((vehicle) => (
              <SelectItem key={vehicle.id} value={vehicle.id}>
                {vehicle.vehicle_number}
              </SelectItem>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Geofence"
            onValueChange={(value) => {
              if (value !== null) updateFilter("geofenceId", value);
            }}
            selectedLabel={
              filters.geofenceId === "all"
                ? "All Geofences"
                : (geofences.find(
                    (geofence) => geofence.id === filters.geofenceId,
                  )?.name ?? "Select Geofence")
            }
            value={filters.geofenceId}
          >
            <SelectItem value="all">All Geofences</SelectItem>
            {geofences.map((geofence) => (
              <SelectItem key={geofence.id} value={geofence.id}>
                {geofence.name}
              </SelectItem>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Event Type"
            onValueChange={(value) => {
              if (value === "all" || value === "entry" || value === "exit") {
                updateFilter("eventType", value);
              }
            }}
            selectedLabel={
              filters.eventType === "all"
                ? "All Events"
                : filters.eventType === "entry"
                  ? "Entry Events"
                  : "Exit Events"
            }
            value={filters.eventType}
          >
            <SelectItem value="all">All Events</SelectItem>
            <SelectItem value="entry">Entry Events</SelectItem>
            <SelectItem value="exit">Exit Events</SelectItem>
          </FilterSelect>
          <FilterSelect
            label="Date Range"
            onValueChange={(value) => {
              if (
                value === "7" ||
                value === "30" ||
                value === "90" ||
                value === "all"
              ) {
                updateFilter("dateRange", value);
              }
            }}
            selectedLabel={
              filters.dateRange === "all"
                ? "All Time"
                : `Last ${filters.dateRange} Days`
            }
            value={filters.dateRange}
          >
            <SelectItem value="7">Last 7 Days</SelectItem>
            <SelectItem value="30">Last 30 Days</SelectItem>
            <SelectItem value="90">Last 90 Days</SelectItem>
            <SelectItem value="all">All Time</SelectItem>
          </FilterSelect>
          <div className="flex justify-end gap-2 pt-2 lg:pt-0">
            <Button
              className="border-white/[0.12] text-slate-200 hover:bg-white/10"
              onClick={resetFilters}
              variant="outline"
            >
              <RotateCcw />
              Reset
            </Button>
            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-500"
              disabled={loading}
              onClick={applyFilters}
            >
              <Filter />
              {loading ? "Loading" : "Apply Filters"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#191b1d] py-0 text-slate-100 shadow-none ring-0">
        <Table>
          <TableHeader className="bg-white/[0.025]">
            <TableRow className="border-white/[0.07] hover:bg-transparent">
              <TableHead className="w-12 pl-4 text-slate-300">#</TableHead>
              <TableHead className="text-slate-300">Vehicle</TableHead>
              <TableHead className="text-slate-300">Driver</TableHead>
              <TableHead className="text-slate-300">Geofence</TableHead>
              <TableHead className="text-slate-300">Event Type</TableHead>
              <TableHead className="text-slate-300">Location</TableHead>
              <TableHead className="text-slate-300">Timestamp</TableHead>
              <TableHead className="pr-4 text-right text-slate-300">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && violations.length === 0 ? (
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableCell
                  className="h-28 text-center text-slate-400"
                  colSpan={8}
                >
                  Loading violation history...
                </TableCell>
              </TableRow>
            ) : visibleViolations.length === 0 ? (
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableCell
                  className="h-28 text-center text-slate-400"
                  colSpan={8}
                >
                  {error
                    ? "Unable to load violation history."
                    : "No violations match these filters."}
                </TableCell>
              </TableRow>
            ) : (
              visibleViolations.map((violation, index) => {
                const rowNumber = (page - 1) * pageSize + index + 1;
                const vehicle = vehicleById.get(violation.vehicle_id);
                const eventType = violation.event_type.toLowerCase();
                const isEntry = eventType === "entry";

                return (
                  <TableRow
                    className="border-white/[0.055] text-slate-200 hover:bg-white/[0.025]"
                    key={violation.id}
                  >
                    <TableCell className="pl-4 text-slate-300">
                      {rowNumber}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <CarFront
                          className={`size-5 ${vehicleColors[(rowNumber - 1) % vehicleColors.length]}`}
                        />
                        <span className="font-medium">
                          {violation.vehicle_number}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{vehicle?.driver_name ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <MapPin
                          className={`size-4 ${geofenceColors[(rowNumber - 1) % geofenceColors.length]}`}
                        />
                        <span>{violation.geofence_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          isEntry
                            ? "gap-1.5 border border-emerald-400/20 bg-emerald-500/20 px-2.5 text-emerald-300"
                            : "gap-1.5 border border-rose-400/20 bg-rose-500/20 px-2.5 text-rose-300"
                        }
                      >
                        {isEntry ? (
                          <ArrowRight className="size-3" />
                        ) : (
                          <ArrowDownLeft className="size-3" />
                        )}
                        {isEntry ? "Entry" : "Exit"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-300">
                      <div className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0 text-slate-400" />
                        {violation.latitude.toFixed(4)},{" "}
                        {violation.longitude.toFixed(4)}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-300">
                      {formatTimestamp(violation.timestamp)}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button
                        className="h-7 rounded-full border-emerald-500/30 px-3 text-xs text-emerald-300 hover:bg-emerald-500/10"
                        onClick={() => setSelectedViolation(violation)}
                        size="sm"
                        variant="outline"
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-3 text-xs text-slate-400">
          <span>
            Showing {firstResult}–{lastResult} of{" "}
            {displayTotal.toLocaleString()} violations
            {appliedFilters.eventType !== "all" || search.trim()
              ? " in loaded results"
              : ""}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span>Rows per page:</span>
            <Select
              onValueChange={(value) => {
                if (value === null) return;
                setPageSize(Number(value));
                setPage(1);
              }}
              value={String(pageSize)}
            >
              <SelectTrigger
                aria-label="Rows per page"
                className="h-8 w-[74px] border-white/[0.1] bg-white/[0.04] text-slate-200"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              aria-label="First page"
              className="size-8 text-slate-300"
              disabled={page <= 1}
              onClick={() => setPage(1)}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronsLeft />
            </Button>
            <Button
              aria-label="Previous page"
              className="size-8 text-slate-300"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronLeft />
            </Button>
            <span className="min-w-16 text-center text-slate-200">
              {page} / {pageCount}
            </span>
            <Button
              aria-label="Next page"
              className="size-8 text-slate-300"
              disabled={page >= pageCount}
              onClick={() =>
                setPage((current) => Math.min(pageCount, current + 1))
              }
              size="icon-sm"
              variant="ghost"
            >
              <ChevronRight />
            </Button>
            <Button
              aria-label="Last page"
              className="size-8 text-slate-300"
              disabled={page >= pageCount}
              onClick={() => setPage(pageCount)}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronsRight />
            </Button>
          </div>
        </footer>
      </Card>

      <Dialog
        onOpenChange={(open) => {
          if (!open) setSelectedViolation(null);
        }}
        open={selectedViolation !== null}
      >
        {selectedViolation && (
          <DialogContent className="border-white/10 bg-[#1b1d1f] text-slate-100">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">
                Violation details
              </DialogTitle>
              <DialogDescription className="text-slate-400">
                Event recorded at {formatTimestamp(selectedViolation.timestamp)}
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              <Detail label="Vehicle">
                {selectedViolation.vehicle_number}
              </Detail>
              <Detail>
                {vehicleById.get(selectedViolation.vehicle_id)?.driver_name ??
                  "Driver"}
              </Detail>
              <Detail label="Geofence">
                {selectedViolation.geofence_name}
              </Detail>
              <Detail label="Event">
                {selectedViolation.event_type}
              </Detail>
              <Detail label="Latitude">
                {selectedViolation.latitude}
              </Detail>
              <Detail label="Longitude">
                {selectedViolation.longitude}
              </Detail>
              <Detail label="Event ID">{selectedViolation.id}</Detail>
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
  accent: "emerald" | "rose" | "violet";
  icon: ReactNode;
  label: string;
  value: string;
}) {
  const accentClasses = {
    emerald: {
      border: "border-l-emerald-500",
      icon: "bg-emerald-500/10 text-emerald-400",
    },
    rose: {
      border: "border-l-rose-500",
      icon: "bg-rose-500/10 text-rose-400",
    },
    violet: {
      border: "border-l-violet-500",
      icon: "bg-violet-500/10 text-violet-400",
    },
  }[accent];

  return (
    <Card
      className={`min-h-[82px] flex-row items-center gap-4 rounded-xl border border-white/[0.07] border-l-[3px] ${accentClasses.border} bg-[#191b1d] px-3 py-3 text-slate-100 shadow-none ring-0 sm:px-4`}
    >
      <CardContent className="flex-row items-center gap-3 px-0">
        <div
          className={`flex size-12 shrink-0 items-center justify-center rounded-full ${accentClasses.icon}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold leading-tight sm:text-2xl">
            {value}
          </p>
          <p className="mt-1 truncate text-sm text-slate-400">{label}</p>
        </div>
      </CardContent>
    </Card>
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
    <label className="grid min-w-0 gap-1.5 text-sm text-slate-300">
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

function Detail({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs text-slate-400">{label ?? " "}</dt>
      <dd className="break-all font-medium text-slate-100">{children}</dd>
    </div>
  );
}

export default Violations;
