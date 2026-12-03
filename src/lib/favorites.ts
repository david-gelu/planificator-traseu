export interface Favorites {
  routes: string[];
  stops: string[];
}

const STORAGE_KEY = "route-favorites";

export function readFavorites(): Favorites {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { routes: [], stops: [] };
    const value = JSON.parse(raw) as Partial<Favorites>;
    return {
      routes: Array.isArray(value.routes) ? value.routes : [],
      stops: Array.isArray(value.stops) ? value.stops : [],
    };
  } catch {
    return { routes: [], stops: [] };
  }
}

export function toggleFavorite(kind: keyof Favorites, id: string) {
  const favorites = readFavorites();
  const current = new Set(favorites[kind]);
  if (current.has(id)) current.delete(id);
  else current.add(id);
  const next = { ...favorites, [kind]: Array.from(current) };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  return true;
}
