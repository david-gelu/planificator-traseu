import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide-view";
import { getGuides } from "@/lib/guides";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return getGuides().map((guide) => ({ slug: guide.slug }));
}

export function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return params.then(({ slug }) => {
    const guide = getGuides().find((item) => item.slug === slug);
    if (!guide) return {};
    return pageMetadata({
      title: `${guide.title} | Traseu BV`,
      description: guide.description,
      path: `/ghiduri/${slug}`,
    });
  });
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuides().find((item) => item.slug === slug);
  if (!guide) notFound();
  return (
    <>
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Ghiduri", path: "/ghiduri" },
          { name: guide.title, path: `/ghiduri/${guide.slug}` },
        ])}
      />
      <GuideView guide={guide} />
    </>
  );
}
