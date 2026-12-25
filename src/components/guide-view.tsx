import Link from "next/link";
import type { Guide } from "@/lib/guides";

export function GuideView({ guide }: { guide: Guide }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav aria-label="Navigare" className="mb-4 text-sm text-muted-foreground">
        <Link className="underline" href="/ghiduri">
          Ghiduri
        </Link>
      </nav>
      <h1 className="mb-3 text-3xl font-bold">{guide.title}</h1>
      <p className="mb-8 text-lg text-muted-foreground">{guide.intro}</p>

      {guide.sections.map((section) => (
        <section key={section.heading} className="mb-8">
          <h2 className="mb-3 text-2xl font-semibold">{section.heading}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
          {section.list && (
            <ul className="mb-3 list-disc space-y-1 pl-6">
              {section.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.table && (
            <div className="mb-3 overflow-x-auto">
              <table className="w-full min-w-[28rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b text-left">
                    {section.table.headers.map((header) => (
                      <th key={header} className="py-2 pr-4 font-semibold">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row) => (
                    <tr key={row.join("|")} className="border-b">
                      {row.map((cell, index) => (
                        <td key={`${index}-${cell}`} className="py-2 pr-4">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {section.links && section.links.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {section.links.map((link) => (
                <li key={link.href}>
                  <Link
                    className="inline-block rounded-md border px-3 py-1 text-sm hover:bg-accent"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}
