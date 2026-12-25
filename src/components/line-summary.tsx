import Link from "next/link";
import {
  BANDS,
  DAY_TYPE_LABELS,
  formatClock,
  formatDateRo,
  type DayType,
  type LineStats,
} from "@/lib/line-stats";

function clock(seconds: number) {
  const text = formatClock(seconds);
  return seconds >= 24 * 3600 ? `${text}*` : text;
}

export function LineSummary({
  shortName,
  sentences,
  stats,
  connections,
}: {
  shortName: string;
  sentences: string[];
  stats: LineStats;
  connections: Array<{ shortName: string; href: string; sharedStops: number }>;
}) {
  const usesNextDay = stats.directions.some((direction) =>
    Object.values(direction.days).some((day) => day && day.last >= 24 * 3600),
  );
  const dayTypes = Object.keys(DAY_TYPE_LABELS) as DayType[];

  return (
    <section className="mb-10" aria-labelledby="line-summary-heading">
      <h2 id="line-summary-heading" className="mb-3 text-2xl font-bold">
        Despre linia {shortName}
      </h2>
      <div className="space-y-2">
        {sentences.map((sentence) => (
          <p key={sentence}>{sentence}</p>
        ))}
      </div>

      <h3 className="mt-6 mb-2 text-lg font-semibold">Program pe sensuri</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 pr-3 font-semibold">Sens / zi</th>
              <th className="py-2 pr-3 font-semibold">Prima</th>
              <th className="py-2 pr-3 font-semibold">Ultima</th>
              <th className="py-2 pr-3 font-semibold">Curse</th>
              {BANDS.slice(0, 3).map((band) => (
                <th key={band.id} className="py-2 pr-3 font-semibold">
                  {band.label.split(" (")[0]} <span className="font-normal text-muted-foreground">(min)</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stats.directions.flatMap((direction) =>
              dayTypes.map((type) => {
                const day = direction.days[type];
                return (
                  <tr key={`${direction.directionId}-${type}`} className="border-b">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <span className="font-medium">
                        {direction.from} → {direction.to}
                      </span>
                      <br />
                      <span className="text-muted-foreground">{DAY_TYPE_LABELS[type]}</span>
                    </th>
                    {day ? (
                      <>
                        <td className="py-2 pr-3">{clock(day.first)}</td>
                        <td className="py-2 pr-3">{clock(day.last)}</td>
                        <td className="py-2 pr-3">{day.count}</td>
                        {BANDS.slice(0, 3).map((band) => (
                          <td key={band.id} className="py-2 pr-3">
                            {day.bands[band.id].headwayMinutes ?? "–"}
                          </td>
                        ))}
                      </>
                    ) : (
                      <td colSpan={6} className="py-2 pr-3 text-muted-foreground">
                        Nu circulă
                      </td>
                    )}
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Calculat din feedul GTFS pentru zile reprezentative
        {stats.dates.weekday ? ` (zi lucrătoare ${formatDateRo(stats.dates.weekday)}` : ""}
        {stats.dates.saturday ? `, sâmbătă ${formatDateRo(stats.dates.saturday)}` : ""}
        {stats.dates.sunday ? `, duminică ${formatDateRo(stats.dates.sunday)})` : stats.dates.weekday ? ")" : ""}.
        {usesNextDay ? " * Cursă după miezul nopții." : ""} Date neoficiale; verifică orarul
        pe ratbv.ro.
      </p>

      {connections.length > 0 && (
        <>
          <h3 className="mt-6 mb-2 text-lg font-semibold">Se leagă cu liniile</h3>
          <ul className="flex flex-wrap gap-2">
            {connections.map((connection) => (
              <li key={connection.shortName}>
                <Link
                  className="inline-block rounded-md border px-3 py-1 text-sm hover:bg-accent"
                  href={connection.href}
                >
                  {connection.shortName}
                  <span className="text-muted-foreground">
                    {" "}
                    · {connection.sharedStops} stații comune
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
