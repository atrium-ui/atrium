type Palette = Record<string, string>;

const dark: Palette = {
  scheme: "dark",
  bg: "#111214",
  surface: "#17181b",
  "surface-raised": "#202126",
  border: "#2a2c33",
  "gutter-bg": "#111214",
  line: "rgba(255,255,255,.07)",
  "band-line": "rgba(255,255,255,.16)",
  "hour-line": "rgba(255,255,255,.035)",
  "noon-line": "rgba(255,255,255,.1)",
  text: "#e8e9ec",
  "text-dim": "#a0a3ab",
  "text-faint": "#62656e",
  accent: "#7c93ff",
  "accent-text": "#0d0f1a",
  now: "#ff8f57",
  weekend: "rgba(0,0,0,.22)",
  "today-bg": "rgba(124,147,255,.08)",
  "today-border": "rgba(124,147,255,.4)",
  busy: "#ff5f6d",
  "event-alpha": ".3",
  "event-text": "#f1f2f4",
  stripe: "rgba(255,255,255,.14)",
  selection: "rgba(124,147,255,.16)",
  "heading-bg": "rgba(32,33,38,.92)",
  "strip-bg": "#15161a",
  "strip-view": "rgba(124,147,255,.22)",
  shadow: "0 0.75rem 2rem rgba(0,0,0,.5)",
};

const light: Palette = {
  scheme: "light",
  bg: "#ffffff",
  surface: "#f7f8fa",
  "surface-raised": "#ffffff",
  border: "#e2e4e9",
  "gutter-bg": "#fbfbfc",
  line: "rgba(0,0,0,.08)",
  "band-line": "rgba(0,0,0,.18)",
  "hour-line": "rgba(0,0,0,.045)",
  "noon-line": "rgba(0,0,0,.12)",
  text: "#1d1f24",
  "text-dim": "#5d6270",
  "text-faint": "#9aa0ab",
  accent: "#3b5bfd",
  "accent-text": "#ffffff",
  now: "#f0602a",
  weekend: "rgba(0,0,0,.028)",
  "today-bg": "rgba(59,91,253,.06)",
  "today-border": "rgba(59,91,253,.35)",
  busy: "#ff3b4e",
  "event-alpha": ".2",
  "event-text": "#1d1f24",
  stripe: "rgba(255,255,255,.6)",
  selection: "rgba(59,91,253,.12)",
  "heading-bg": "rgba(255,255,255,.94)",
  "strip-bg": "#f3f4f6",
  "strip-view": "rgba(59,91,253,.18)",
  shadow: "0 0.75rem 2rem rgba(15,20,40,.18)",
};

const solarized: Palette = {
  scheme: "dark",
  bg: "#002b36",
  surface: "#073642",
  "surface-raised": "#0a3f4c",
  border: "#11505e",
  "gutter-bg": "#002b36",
  line: "rgba(147,161,161,.13)",
  "band-line": "rgba(147,161,161,.26)",
  "hour-line": "rgba(147,161,161,.06)",
  "noon-line": "rgba(147,161,161,.16)",
  text: "#eee8d5",
  "text-dim": "#93a1a1",
  "text-faint": "#657b83",
  accent: "#268bd2",
  "accent-text": "#fdf6e3",
  now: "#cb4b16",
  weekend: "rgba(0,0,0,.14)",
  "today-bg": "rgba(38,139,210,.12)",
  "today-border": "rgba(38,139,210,.5)",
  busy: "#dc322f",
  "event-alpha": ".3",
  "event-text": "#eee8d5",
  stripe: "rgba(253,246,227,.14)",
  selection: "rgba(38,139,210,.18)",
  "heading-bg": "rgba(7,54,66,.94)",
  "strip-bg": "#01313d",
  "strip-view": "rgba(38,139,210,.28)",
  shadow: "0 0.75rem 2rem rgba(0,0,0,.45)",
};

