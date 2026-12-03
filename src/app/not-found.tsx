import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="text-sm font-semibold text-sky-700">404</p>
      <h1 className="mt-2 text-3xl font-bold">Pagina nu a fost găsită</h1>
      <p className="mt-3 text-muted-foreground">
        Adresa poate fi greșită sau pagina nu mai există.
      </p>
      <Link className="mt-6 inline-block text-sky-700 underline" href="/">
        Înapoi la pagina principală
      </Link>
    </main>
  );
}
