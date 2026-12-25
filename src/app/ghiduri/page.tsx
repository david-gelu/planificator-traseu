import type { Metadata } from "next";
import Link from "next/link";
import { getGuides } from "@/lib/guides";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Ghiduri pentru pasageri: autobuze Brașov",
  description:
    "Ghiduri practice despre transportul public din Brașov: Poiana Brașov, Gară–centru, spitale, noduri de transfer, program de sărbători și folosirea planificatorului.",
  path: "/ghiduri",
});

export default function GuidesPage() {
  const guides = getGuides();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold">Ghiduri pentru pasageri</h1>
      <p className="mb-6 text-muted-foreground">
        Răspunsuri la întrebările frecvente despre transportul public din
        Brașov, calculate din orarele feedului folosit de aplicație (date
        neoficiale).
      </p>
      <ul className="grid gap-3">
        {guides.map((guide) => (
          <li key={guide.slug} className="rounded-lg border p-4">
            <h2 className="text-lg font-semibold">
              <Link className="underline" href={`/ghiduri/${guide.slug}`}>
                {guide.title}
              </Link>
            </h2>
            <p className="text-sm text-muted-foreground">{guide.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
