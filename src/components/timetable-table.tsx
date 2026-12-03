"use client";

import { useMemo, useState } from "react";
import type { GtfsRoute, RoutingPackage } from "@/lib/data";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function TimetableTable({
  route,
  routing,
}: {
  route: GtfsRoute;
  routing: RoutingPackage;
}) {
  const [date, setDate] = useState("2026-12-03");
  const [direction, setDirection] = useState(0);

  const dayType = useMemo(() => {
    const day = new Date(`${date}T12:00:00`).getDay();
    if (day === 0) return "Duminică / sărbătoare";
    if (day === 6) return "Sâmbătă";
    return "Zi lucrătoare";
  }, [date]);

  const trips = routing.trips.filter(
    (trip) => trip.routeId === route.id && trip.directionId === direction,
  );

  const rows = useMemo(() => {
    const minutesByHour = new Map<number, number[]>();
    trips.forEach((trip) => {
      const departure = trip.stopTimes[0];
      const hour = Math.floor(departure / 3600);
      const minute = Math.floor((departure % 3600) / 60);
      const list = minutesByHour.get(hour) ?? [];
      list.push(minute);
      minutesByHour.set(hour, list);
    });
    return Array.from(minutesByHour.entries())
      .sort(([a], [b]) => a - b)
      .map(([hour, minutes]) => ({
        hour,
        minutes: Array.from(new Set(minutes)).sort((a, b) => a - b),
      }));
  }, [trips]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          Data
          <Input
            id="timetable-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          Sens
          <Select
            value={String(direction)}
            onValueChange={(value) => setDirection(Number(value))}
          >
            <SelectTrigger aria-label="Sensul călătoriei">
              <SelectValue placeholder="Alege sensul" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Dus</SelectItem>
              <SelectItem value="1">Întors</SelectItem>
            </SelectContent>
          </Select>
        </label>
      </div>
      <p className="mb-4 rounded-md bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-900">
        Tip orar: {dayType}
      </p>
      <div className="rounded-lg border">
        <Table>
          <TableHeader className="bg-slate-100">
            <TableRow>
              <TableHead className="w-16">Ora</TableHead>
              <TableHead>Minute</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.hour}>
                <TableCell className="font-bold">{String(row.hour).padStart(2, "0")}</TableCell>
                <TableCell>
                  {row.minutes.map((minute) => (
                    <span
                      key={minute}
                      className="mr-2 inline-grid min-w-8 place-items-center rounded-md bg-sky-100 px-1 py-1"
                    >
                      {String(minute).padStart(2, "0")}
                    </span>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {rows.length === 0 && (
        <p className="mt-4 text-muted-foreground">Nu există plecări pentru acest sens în mini-feedul de dezvoltare.</p>
      )}
    </div>
  );
}
