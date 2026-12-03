"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readFavorites, toggleFavorite, type Favorites } from "@/lib/favorites";

export function FavoriteToggle({
  kind,
  id,
}: {
  kind: keyof Favorites;
  id: string;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActive(readFavorites()[kind].includes(id));
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id, kind]);

  function onToggle() {
    const saved = toggleFavorite(kind, id);
    if (!saved) {
      setError("Nu s-a putut salva preferința în acest browser.");
      return;
    }
    setError("");
    setActive((current) => !current);
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        aria-pressed={active}
        onClick={onToggle}
        disabled={!ready}
        className="gap-2"
      >
        <Heart aria-hidden="true" className={active ? "fill-current" : ""} />
        {active ? "Elimină din favorite" : "Adaugă la favorite"}
      </Button>
      {error && <span role="alert" className="text-sm text-destructive">{error}</span>}
    </div>
  );
}
