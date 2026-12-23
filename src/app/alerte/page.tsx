import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { alerts } from "@/lib/alerts";
import { changeTypeLabels, dataChanges } from "@/lib/changes";

const dateFormatter = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});

function safeHttpUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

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
              {safeHttpUrl(alert.sourceUrl) && (
                <a
                  className="mt-2 inline-block underline"
                  href={safeHttpUrl(alert.sourceUrl) ?? undefined}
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

      <section className="mt-10" aria-labelledby="data-changes-heading">
        <h2 id="data-changes-heading" className="mb-2 text-2xl font-bold">
          Actualizări ale datelor
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Detectate automat când se schimbă o linie, un traseu, programul,
          algoritmul de planificare (raptor.js) sau indexul de date
          (manifest.json). Nu sunt anunțuri oficiale RATBV; verifică pe{" "}
          <a className="underline" href="https://ratbv.ro/" rel="noreferrer">
            ratbv.ro
          </a>
          .
        </p>
        {dataChanges.length ? (
          <ul className="grid gap-3">
            {dataChanges.map((change) => (
              <li
                key={change.id}
                className="rounded-lg border border-sky-300 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/40"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                    {changeTypeLabels[change.type]}
                  </span>
                  {change.isRecent && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                      Nou
                    </span>
                  )}
                  <time
                    className="text-xs text-muted-foreground"
                    dateTime={change.detectedAt}
                  >
                    {dateFormatter.format(new Date(change.detectedAt))}
                  </time>
                </div>
                <h3 className="mt-2 font-semibold">{change.title}</h3>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {change.details.map((detail, index) => (
                    <li key={`${index}-${detail}`}>{detail}</li>
                  ))}
                </ul>
                {change.lines.length > 0 && (
                  <p className="mt-2 text-sm">
                    Linii afectate: {change.lines.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border p-5 text-muted-foreground">
            Nu au fost detectate modificări ale datelor de la ultima verificare.
          </p>
        )}
      </section>
    </div>
  );
}
