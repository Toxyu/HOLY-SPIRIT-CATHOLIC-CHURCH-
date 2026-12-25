export type TemporalStatus = "draft" | "scheduled" | "upcoming" | "current" | "past" | "expired" | "archived";

type TemporalRecord = {
  published?: boolean;
  published_at?: string | null;
  created_at?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  expires_at?: string | null;
  archived_at?: string | null;
  content_type?: "event" | "notice" | "resource";
};

export function getTemporalStatus(item: TemporalRecord, now = Date.now()): TemporalStatus {
  if (item.archived_at) return "archived";
  if (item.published === false) return "draft";
  const publishedAt = item.published_at ? Date.parse(item.published_at) : item.created_at ? Date.parse(item.created_at) : 0;
  if (publishedAt > now) return "scheduled";

  if (item.content_type === "event" || item.starts_at) {
    const start = item.starts_at ? Date.parse(item.starts_at) : publishedAt;
    const end = item.ends_at ? Date.parse(item.ends_at) : start + 2 * 60 * 60 * 1000;
    if (end <= now) return "past";
    if (start > now) return "upcoming";
    return "current";
  }

  if (item.expires_at && Date.parse(item.expires_at) <= now) return "expired";
  return "current";
}

export function temporalLabel(status: TemporalStatus): string {
  return ({
    draft: "Draft",
    scheduled: "Scheduled",
    upcoming: "Upcoming",
    current: "Happening now",
    past: "Past",
    expired: "Expired",
    archived: "Archived",
  })[status];
}

export function formatChurchDate(value?: string | null, includeTime = true): string {
  if (!value) return "Timestamp unavailable";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Timestamp unavailable";
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
  }).format(date);
}
