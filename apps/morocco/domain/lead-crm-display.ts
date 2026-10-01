import type {
  LeadActivityDto,
  LeadFollowUpDto,
  LeadStatusActivityDto,
} from "@/convex/leads/crmValidators";

export const MOROCCO_TIME_ZONE = "Africa/Casablanca";

export type LeadReceivedActivity = {
  id: string;
  kind: "lead_received";
  actor: null;
  createdAt: number;
};

export type LeadTimelineItem =
  | LeadReceivedActivity
  | LeadActivityDto
  | LeadStatusActivityDto;

export type FollowUpDisplayState =
  | "upcoming"
  | "due_today"
  | "overdue"
  | "completed"
  | "cancelled";

function dateKey(timestamp: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MOROCCO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(timestamp);
}

export function followUpDisplayState(
  followUp: Pick<LeadFollowUpDto, "status" | "dueAt">,
  now = Date.now(),
): FollowUpDisplayState {
  if (followUp.status === "completed") return "completed";
  if (followUp.status === "cancelled") return "cancelled";
  if (dateKey(followUp.dueAt) === dateKey(now)) return "due_today";
  return followUp.dueAt < now ? "overdue" : "upcoming";
}

export function mergeLeadTimeline(
  activity: LeadActivityDto[],
  statusActivity: LeadStatusActivityDto[],
  leadCreatedAt: number,
): LeadTimelineItem[] {
  const received: LeadReceivedActivity = {
    id: `lead-received:${leadCreatedAt}`,
    kind: "lead_received",
    actor: null,
    createdAt: leadCreatedAt,
  };
  const unique = new Map<string, LeadTimelineItem>();
  for (const item of [...activity, ...statusActivity, received]) {
    unique.set(item.id, item);
  }
  return [...unique.values()].sort(
    (left, right) =>
      right.createdAt - left.createdAt || right.id.localeCompare(left.id),
  );
}

function partsAt(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MOROCCO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(timestamp);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** Convert a Morocco wall-clock datetime-local value without using browser TZ. */
export function moroccoDateTimeLocalToTimestamp(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (match === null) return null;
  const desired = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
  if (
    desired.month < 1 ||
    desired.month > 12 ||
    desired.day < 1 ||
    desired.day > 31 ||
    desired.hour > 23 ||
    desired.minute > 59
  ) {
    return null;
  }
  const desiredUtc = Date.UTC(
    desired.year,
    desired.month - 1,
    desired.day,
    desired.hour,
    desired.minute,
  );
  let timestamp = desiredUtc;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const actual = partsAt(timestamp);
    const actualUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    timestamp += desiredUtc - actualUtc;
  }
  const roundTrip = partsAt(timestamp);
  return roundTrip.year === desired.year &&
    roundTrip.month === desired.month &&
    roundTrip.day === desired.day &&
    roundTrip.hour === desired.hour &&
    roundTrip.minute === desired.minute
    ? timestamp
    : null;
}

export function timestampToMoroccoDateTimeLocal(timestamp: number): string {
  const parts = partsAt(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}
