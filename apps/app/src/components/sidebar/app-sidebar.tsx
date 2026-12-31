"use client";

import { APP_CONFIG, paths } from "@starivaprint/config";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@starivaprint/ui";
import { IconDashboard, IconSettings } from "@tabler/icons-react";
import type * as React from "react";
import { PrintMark } from "~/components/print-mark";
import { NavMain, NavSecondary, NavUser } from "~/components/sidebar";

const data = {
  navMain: [
    {
      title: "Личный кабинет",
      url: paths.dashboard.root,
      icon: IconDashboard,
      isActive: true,
      items: [
        { title: "Обзор", url: paths.dashboard.root },
        { title: "Мои заказы", url: paths.dashboard.orders },
        { title: "B2B-тиражи", url: paths.dashboard.b2b },
      ],
    },
  ],
  navSecondary: [
    { title: "Настройки", url: paths.settings.root, icon: IconSettings },
  ],
  documents: [],
};

export function AppSidebar({
  user,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: { name: string; email: string; avatar: string };
}) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<a href={paths.dashboard.root} />}
            >
              <div className="shrink-0">
                <PrintMark />
              </div>
              <div className="grid flex-1 text-left text-lg leading-tight tracking-tight">
                <span className="truncate font-semibold">
                  {APP_CONFIG.name}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
