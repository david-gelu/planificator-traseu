/**
 * Pagini pe care NU se afișează reclame: instrumente (hartă, planificator,
 * favorite), pagini cu puțin conținut propriu (pagini de stație generate din
 * date) și paginile juridice. Reclamele stau doar pe pagini cu conținut.
 *
 * Dacă folosești „Auto ads” AdSense, exclude aceleași căi și în contul AdSense
 * (Site-uri → Setări → Excludere pagini), altfel scriptul Google le poate pune singur.
 */
export const AD_FREE_PREFIXES = [
  "/harta",
  "/planificator",
  "/favorite",
  "/statii",
  "/cookies",
  "/confidentialitate",
  "/licente",
] as const;

export function adsAllowedOnPath(pathname: string | null | undefined) {
  if (!pathname) return true;
  return !AD_FREE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
