"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    street?: string;
    city?: string;
    locality?: string;
    county?: string;
    state?: string;
  };
}

function isInBrasovCounty(feature: PhotonFeature) {
  return [feature.properties.county, feature.properties.state].some((value) => {
    if (!value) return false;
    const normalized = value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("ro")
      .replace(/^(judetul|county)\s+/, "")
      .replace(/\s+county$/, "")
      .trim();
    return normalized === "brasov";
  });
}

function locationLabel(feature: PhotonFeature) {
  return Array.from(
    new Set(
      [
        feature.properties.name,
        feature.properties.street,
        feature.properties.city ?? feature.properties.locality,
        feature.properties.county,
      ].filter((value): value is string => Boolean(value?.trim())),
    ),
  ).join(", ");
}

export function AddressGeocoder({
  label,
  onChoose,
  disabled = false,
}: {
  label: string;
  onChoose: (coordinates: { lat: number; lon: number }) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PhotonFeature[]>([]);
  const [error, setError] = useState("");
  const [selectedLocation, setSelectedLocation] =
    useState<PhotonFeature | null>(null);

  useEffect(() => {
    if (selectedLocation) return;
    const search = query.trim();
    if (search.length < 3) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const baseUrl =
        process.env.NEXT_PUBLIC_GEOCODER_URL ?? "https://photon.komoot.io/api/";
      const url = new URL(baseUrl);
      url.searchParams.set("q", search);
      url.searchParams.set("limit", "20");
      url.searchParams.set("lat", "45.6579");
      url.searchParams.set("lon", "25.6012");
      url.searchParams.set("bbox", "24.6,45.3,26.3,46.2");
      setError("");

      fetch(url, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Geocodarea a răspuns cu HTTP ${response.status}.`);
          }
          return response.json() as Promise<{ features: PhotonFeature[] }>;
        })
        .then((result) => {
          setResults(
            (result.features ?? []).filter(isInBrasovCounty).slice(0, 5),
          );
          setError("");
        })
        .catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === "AbortError")
            return;
          setError(
            cause instanceof Error ? cause.message : "Geocodarea a eșuat.",
          );
        });
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedLocation]);

  return (
    <div className="grid gap-2">
      <Label htmlFor={`address-${label}`} className="text-sm font-medium">
        Caută adresă pentru {label.toLowerCase()}
      </Label>
      <Input
        id={`address-${label}`}
        value={query}
        disabled={disabled}
        onChange={(event) => {
          setSelectedLocation(null);
          setQuery(event.target.value);
          setResults([]);
          setError("");
        }}
        placeholder="Introdu cel puțin 3 caractere"
      />
      {query.trim().length >= 3 && results.length > 0 && (
        <ul
          className="rounded-md border"
          aria-label={`Adrese pentru ${label.toLowerCase()}`}
        >
          {results.map((feature, index) => (
            <li key={`${feature.geometry.coordinates.join(",")}-${index}`}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-start rounded-none px-3 py-2 text-left text-sm font-normal whitespace-normal"
                onClick={() => {
                  const [lon, lat] = feature.geometry.coordinates;
                  onChoose({ lat, lon });
                  setQuery(locationLabel(feature));
                  setSelectedLocation(feature);
                  setResults([]);
                  setError("");
                }}
              >
                {locationLabel(feature)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
