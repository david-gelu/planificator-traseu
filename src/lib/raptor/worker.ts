import { planJourneys } from "./index";
import type { JourneyRequest, RoutingData } from "./types";

type WorkerMessage =
  | {
      type: "initialize";
      data: RoutingData;
    }
  | {
      type: "search";
      id: number;
      request: JourneyRequest;
    };

let routingData: RoutingData | null = null;

interface SearchMessage {
  id: number;
  journeys?: ReturnType<typeof planJourneys>;
  error?: string;
}

self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  if (event.data.type === "initialize") {
    routingData = event.data.data;
    return;
  }

  if (!routingData) {
    self.postMessage({
      id: event.data.id,
      error: "Datele de transport nu au fost inițializate.",
    } satisfies SearchMessage);
    return;
  }

  try {
    const journeys = planJourneys(routingData, event.data.request);
    self.postMessage({ id: event.data.id, journeys } satisfies SearchMessage);
  } catch (error) {
    self.postMessage({
      id: event.data.id,
      error: error instanceof Error ? error.message : "Rutarea a eșuat.",
    } satisfies SearchMessage);
  }
};
