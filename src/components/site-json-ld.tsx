export function SiteJsonLd() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Planificator traseu Brașov",
      description: "Informații despre transportul public în Brașov.",
      ...(siteUrl ? { url: siteUrl } : {}),
      inLanguage: "ro",
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Planificator traseu Brașov",
      description: "Aplicație informativă independentă pentru transport public.",
      ...(siteUrl ? { url: siteUrl } : {}),
      sameAs: ["https://ratbv.ro/"],
      logo: `${siteUrl}/icons/icon-512.png`,
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }}
    />
  );
}
