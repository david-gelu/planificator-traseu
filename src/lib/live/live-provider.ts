export interface LiveUpdate {
  tripId: string;
  delaySeconds: number | null;
  canceled: boolean;
}

export interface LiveProvider {
  readonly mode: "schedule-only" | "live";
  getUpdates(): Promise<readonly LiveUpdate[]>;
}