const highContrast: Palette = {
  scheme: "dark",
  bg: "#000000",
  surface: "#000000",
  "surface-raised": "#0b0b0b",
  border: "#ffffff",
  "gutter-bg": "#000000",
  line: "rgba(255,255,255,.4)",
  "band-line": "#ffffff",
  "hour-line": "rgba(255,255,255,.22)",
  "noon-line": "rgba(255,255,255,.55)",
  text: "#ffffff",
  "text-dim": "#ffffff",
  "text-faint": "#d6d6d6",
  accent: "#ffd400",
  "accent-text": "#000000",
  now: "#ff4545",
  weekend: "rgba(255,255,255,.07)",
  "today-bg": "rgba(255,212,0,.14)",
  "today-border": "#ffd400",
  busy: "#ff4545",
  "event-alpha": ".55",
  "event-text": "#ffffff",
  stripe: "rgba(0,0,0,.55)",
  selection: "rgba(255,212,0,.22)",
  "heading-bg": "#000000",
  "strip-bg": "#000000",
  "strip-view": "rgba(255,212,0,.35)",
  shadow: "0 0 0 2px #ffffff",
};

export const themes = { dark, light, solarized, "high-contrast": highContrast } as const;
export type ThemeName = keyof typeof themes | "auto";

const vars = (palette: Palette) =>
  Object.entries(palette)
    .map(([key, value]) => `--cal-${key}:${value};`)
    .join("");

const themeRules = [
  `:host{${vars(dark)}}`,
  ...Object.entries(themes).map(
    ([name, palette]) => `:host([theme="${name}"]){${vars(palette)}}`,
  ),
  `:host([theme="auto"]){${vars(dark)}}`,
  `@media (prefers-color-scheme: light){:host([theme="auto"]){${vars(light)}}}`,
].join("\n");

export const styles = `
:host {
  --cal-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --cal-radius: 0.5rem;
  --cal-event-radius: 0.25rem;
  --cal-gutter-width: 3rem;
  --cal-strip-width: 0.75rem;
}
@media (max-width: 40rem) {
  :host { --cal-gutter-width: 0; }
}
${themeRules}

:host {
  display: block;
  position: relative;
  height: 100%;
  min-height: 22.5rem;
  overflow: hidden;
  background: var(--cal-bg);
  color: var(--cal-text);
  color-scheme: var(--cal-scheme);
  font: 0.8125rem/1.4 var(--cal-font);
  -webkit-user-select: none;
  user-select: none;
}
* { box-sizing: border-box; }
button, input, select, textarea { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--cal-accent); outline-offset: 1px; }

[part~="root"] { display: flex; height: 100%; }
[part~="main"] { flex: 1; min-width: 0; display: flex; flex-direction: column; }

[part~="weekdays"] {
  display: flex; overflow: hidden;
  padding: 0 var(--cal-strip-width) 0 var(--cal-gutter-width);
  background: var(--cal-surface);
}
[part~="weekday-row"] { display: flex; flex: none; will-change: transform; }
[part~="weekday"] {
  flex: none; width: var(--cal-column-width);
  padding: 0.3125rem 0.5rem;
  font-size: 0.6875rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase;
  color: var(--cal-text-dim);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
[part~="weekday"][data-weekend] { color: var(--cal-text-faint); }

[part~="body"] { position: relative; flex: 1; min-height: 0; overflow: hidden; }
[part~="canvas"] { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
[part~="drop-outline"] {
  position: absolute; inset: 0.375rem; display: none; pointer-events: none;
  border: 2px dashed var(--cal-accent); border-radius: var(--cal-radius);
  background: var(--cal-selection);
}
[part~="body"][data-drop] [part~="drop-outline"] { display: block; }


/*
 * Empty and transparent when a drag starts, so the browser's drag image is invisible and the canvas draws the moved
 * event. It needs a size, an image without one falls back to a snapshot. Outside the calendar it follows the cursor.
 */
[part~="drag-image"] { position: fixed; top: -6.25rem; left: 0; width: 1px; height: 1px; pointer-events: none; }
[part~="drag-image"][data-outside] {
  top: 0.75rem; left: 0.75rem; z-index: 2147483647; width: auto; height: auto;
  max-width: 15rem; padding: 0.25rem 0.625rem;
  border-radius: 0.375rem; background: var(--cal-surface-raised); color: var(--cal-text); box-shadow: var(--cal-shadow);
  font-size: 0.75rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}


`;
