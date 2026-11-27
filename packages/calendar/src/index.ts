import { CalendarView } from "./element.ts";

export { CalendarView } from "./element.ts";
export { isCalendarData, toICS } from "./ics.ts";
export { CalendarModel } from "./model.ts";
export {
  defaultLayers,
  eventsLayer,
  gridLayer,
  interactionLayer,
  type Layer,
  type Paint,
} from "./paint.ts";
export type { EventBox, Scene, SceneDay, SceneRow } from "./scene.ts";
export { defaultStrings, type Strings } from "./strings.ts";
export { type ThemeName, themes } from "./styles.ts";
export type { Theme } from "./theme.ts";
export type * from "./types.ts";

customElements.define("calendar-view", CalendarView);

declare global {
  interface HTMLElementTagNameMap {
    "calendar-view": CalendarView;
  }
}
