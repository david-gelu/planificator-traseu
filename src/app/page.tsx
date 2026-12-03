import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Acasă",
  description:
    "Caută trasee RATBV în Brașov și planifică călătoria de la stație la stație.",
};

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
      <section className="mb-8">
        <p className="mb-2 text-sm font-semibold text-sky-700">
          Transport public
        </p>
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          Planifică-ți călătoria prin Brașov
        </h1>
      </section>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Căutare rapidă</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <Input aria-label="Punct de plecare" placeholder="De la..." />
            <Input aria-label="Destinație" placeholder="Până la..." />
            <Button asChild>
              <Link href="/planificator">Caută traseu</Link>
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Linii</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="text-sky-700 underline underline-offset-4" href="/linii">
              Vezi liniile RATBV
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Stații</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="text-sky-700 underline underline-offset-4" href="/statii">
              Caută o stație
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Alerte</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="text-sky-700 underline underline-offset-4" href="/alerte">
              Consultă modificările
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
