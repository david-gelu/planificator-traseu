import alertData from "../../data/alerts.json";

export interface ManualAlert {
  id: string;
  title: string;
  lines: string[];
  period: string;
  sourceUrl?: string;
  draft?: boolean;
}

export const alerts: ManualAlert[] = alertData;
