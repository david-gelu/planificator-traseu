import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Planificator traseu Brașov",
    short_name: "Traseu Brașov",
    description: "Transport public în Brașov și Zona Metropolitană.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0c4a6e",
    lang: "ro",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
