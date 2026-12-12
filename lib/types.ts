export type Status =
  | "new"
  | "accepted"
  | "in_progress"
  | "fixed"
  | "confirmed"
  | "reopened";

export const STATUSES: Status[] = [
  "new",
  "accepted",
  "in_progress",
  "fixed",
  "confirmed",
  "reopened",
];

export const OPEN_STATUSES: Status[] = ["new", "accepted", "in_progress", "reopened"];

export type Signal = {
  id: string;
  municipality_id: string;
  category_id: string;
  description: string | null;
  photo_url: string | null;
  after_photo_url: string | null;
  lat: number;
  lng: number;
  neighborhood: string | null;
  severity: number;
  near_sensitive: boolean;
  source: "citizen" | "camera";
  status: Status;
  staff_reply: string | null;
  confirmations_count: number;
  created_at: string;
  updated_at: string;
  fixed_at: string | null;
};

export type RankedSignal = Signal & {
  category_name: string;
  department_id: string;
  department_name: string;
  deadline: string;
  overdue: boolean;
  priority: number;
};

export type HistoryRow = {
  id: string;
  signal_id: string;
  from_status: Status | null;
  to_status: Status;
  note: string | null;
  photo_url: string | null;
  created_at: string;
};

/** Public columns only — never select reporter_token for the client. */
export const SIGNAL_COLUMNS =
  "id,municipality_id,category_id,description,photo_url,after_photo_url,lat,lng,neighborhood,severity,near_sensitive,source,status,staff_reply,confirmations_count,created_at,updated_at,fixed_at";

export const RANKED_COLUMNS =
  SIGNAL_COLUMNS + ",category_name,department_id,department_name,deadline,overdue,priority";

export type Outage = {
  id: string;
  municipality_id: string;
  type: "power" | "water";
  neighborhoods: string[];
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  planned: boolean;
  source: string | null;
  created_at: string;
};

export type OutageAlert = {
  type: "power" | "water";
  neighborhood: string;
  reports: number;
  last_at: string;
};

/** Official weather warning (НИМХ via MeteoAlarm) for the city area. */
export type WeatherWarning = { id: string; level: "yellow" | "orange" | "red"; event: string; text: string; until: string };

export type Address = {
  id: string;
  label: string;
  street: string | null;
  neighborhood: string;
};
