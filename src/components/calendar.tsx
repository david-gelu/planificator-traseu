"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Calendar as PrimeReactCalendar } from "primereact/calendar";
import type { Nullable } from "primereact/ts-helpers";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { normalizeCalendarValue } from "@/lib/utils";

export type CalendarValue = Nullable<Date | Date[] | (Date | null)[]>;

interface CalendarDayContext {
  date: Date;
  day: number;
  month: number;
  year: number;
  today: boolean;
  selected: boolean;
  selectable: boolean;
  inRange?: boolean;
  disabled?: boolean;
}

interface CalendarProps {
  value?: CalendarValue;
  onChange?: (value: CalendarValue) => void;
  showTime?: boolean;
  selectionMode?: "single" | "multiple" | "range";
  desc?: string;
  inline?: boolean;
  showWeek?: boolean;
  id?: string;
  ariaLabel?: string;
}

function isDate(value: unknown): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}

function formatDateLabel(
  value: CalendarValue,
  mode: "single" | "multiple" | "range",
  showTime = false,
) {
  const dateFormat = showTime ? "dd.MM.yyyy HH:mm" : "dd.MM.yyyy";
  if (!value) return "Selectează data";

  if (mode === "single") {
    return isDate(value) ? format(value, dateFormat) : "Selectează data";
  }

  if (mode === "multiple" && Array.isArray(value)) {
    const dates: Date[] = [];
    for (const item of value) {
      if (isDate(item)) dates.push(item);
    }
    if (dates.length === 0) return "Selectează data";
    return dates.map((date) => format(date, dateFormat)).join(", ");
  }

  if (mode === "range" && Array.isArray(value)) {
    const [from, to] = value;
    const startDate = isDate(from) ? from : null;
    const endDate = isDate(to) ? to : null;
    if (startDate && endDate) {
      return `${format(startDate, dateFormat)} – ${format(endDate, dateFormat)}`;
    }
    if (startDate) return `${format(startDate, dateFormat)} – …`;
  }

  return "Selectează data";
}

export function Calendar({
  value,
  onChange,
  showTime,
  selectionMode = "single",
  desc,
  inline = true,
  showWeek,
  id = "date-calendar",
  ariaLabel = "Selectează data",
}: CalendarProps) {
  const [open, setOpen] = useState(false);
  const [tempValue, setTempValue] = useState<CalendarValue>(value);

  function closeDialog(nextOpen: boolean) {
    setOpen(nextOpen);
    setTempValue(value);
  }

  function saveValue() {
    const normalized = normalizeCalendarValue(tempValue);
    onChange?.(normalized);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={closeDialog}>
      <DialogTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-label={ariaLabel}
          className="justify-start font-normal"
        >
          {formatDateLabel(value, selectionMode, showTime)}
        </Button>
      </DialogTrigger>
      <DialogContent className="z-[99999] w-[calc(100vw-2rem)] gap-3 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Selectează data</DialogTitle>
          <DialogDescription>
            {desc ?? "Alege o dată și confirmă selecția."}
          </DialogDescription>
        </DialogHeader>
        <PrimeReactCalendar
          inline={inline}
          showWeek={showWeek}
          id={`${id}-picker`}
          value={tempValue}
          onChange={(event) =>
            setTempValue(normalizeCalendarValue(event.value))
          }
          showTime={showTime}
          hourFormat="24"
          selectionMode={selectionMode}
          className="w-full"
          pt={{
            day: ({ context }: { context: CalendarDayContext }) => ({
              className:
                context.inRange && !context.selected
                  ? "!bg-secondary/10"
                  : undefined,
              style: {
                ...(context.today &&
                  !context.selected && {
                    color: "var(--primary-foreground)",
                    borderRadius: "0.375rem",
                    fontWeight: "bold",
                  }),
                ...(context.selected && {
                  backgroundColor: "var(--secondary)",
                  color: "var(--secondary-foreground)",
                  borderRadius: "0.375rem",
                }),
                ...(context.inRange &&
                  !context.selected && {
                    backgroundColor:
                      "color-mix(in oklch, var(--secondary) 10%, transparent)",
                  }),
              },
            }),
          }}
          ptOptions={{ mergeSections: true, mergeProps: true }}
        />
        <p className="flex flex-wrap gap-2 text-sm text-primary">
          <strong>Data selectată:</strong>
          {formatDateLabel(tempValue, selectionMode, showTime)}
          {showTime && selectionMode === "single" && isDate(tempValue) && (
            <span>
              <strong>Ora:</strong> {format(tempValue, "HH:mm:ss")}
            </span>
          )}
        </p>
        {showTime && selectionMode === "range" && Array.isArray(tempValue) && (
          <p className="flex flex-wrap gap-2 text-sm text-primary">
            <strong>Ora de început:</strong>
            {isDate(tempValue[0]) ? format(tempValue[0], "HH:mm:ss") : "…"}
            <strong>Ora de sfârșit:</strong>
            {isDate(tempValue[1]) ? format(tempValue[1], "HH:mm:ss") : "…"}
          </p>
        )}
        <DialogFooter className="flex-row justify-between">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTempValue(value)}
            >
              Anulează
            </Button>
          </DialogClose>
          <Button type="button" onClick={saveValue}>
            Salvează
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
