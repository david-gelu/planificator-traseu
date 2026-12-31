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
function createSearchContext(data, request) {
  const originStops = nearbyStops(data, request.origin);
  const destinationById = new Map(
    nearbyStops(data, request.destination).map((stop) => [stop.id, stop])
  );
  if (!originStops.length || !destinationById.size) {
    return {
      originStops,
      destinationById,
      tripsByStop: /* @__PURE__ */ new Map(),
      transfersByStop: /* @__PURE__ */ new Map(),
      routeById: new Map(data.routes.map((route) => [route.id, route])),
      shapes: data.shapes
    };
  }
  const transfersByStop = new Map(data.stops.map((stop) => [stop.id, []]));
  for (const transfer of data.pedestrianTransfers) {
    transfersByStop.get(transfer.fromStopId)?.push(transfer);
  }
  const tripsByStop = /* @__PURE__ */ new Map();
  for (const dayOffset of [-1, 0]) {
    const activeServices = activeServiceDates(
      data,
      dayOffset === 0 ? request.date : shiftDate(request.date, dayOffset)
    );
    for (const trip of data.trips) {
      if (!activeServices.has(trip.serviceId)) continue;
      const times = trip.stopTimes.map((time) => time + dayOffset * 86400);
      const firstStopTime = trip.stopTimes[0] ?? 0;
      const patternKey = JSON.stringify([
        trip.routeId,
        trip.shapeId,
        trip.headsign,
        trip.stopIds,
        trip.stopTimes.map((time) => time - firstStopTime)
      ]);
      for (let boardIndex = 0; boardIndex < trip.stopIds.length - 1; boardIndex += 1) {
        const stopId = trip.stopIds[boardIndex];
        let boardableTrips = tripsByStop.get(stopId);
        if (!boardableTrips) {
          boardableTrips = [];
          tripsByStop.set(stopId, boardableTrips);
        }
        boardableTrips.push({ trip, times, boardIndex, patternKey });
      }
    }
  }
  for (const boardableTrips of tripsByStop.values()) {
    boardableTrips.sort(
      (a, b) => a.times[a.boardIndex] - b.times[b.boardIndex]
    );
  }
  return {
    originStops,
    destinationById,
    tripsByStop,
    transfersByStop,
    routeById: new Map(data.routes.map((route) => [route.id, route])),
    shapes: data.shapes
  };
}
function searchAtTime(context, request, departureSeconds, latestFirstDepartureSeconds) {
  const {
    originStops,
    destinationById,
    tripsByStop,
    transfersByStop,
    routeById,
    shapes
  } = context;
  if (!originStops.length || !destinationById.size) return [];
  const journeys = [];
  let frontier = withWalkingAccess(request.origin, originStops).map(
    (label) => ({
      ...label,
      time: label.time + departureSeconds,
      legs: label.legs.map((leg) => ({
        ...leg,
        departureTime: departureSeconds,
        arrivalTime: departureSeconds + leg.arrivalTime
      }))
    })
  );
  const maxRides = Math.min(5, (request.maxTransfers ?? 4) + 1);
  for (let rideCount = 1; rideCount <= maxRides && frontier.length; rideCount += 1) {
    const nextLabels = /* @__PURE__ */ new Map();
    for (const label of frontier) {
      const consideredPatterns = /* @__PURE__ */ new Set();
      for (const { trip, times, boardIndex, patternKey } of tripsByStop.get(
        label.stopId
      ) ?? []) {
        if (times[boardIndex] < label.time) continue;
        if (label.rides === 0 && times[boardIndex] > latestFirstDepartureSeconds) {
          break;
        }
        if (consideredPatterns.has(patternKey)) continue;
        consideredPatterns.add(patternKey);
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
            geometry: shapes[trip.shapeId]
          };
          const legs = [...label.legs];
          if (times[boardIndex] > label.time) {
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
    frontier = Array.from(nextLabels.values()).flat();
  }
  return journeys;
}
function journeyKey(journey) {
  return journey.legs.filter((leg) => leg.type === "ride").map(
    (leg) => `${leg.route?.id}:${leg.fromStopId}:${leg.toStopId}:${leg.departureTime}`
  ).join("|");
}
var minuteOf = (seconds) => Math.floor(seconds / 60);
function paretoJourneys(journeys, limit) {
  const sorted = Array.from(journeys).sort(
    (a, b) => minuteOf(a.arrivalTime) - minuteOf(b.arrivalTime) || a.transfers - b.transfers || b.departureTime - a.departureTime
  );
  const pareto = [];
  let bestTransfers = Number.POSITIVE_INFINITY;
  for (let index = 0; index < sorted.length; ) {
    const arrivalMinute = minuteOf(sorted[index].arrivalTime);
    let groupEnd = index;
    let groupBestTransfers = Number.POSITIVE_INFINITY;
    while (groupEnd < sorted.length && minuteOf(sorted[groupEnd].arrivalTime) === arrivalMinute) {
      groupBestTransfers = Math.min(groupBestTransfers, sorted[groupEnd].transfers);
      groupEnd += 1;
    }
    if (groupBestTransfers < bestTransfers) {
      for (let candidateIndex = index; candidateIndex < groupEnd; candidateIndex += 1) {
        const candidate = sorted[candidateIndex];
        if (candidate.transfers === groupBestTransfers) pareto.push(candidate);
      }
    }
    bestTransfers = Math.min(bestTransfers, groupBestTransfers);
    index = groupEnd;
  }
  return pareto.slice(0, limit);
}
var ALTERNATIVE_TOLERANCE_MINUTES = 20;
function lineSignature(journey) {
  return journey.legs.filter((leg) => leg.type === "ride").map((leg) => leg.route?.id ?? "?").join(">");
}
function hasRedundantTransfer(journey) {
  const rides = journey.legs.filter((leg) => leg.type === "ride");
  return rides.some((leg, index) => index > 0 && leg.route?.id === rides[index - 1].route?.id);
}
function selectJourneys(journeys, limit) {
  const bestBySignature = /* @__PURE__ */ new Map();
  for (const journey of journeys) {
    if (hasRedundantTransfer(journey)) continue;
    const key = lineSignature(journey);
    const current = bestBySignature.get(key);
    const better = !current || minuteOf(journey.arrivalTime) < minuteOf(current.arrivalTime) || minuteOf(journey.arrivalTime) === minuteOf(current.arrivalTime) && (journey.transfers < current.transfers || journey.transfers === current.transfers && journey.departureTime > current.departureTime);
    if (better) bestBySignature.set(key, journey);
  }
  const candidates = Array.from(bestBySignature.values());
  if (candidates.length === 0) return [];
  const bestArrival = Math.min(...candidates.map((item) => minuteOf(item.arrivalTime)));
  const pareto = new Set(paretoJourneys(candidates, candidates.length));
  const beaten = (item) => candidates.some(
    (other) => other.transfers < item.transfers && minuteOf(other.arrivalTime) <= minuteOf(item.arrivalTime)
  );
  return candidates.filter(
    (item) => pareto.has(item) || minuteOf(item.arrivalTime) <= bestArrival + ALTERNATIVE_TOLERANCE_MINUTES && !beaten(item)
  ).sort(
    (a, b) => minuteOf(a.arrivalTime) - minuteOf(b.arrivalTime) || a.transfers - b.transfers || b.departureTime - a.departureTime
  ).slice(0, limit);
}
function planJourneys(data, request) {
  const mode = request.mode ?? "depart-at";
  const window = (request.windowMinutes ?? 60) * 60;
  const interval = Math.max(1, request.intervalMinutes ?? 5) * 60;
  const start = mode === "arrive-by" ? request.timeSeconds - window : request.timeSeconds;
  const end = mode === "arrive-by" ? request.timeSeconds + window : start + window;
  const journeys = /* @__PURE__ */ new Map();
  const context = createSearchContext(data, request);
  const latestFirstDepartureSeconds = mode === "depart-at" && window > 0 ? request.timeSeconds + window : Number.POSITIVE_INFINITY;
  for (let departure = start; departure <= end; departure += interval) {
    for (const journey of searchAtTime(
      context,
      request,
      departure,
      latestFirstDepartureSeconds
    )) {
      journeys.set(journeyKey(journey), journey);
    }
  }
  const limit = request.maxResults ?? 8;
  const results = mode === "arrive-by" ? paretoJourneys(journeys.values(), limit) : selectJourneys(journeys.values(), limit);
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
var routingData = null;
self.onmessage = (event) => {
  if (event.data.type === "initialize") {
    routingData = event.data.data;
    return;
  }
  if (!routingData) {
    self.postMessage({
      id: event.data.id,
      error: "Datele de transport nu au fost ini\u021Bializate."
    });
    return;
  }
  try {
    const journeys = planJourneys(routingData, event.data.request);
    self.postMessage({ id: event.data.id, journeys });
  } catch (error) {
    self.postMessage({
      id: event.data.id,
      error: error instanceof Error ? error.message : "Rutarea a e\u0219uat."
    });
  }
};
