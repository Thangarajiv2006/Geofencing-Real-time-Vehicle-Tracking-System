import Home from "@/app/pages/Home";
import Vechicle from "@/app/pages/Vechicle";
import Geofences from "@/app/pages/Geofences";
import Tracking from "@/app/pages/Tracking";
import Alerts from "@/app/pages/Alerts";
import AlertsRecent from "@/app/pages/AlertsRecent";
import Violations from "@/app/pages/Violations";

export const pageContent = {
  Home: {
    title: "Analytics",
    description: "View analytics and insights about your data.",
    breadcrumbs: [{ label: "Dashboard", link: "/" }],
    Tsx: Home,
  },
  Vehicles: {
    title: "Vehicle Management",
    description: "Manage your vehicles and their details.",
    breadcrumbs: [{ label: "Vehicle Management", link: "/vehicles" }],
    Tsx: Vechicle,
  },
  Geofences: {
    title: "Geofence Management",
    description: "Manage your geofences and their settings.",
    breadcrumbs: [{ label: "Geofence Management", link: "/geofences" }],
    Tsx: Geofences,
  },
  Tracking: {
    title: "Live Vehicle Tracking",
    description: "Track your vehicles in real-time.",
    breadcrumbs: [{ label: "Live Vehicle Tracking", link: "/tracking" }],
    Tsx: Tracking,
  },
  Alerts: {
    title: "Alert Configuration",
    description: "Configure alerts for your vehicles.",
    breadcrumbs: [{ label: "Alert Configuration", link: "/alerts" }],
    Tsx: Alerts,
  },
  AlertsRecent: {
    title: "Recent Alerts",
    description: "View recent alerts for your vehicles.",
    breadcrumbs: [
      { label: "Alert Configuration", link: "/alerts" },
      { label: "Recent Alerts", link: "/alerts/recent" },
    ],
    Tsx: AlertsRecent,
  },
  Violations: {
    title: "Violation History",
    description: "View historical violation data.",
    breadcrumbs: [{ label: "Violation History", link: "/violations" }],
    Tsx: Violations,
  },
};
