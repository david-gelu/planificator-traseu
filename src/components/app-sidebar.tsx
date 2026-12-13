"use client";

import Link from "next/link";
import {
  BusFront,
  Clock3,
  Heart,
  Home,
  Info,
  Map,
  Megaphone,
  Route,
  TrainFront,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdRow } from "./ad-row";

const items = [
  { href: "/", label: "Acasă", icon: Home },
  { href: "/planificator", label: "Planificator", icon: Route },
  { href: "/harta", label: "Harta rețelei", icon: Map },
  { href: "/linii", label: "Linii", icon: BusFront },
  { href: "/statii", label: "Stații", icon: TrainFront },
  { href: "/orare", label: "Orare", icon: Clock3 },
  { href: "/alerte", label: "Alerte", icon: Megaphone },
  { href: "/favorite", label: "Favorite", icon: Heart },
  { href: "/despre", label: "Despre", icon: Info },
];

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center justify-between border-b px-4 py-4 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:px-0">
        <Link
          href="/"
          className="font-bold text-foreground group-data-[collapsible=icon]:hidden"
        >
          Traseu BV
        </Link>
        <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
          <SidebarTrigger
            aria-label="Restrânge sau extinde meniul"
            title="Restrânge sau extinde meniul"
          />
          <ThemeToggle />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigare</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="flex flex-col gap-1">
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild tooltip={item.label}>
                    <Link href={item.href} className="bg-transparent">
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <AdRow position="sus" inSidebar />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
