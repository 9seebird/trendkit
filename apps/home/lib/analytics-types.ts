export type AnalyticsSnapshot = {
  generatedAt: string;
  since: string | null;
  days: number;
  totals: { views: number; sessions: number; complete: number; download: number; copy: number; print: number; external: number };
  daily: { day: string; views: number; complete: number; download: number }[];
  tools: { slug: string; views: number; complete: number; download: number; copy: number; print: number; external: number }[];
  screens: { screen: string; count: number }[];
  sources: { host: string; count: number }[];
  recent: { at: string; slug: string; action: string; screen: string; referrer: string }[];
};
