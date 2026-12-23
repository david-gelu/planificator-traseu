export function routeSlug(route: { shortName: string }) {
  return route.shortName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const slugCache = new WeakMap<readonly object[], Map<string, string>>();

/** Sluguri pentru toate stațiile, calculate o singură dată per listă (O(n)). */
export function stopSlugMap(stops: readonly { id: string; name: string }[]) {
  let map = slugCache.get(stops);
  if (map) return map;
  map = new Map();
  const seen = new Map<string, number>();
  for (const stop of stops) {
    const base = slugify(stop.name);
    const index = seen.get(base) ?? 0;
    seen.set(base, index + 1);
    map.set(stop.id, index === 0 ? base : `${base}--${slugify(stop.id)}-${index + 1}`);
  }
  slugCache.set(stops, map);
  return map;
}

export function stopSlug(
  stop: { id: string; name: string },
  stops: readonly { id: string; name: string }[],
) {
  return stopSlugMap(stops).get(stop.id) ?? slugify(stop.name);
}
