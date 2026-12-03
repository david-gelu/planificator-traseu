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
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";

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
      <SidebarHeader className="flex-row items-center justify-between border-b px-4 py-4">
        <Link href="/" className="font-bold text-foreground">
          RATBV Brașov
        </Link>
        <ThemeToggle />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigare</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild>
                    <Link href={item.href}>
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
