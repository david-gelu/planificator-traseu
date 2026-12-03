import type { LiveProvider } from "./live-provider";

export const scheduleOnlyProvider: LiveProvider = {
  mode: "schedule-only",
  async getUpdates() {
    return [];
  },
};
