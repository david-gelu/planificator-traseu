import type { Metadata } from "next";
import { JourneyPlanner } from "@/components/journey-planner";

export const metadata: Metadata = {
  title: "Planificator călătorii RATBV",
  description: "Găsește variante de călătorie cu transportul public în Brașov.",
};

export default function PlannerPage() {
  return <JourneyPlanner />;
}
