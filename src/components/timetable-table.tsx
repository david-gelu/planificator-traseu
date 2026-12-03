"use client";

import { useMemo, useState } from "react";
import { useEffect } from "react";
import { getDeparturesForDate, type TimetableData } from "@/lib/timetable";
import { Calendar } from "@/components/calendar";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function TimetableTable({ timetable }: { timetable: TimetableData }) {
  const [date, setDate] = useState("");
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    const timer = window.setTimeout(() => setDate(today), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const dayType = useMemo(() => {
    if (!date) return "Selectează data";
    const day = new Date(`${date}T12:00:00`).getDay();
    if (day === 0) return "Duminică / sărbătoare";
    if (day === 6) return "Sâmbătă";
    return "Zi lucrătoare";
  }, [date]);

  const departures = useMemo(
    () => getDeparturesForDate(timetable, direction, date),
    [timetable, direction, date],
  );

  const rows = useMemo(() => {
    const minutesByHour = new Map<number, number[]>();
    departures.forEach((departure) => {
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
  }, [departures]);
  const calendarDate = date ? new Date(`${date}T12:00:00`) : null;

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Label htmlFor="timetable-date">Data</Label>
          <Calendar
            id="timetable-date"
            ariaLabel="Selectează data orarului"
            value={calendarDate}
            onChange={(value) => {
              if (value instanceof Date) {
                setDate(
                  [
                    value.getFullYear(),
                    String(value.getMonth() + 1).padStart(2, "0"),
                    String(value.getDate()).padStart(2, "0"),
                  ].join("-"),
                );
              }
            }}
            desc="Alege data pentru care vrei să verifici plecările."
          />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Label htmlFor="timetable-direction">Sens</Label>
          <Select
            value={String(direction)}
            onValueChange={(value) => setDirection(Number(value))}
          >
            <SelectTrigger
              id="timetable-direction"
              aria-label="Sensul călătoriei"
            >
              <SelectValue placeholder="Alege sensul" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Dus</SelectItem>
              <SelectItem value="1">Întors</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <p className="mb-4 rounded-md bg-muted px-4 py-3 text-sm font-semibold text-foreground">
        Tip orar: {dayType}
      </p>
      <div className="rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="w-16">Ora</TableHead>
              <TableHead>Minute</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.hour}>
                <TableCell className="font-bold">
                  {String(row.hour).padStart(2, "0")}
                </TableCell>
                <TableCell>
                  {row.minutes.map((minute) => (
                    <span
                      key={minute}
                      className="mr-2 inline-grid min-w-8 place-items-center rounded-md bg-secondary px-1 py-1 text-secondary-foreground"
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
        <p className="mt-4 text-muted-foreground">
          Nu există plecări active pentru sensul și data selectate în feedul
          GTFS.
        </p>
      )}
    </div>
  );
}
