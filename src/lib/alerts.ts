import alertData from "../../data/alerts.json";

export interface ManualAlert {
  id: string;
  title: string;
  lines: string[];
  period: string;
  /** Context scris de tine: ce se schimbă, cui îi afectează călătoria, ce alternative există. */
  body?: string;
  sourceUrl?: string;
  draft?: boolean;
}

export const alerts: ManualAlert[] = alertData;
