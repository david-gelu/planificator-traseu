"use client";

import dynamic from "next/dynamic";
import type { NetworkMapProps } from "@/components/network-map";

const NetworkMap = dynamic<NetworkMapProps>(
  () => import("@/components/network-map").then((module) => module.NetworkMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[420px] animate-pulse rounded-lg border bg-slate-100" />
    ),
  },
);

export function NetworkMapLoader(props: NetworkMapProps) {
  return <NetworkMap {...props} />;
}
