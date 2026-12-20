import { JourneyPlanner } from "@/components/journey-planner";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Traseu BV – Orar și planificator autobuze Brașov.",
  description: "Găsește variante de călătorie cu transportul public în Brașov.",
  path: "/planificator",
});

export default function PlannerPage() {
  return <JourneyPlanner />;
}
