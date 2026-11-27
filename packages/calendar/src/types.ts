export type ResponseStatus =
  | "accepted"
  | "tentative"
  | "declined"
  | "needs-action"
  | "delegated";

export interface Person {
  email: string;
  name?: string;
}

export interface Participant extends Person {
  status: ResponseStatus;
}

export interface CalendarInfo {
  id: string;
  name: string;
  color: string;
}

/** Pixel rectangle, e.g. the visible box of an event. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  start: Date;
  /** Exclusive. For all-day events this is the midnight after the last day. */
  end: Date;
  allDay: boolean;
  description?: string;
  location?: string;
  url?: string;
  recurring?: boolean;
  /** The RRULE it repeats by, without `RRULE:`; empty when it doesn't repeat. */
  rrule?: string;
  /**
   * Whether a host overlay offers to change `rrule`. Separate from `readOnly`, so an occurrence
   * that can't be moved on its own can still change how its series repeats.
   */
  rruleEditable?: boolean;
  organizer?: Person;
  participants?: Participant[];
  tentative?: boolean;
  /** Minutes before the start. */
  reminders?: number[];
  readOnly?: boolean;
}

export interface EventChanges {
  start?: Date;
  end?: Date;
  allDay?: boolean;
  title?: string;
  description?: string;
  reminders?: number[];
  /** Empty stops it repeating. */
  rrule?: string;
  response?: ResponseStatus;
}

export interface RangeSelection {
  /** First selected day. */
  from: Date;
  /** Midnight after the last selected day. */
  to: Date;
  /** Selected day columns, inclusive. */
  columns: [number, number];
  /** Time of day in minutes when a time range was selected, otherwise whole days. */
  minutes: [number, number] | null;
}

/** Events the calendar dispatches on its element. */
export interface CalendarEventMap {
  "event-create": {
    start: Date;
    end: Date;
    allDay: boolean;
    calendarId: string;
    duplicateOf?: string;
  };
  "event-change": { id: string; changes: EventChanges };
  "events-delete": { ids: string[] };
  "calendar-import": { data: string; fileName: string | null; calendarId: string };
  "selection-change": { ids: string[] };
  /** An event was clicked. `anchor` is its visible box in client coordinates, for a host overlay. */
  "event-click": { id: string; event: CalendarEvent; anchor: Rect };
  "range-select": RangeSelection;
  "refresh-request": Record<string, never>;
  notify: { text: string };
  /** The visible week or zoom level changed; `date` is in the month the view is showing. */
  "view-change": {
    date: Date;
    zoomLevel: "week" | "month" | "quarter" | "year";
    canBack: boolean;
    canForward: boolean;
  };
}
