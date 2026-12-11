import type { ComponentType } from "react";

import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

const HomeLayout = ({
  PageData,
}: {
  PageData: { Tsx: ComponentType };
}) => {
  return (
    <SidebarProvider className="">
      <AppSidebar />
      <SidebarInset>
        <div className="mx-5">
          <PageData.Tsx />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default HomeLayout;
