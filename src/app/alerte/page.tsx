import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { alerts } from "@/lib/alerts";

export const metadata: Metadata = pageMetadata({
  title: "Alerte RATBV",
  description: "Modificări anunțate ale traseelor și orarelor RATBV.",
  path: "/alerte",
});

export default function AlertsPage() {
  const activeAlerts = alerts.filter((alert) => !alert.draft);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Alerte de transport</h1>
      {activeAlerts.length ? (
        <ul className="grid gap-4">
          {activeAlerts.map((alert) => (
            <li key={alert.id} className="rounded-lg border p-4">
              <h2 className="text-xl font-semibold">{alert.title}</h2>
              <p className="mt-2 text-sm">
                Linii: {alert.lines.join(", ") || "Toate liniile"}
              </p>
              <p className="text-sm">Perioadă: {alert.period}</p>
              {alert.sourceUrl && (
                <a
                  className="mt-2 inline-block underline"
                  href={alert.sourceUrl}
                  rel="noreferrer"
                >
                  Sursa anunțului
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border p-5 text-muted-foreground">
          Nu sunt alerte active publicate în acest moment.
        </p>
      )}
    </div>
  );
}
