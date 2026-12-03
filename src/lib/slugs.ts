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

export function stopSlug(
  stop: { id: string; name: string },
  stops: readonly { id: string; name: string }[],
) {
  const base = slugify(stop.name);
  const matchingStops = stops.filter((candidate) => slugify(candidate.name) === base);
  if (matchingStops.length < 2) return base;

  const index = matchingStops.findIndex((candidate) => candidate.id === stop.id);
  if (index <= 0) return base;

  return `${base}--${slugify(stop.id)}-${index + 1}`;
}
