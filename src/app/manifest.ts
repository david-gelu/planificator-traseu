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
    theme_color: "#075985",
    lang: "ro",
    icons: [
      {
        src: "/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
