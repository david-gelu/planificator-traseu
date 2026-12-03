export interface TimetableTrip {
  directionId: number;
  serviceId: string;
  departureTime: number;
}

export interface TimetableData {
  trips: TimetableTrip[];
  serviceDates: Record<string, string[]>;
}

export function getDeparturesForDate(
  timetable: TimetableData,
  directionId: number,
  date: string,
): number[] {
  const serviceDate = date.replace(/-/g, "");
  if (!/^\d{8}$/.test(serviceDate)) return [];

  return timetable.trips
    .filter(
      (trip) =>
        trip.directionId === directionId &&
        timetable.serviceDates[trip.serviceId]?.includes(serviceDate),
    )
    .map((trip) => trip.departureTime);
}
