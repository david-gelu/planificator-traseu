import { planJourneys } from "./index";
import type { JourneyRequest, RoutingData } from "./types";

interface SearchMessage {
  id: number;
  data: RoutingData;
  request: JourneyRequest;
}

self.onmessage = (event: MessageEvent<SearchMessage>) => {
  try {
    const journeys = planJourneys(event.data.data, event.data.request);
    self.postMessage({ id: event.data.id, journeys });
  } catch (error) {
    self.postMessage({
      id: event.data.id,
      error: error instanceof Error ? error.message : "Rutarea a eșuat.",
    });
  }
};
