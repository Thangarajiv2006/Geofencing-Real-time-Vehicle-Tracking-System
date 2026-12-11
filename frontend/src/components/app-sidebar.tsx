"use client";

import * as React from "react";

import { NavMain } from "@/components/nav-main";
import { TeamSwitcher } from "@/components/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";

import {
  Bell,
  Fence,
  History,
  LayoutDashboard,
  MapPinned,
  Navigation,
  Truck,
} from "lucide-react";

// This is sample data.
const data = {
  company: {
    name: "MapUp",
    logo: <Navigation />,
    plan: "GeoFencing & Real-time Vehicle Tracking System",
  },

  navMain: [
    {
      title: "Dashboard",
      url: "/",
      icon: <LayoutDashboard />,
      isActive: true,
    },
    {
      title: "Vehicle Management",
      url: "/vehicles",
      icon: <Truck />,
      isActive: false,
    },
    {
      title: "Geofence Management",
      url: "/geofences",
      icon: <Fence />,
      isActive: false,
    },
    {
      title: "Live Vehicle Tracking",
      url: "/tracking",
      icon: <MapPinned />,
      isActive: false,
    },
    {
      title: "Alert Configuration",
      url: "/alerts",
      icon: <Bell />,
      isActive: false,
    },
    {
      title: "Violation History",
      url: "/violations",
      icon: <History />,
      isActive: false,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher company={data.company} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
    </Sidebar>
  );
}
