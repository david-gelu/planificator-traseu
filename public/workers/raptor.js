// src/lib/raptor/index.ts
var WALK_RADIUS_METERS = 800;
var WALK_SPEED_METERS_PER_SECOND = 1.2;
var EARTH_RADIUS_METERS = 6371e3;
function haversineMeters(lat1, lon1, lat2, lon2) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function dateToGtfs(date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}
function shiftDate(date, days) {
  const parsed = /* @__PURE__ */ new Date(
    `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T12:00:00`
  );
  parsed.setDate(parsed.getDate() + days);
  return dateToGtfs(parsed);
}
function activeServiceDates(data, date) {
  const active = /* @__PURE__ */ new Set();
  for (const [serviceId, dates] of Object.entries(data.serviceDates)) {
    if (dates.includes(date)) active.add(serviceId);
  }
  return active;
}
function nearbyStops(data, point) {
  return data.stops.map((stop) => {
    const distanceMeters = haversineMeters(
      point.lat,
      point.lon,
      stop.lat,
      stop.lon
    );
    return {
      ...stop,
      distanceMeters,
      walkSeconds: Math.ceil(distanceMeters / WALK_SPEED_METERS_PER_SECOND)
    };
  }).filter((stop) => stop.distanceMeters <= WALK_RADIUS_METERS).sort((a, b) => a.distanceMeters - b.distanceMeters);
}
function dominates(a, b) {
  return a.time <= b.time && a.rides <= b.rides;
}
function addParetoLabel(labels, candidate) {
  const existing = labels.get(candidate.stopId) ?? [];
  if (existing.some((label) => dominates(label, candidate))) return false;
  labels.set(
    candidate.stopId,
    existing.filter((label) => !dominates(candidate, label)).concat(candidate)
  );
  return true;
}
function withWalkingAccess(point, stops) {
  return stops.map((stop) => ({
    stopId: stop.id,
    time: stop.walkSeconds,
    rides: 0,
    legs: stop.walkSeconds > 0 ? [
      {
        type: "walk",
        fromStopId: "__origin__",
        toStopId: stop.id,
        departureTime: 0,
        arrivalTime: stop.walkSeconds
      }
    ] : [],
    boardStopId: stop.id,
    accessMeters: stop.distanceMeters
  }));
}
function buildActiveTrips(data, date, dayOffset) {
  const activeServices = activeServiceDates(
    data,
    dayOffset === 0 ? date : shiftDate(date, dayOffset)
  );
  return data.trips.filter((trip) => activeServices.has(trip.serviceId)).map((trip) => ({
    trip,
    times: trip.stopTimes.map((time) => time + dayOffset * 86400)
  }));
}
function searchAtTime(data, request, departureSeconds) {
  const originStops = nearbyStops(data, request.origin);
  const destinationStops = nearbyStops(data, request.destination);
  if (!originStops.length || !destinationStops.length) return [];
  const destinationById = new Map(
    destinationStops.map((stop) => [stop.id, stop])
  );
  const transfersByStop = new Map(
    data.stops.map((stop) => [stop.id, []])
  );
  for (const transfer of data.pedestrianTransfers) {
    transfersByStop.get(transfer.fromStopId)?.push(transfer);
  }
  const activeTrips = [
    ...buildActiveTrips(data, request.date, -1),
    ...buildActiveTrips(data, request.date, 0)
  ];
  const journeys = [];
  let frontier = withWalkingAccess(request.origin, originStops).map((label) => ({
    ...label,
    time: label.time + departureSeconds,
    legs: label.legs.map((leg) => ({
      ...leg,
      departureTime: departureSeconds,
      arrivalTime: departureSeconds + leg.arrivalTime
    }))
  }));
  const maxRides = Math.min(5, (request.maxTransfers ?? 4) + 1);
  const routeById = new Map(data.routes.map((route) => [route.id, route]));
  for (let rideCount = 1; rideCount <= maxRides && frontier.length; rideCount += 1) {
    const nextLabels = /* @__PURE__ */ new Map();
    for (const label of frontier) {
      for (const { trip, times } of activeTrips) {
        for (let boardIndex = 0; boardIndex < trip.stopIds.length - 1; boardIndex += 1) {
          if (trip.stopIds[boardIndex] !== label.stopId) continue;
          if (times[boardIndex] < label.time) continue;
          for (let alightIndex = boardIndex + 1; alightIndex < trip.stopIds.length; alightIndex += 1) {
            const arrivalTime = times[alightIndex];
            const rideLeg = {
              type: "ride",
              fromStopId: trip.stopIds[boardIndex],
              toStopId: trip.stopIds[alightIndex],
              departureTime: times[boardIndex],
              arrivalTime,
              route: routeById.get(trip.routeId),
              headsign: trip.headsign,
              stopCount: alightIndex - boardIndex,
              geometry: data.shapes[trip.shapeId]
            };
            const legs = [...label.legs];
            if (label.rides > 0 && times[boardIndex] > label.time) {
              legs.push({
                type: "wait",
                fromStopId: label.stopId,
                toStopId: label.stopId,
                departureTime: label.time,
                arrivalTime: times[boardIndex]
              });
            }
            legs.push(rideLeg);
            const reached = {
              stopId: trip.stopIds[alightIndex],
              time: arrivalTime,
              rides: label.rides + 1,
              legs,
              boardStopId: trip.stopIds[boardIndex],
              accessMeters: label.accessMeters
            };
            const destination = destinationById.get(reached.stopId);
            if (destination) {
              const egressSeconds = destination.walkSeconds;
              const fullLegs = [...legs];
              if (egressSeconds > 0) {
                fullLegs.push({
                  type: "walk",
                  fromStopId: reached.stopId,
                  toStopId: "__destination__",
                  departureTime: arrivalTime,
                  arrivalTime: arrivalTime + egressSeconds
                });
              }
              journeys.push({
                departureTime: departureSeconds,
                arrivalTime: arrivalTime + egressSeconds,
                transfers: reached.rides - 1,
                legs: fullLegs,
                accessMeters: originStops.find((stop) => stop.id === label.boardStopId)?.distanceMeters ?? label.accessMeters,
                egressMeters: destination.distanceMeters
              });
            }
            addParetoLabel(nextLabels, reached);
            for (const transfer of transfersByStop.get(reached.stopId) ?? []) {
              const walkArrival = reached.time + transfer.seconds;
              const walked = {
                ...reached,
                stopId: transfer.toStopId,
                time: walkArrival,
                legs: [
                  ...reached.legs,
                  {
                    type: "walk",
                    fromStopId: transfer.fromStopId,
                    toStopId: transfer.toStopId,
                    departureTime: reached.time,
                    arrivalTime: walkArrival
                  }
                ]
              };
              addParetoLabel(nextLabels, walked);
            }
          }
        }
      }
    }
    frontier = Array.from(nextLabels.values()).flat();
  }
  return journeys;
}
function journeyKey(journey) {
  return journey.legs.filter((leg) => leg.type === "ride").map((leg) => `${leg.route?.id}:${leg.fromStopId}:${leg.toStopId}:${leg.departureTime}`).join("|");
}
function paretoJourneys(journeys, limit) {
  const unique = Array.from(
    new Map(journeys.map((journey) => [journeyKey(journey), journey])).values()
  ).sort(
    (a, b) => a.arrivalTime - b.arrivalTime || a.transfers - b.transfers || a.departureTime - b.departureTime
  );
  const pareto = unique.filter(
    (candidate) => !unique.some(
      (other) => other !== candidate && other.arrivalTime <= candidate.arrivalTime && other.transfers <= candidate.transfers && (other.arrivalTime < candidate.arrivalTime || other.transfers < candidate.transfers)
    )
  );
  return pareto.slice(0, limit);
}
function planJourneys(data, request) {
  const mode = request.mode ?? "depart-at";
  const window = (request.windowMinutes ?? 60) * 60;
  const interval = Math.max(1, request.intervalMinutes ?? 5) * 60;
  const start = mode === "arrive-by" ? request.timeSeconds - window : request.timeSeconds;
  const end = mode === "arrive-by" ? request.timeSeconds + window : start + window;
  const journeys = [];
  for (let departure = start; departure <= end; departure += interval) {
    journeys.push(...searchAtTime(data, request, departure));
  }
  const results = paretoJourneys(journeys, request.maxResults ?? 8);
  if (mode === "arrive-by") {
    return results.sort(
      (a, b) => Math.abs(a.arrivalTime - request.timeSeconds) - Math.abs(b.arrivalTime - request.timeSeconds) || a.arrivalTime - b.arrivalTime
    ).map((journey) => ({
      ...journey,
      earlyOrLateMinutes: Math.round(
        (journey.arrivalTime - request.timeSeconds) / 60
      )
    }));
  }
  return results;
}

// src/lib/raptor/worker.ts
self.onmessage = (event) => {
  try {
    const journeys = planJourneys(event.data.data, event.data.request);
    self.postMessage({ id: event.data.id, journeys });
  } catch (error) {
    self.postMessage({
      id: event.data.id,
      error: error instanceof Error ? error.message : "Rutarea a e\u0219uat."
    });
  }
};
