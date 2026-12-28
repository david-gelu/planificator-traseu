"use client";

import Link from "next/link";
import {
  BusFront,
  Clock3,
  Heart,
  Home,
  BookOpen,
  Info,
  Scale,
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
  SidebarMenuBadge,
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
  { href: "/ghiduri", label: "Ghiduri", icon: BookOpen },
  { href: "/alerte", label: "Alerte", icon: Megaphone },
  { href: "/favorite", label: "Favorite", icon: Heart },
  { href: "/despre", label: "Despre", icon: Info },
  { href: "/licente", label: "Licențe", icon: Scale },
];

export function AppSidebar({ alertCount = 0 }: { alertCount?: number }) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center justify-between border-b px-4 py-4 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:px-0">
        <Link href="/" className="flex items-center gap-2 font-bold text-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/mark.svg" alt="" width={28} height={28} className="size-7 shrink-0" />
          <span className="group-data-[collapsible=icon]:hidden">Traseu BV</span>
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
              {items.map((item) => {
                const count = item.href === "/alerte" ? alertCount : 0;
                const label = count > 0 ? `${item.label} (${count})` : item.label;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild tooltip={label}>
                      <Link
                        href={item.href}
                        className="bg-transparent"
                        aria-label={count > 0 ? `${item.label}, ${count} noi` : undefined}
                      >
                        <span className="relative flex">
                          <item.icon />
                          {count > 0 && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -right-1 hidden size-2 rounded-full bg-destructive group-data-[collapsible=icon]:block"
                            />
                          )}
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {count > 0 && (
                      <SidebarMenuBadge className="bg-destructive text-destructive-foreground">
                        {count > 99 ? "99+" : count}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
              <AdRow position="sus" inSidebar />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
