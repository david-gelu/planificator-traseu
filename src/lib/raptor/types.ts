import type { GtfsRoute, GtfsStop, RoutingPackage } from "@/lib/data";

export type RoutingData = Pick<
  RoutingPackage,
  "stops" | "routes" | "trips" | "shapes" | "pedestrianTransfers" | "serviceDates"
>;

export type JourneyMode = "depart-at" | "arrive-by";

export interface JourneyRequest {
  origin: { lat: number; lon: number };
  destination: { lat: number; lon: number };
  date: string;
  timeSeconds: number;
  mode?: JourneyMode;
  windowMinutes?: number;
  maxTransfers?: number;
  maxResults?: number;
  intervalMinutes?: number;
}

export interface JourneyLeg {
  type: "walk" | "wait" | "ride";
  fromStopId: string;
  toStopId: string;
  departureTime: number;
  arrivalTime: number;
  route?: GtfsRoute;
  headsign?: string;
  stopCount?: number;
  geometry?: string;
}

export interface Journey {
  departureTime: number;
  arrivalTime: number;
  transfers: number;
  legs: JourneyLeg[];
  accessMeters: number;
  egressMeters: number;
  earlyOrLateMinutes?: number;
}

export interface IndexedStop extends GtfsStop {
  distanceMeters: number;
  walkSeconds: number;
}
