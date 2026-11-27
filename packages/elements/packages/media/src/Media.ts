import { Range } from "@atrium-ui/elements/range";
import {
  LitElement,
  type PropertyValues,
  type ReactiveController,
  type ReactiveControllerHost,
  css,
  html,
  nothing,
} from "lit";
import { property } from "lit/decorators/property.js";
import { state } from "lit/decorators/state.js";
import { ifDefined } from "lit/directives/if-defined.js";

declare global {
  interface HTMLElementTagNameMap {
    "a-media": MediaElement;
    "a-media-play": MediaPlayElement;
    "a-media-mute": MediaMuteElement;
    "a-media-skip": MediaSkipElement;
    "a-media-rate": MediaRateElement;
    "a-media-time": MediaTimeElement;
    "a-media-seek": MediaSeekElement;
    "a-media-volume": MediaVolumeElement;
  }
}

/** A chapter of the media timeline, read from a `<track kind="chapters">`. */
export interface MediaChapter {
  /** Start of the chapter in seconds. */
  start: number;
  /** End of the chapter in seconds. */
  end: number;
  /** Text of the chapter cue. */
  title: string;
}

/** A chapter as a section of the seek track from 0 to 1. */
interface ChapterSegment {
  start: number;
  end: number;
}

/**
 * Container for an `<audio>` or `<video>` element and its controls.
 * Controls placed anywhere inside of it control the first media element.
 *
 * @example
 * ```html
 * <a-media>
 *   <audio src="episode.mp3" preload="metadata"></audio>
 *   <a-media-play>
 *     <span slot="play">Play</span>
 *     <span slot="pause">Pause</span>
 *   </a-media-play>
 * </a-media>
 * ```
 */
export class MediaElement extends LitElement {
  /** The controlled media element. */
  get media(): HTMLMediaElement | null {
    return this.querySelector("audio, video");
  }

  render() {
    return html`<slot></slot>`;
  }
}

/**
 * Connects a control element to the media element of its closest `<a-media>`.
 * Updates the host only on the given media events, so controls don't re-render on unrelated changes.
 * Media events don't bubble, so they are captured on the `<a-media>` container.
 */
export class MediaController implements ReactiveController {
  host: ReactiveControllerHost & HTMLElement;
  events: string[];
  player: MediaElement | undefined;

  constructor(host: ReactiveControllerHost & HTMLElement, events: string[]) {
    this.host = host;
    this.events = events;
    host.addController(this);
  }

  onMediaEvent = () => this.host.requestUpdate();

  hostConnected() {
    const player = this.host.closest("a-media");
    if (!player) {
      throw new Error("Media element has to be placed inside an <a-media>");
    }
    this.player = player;
    for (const type of this.events) {
      player.addEventListener(type, this.onMediaEvent, true);
    }
  }

  hostDisconnected() {
    for (const type of this.events) {
      this.player?.removeEventListener(type, this.onMediaEvent, true);
    }
    this.player = undefined;
  }

  /** The media element, undefined while it is not in the DOM. */
  get media(): HTMLMediaElement | undefined {
    return this.player?.media ?? undefined;
  }
}

/** Events that change the playback position or duration. */
const TIME_EVENTS = ["timeupdate", "durationchange", "emptied", "loadstart"];

/**
 * Returns the media element of the controller, throws if there is none.
 */
function connected(controller: MediaController): HTMLMediaElement {
  const media = controller.media;
  if (!media) {
    throw new Error("<a-media> has no <audio> or <video> element");
  }
  return media;
}

/**
 * Formats seconds as `m:ss` or `h:mm:ss`, padded to the digits of `max`,
 * so the text keeps its width while the time changes.
 */
function formatTime(seconds: number, max: number) {
  const units = (t: number) => [
    Math.floor(t / 3600),
    Math.floor((t / 60) % 60),
    Math.floor(t % 60),
  ];
  const [h = 0, m = 0, s = 0] = units(seconds);
  const [maxH = 0, maxM = 0] = units(max);
  const segments =
    maxH > 0
      ? [
          h.toString().padStart(maxH.toString().length, "0"),
          m.toString().padStart(2, "0"),
        ]
      : [m.toString().padStart(maxM >= 10 ? 2 : 1, "0")];
  return [...segments, s.toString().padStart(2, "0")].join(":");
}

/**
 * Duration of the media in seconds, 0 while unknown or for live streams.
 */
function duration(media: HTMLMediaElement | undefined) {
  return media && Number.isFinite(media.duration) ? media.duration : 0;
}

/**
 * End of the buffered range at the current time in seconds, 0 if the current time is not buffered.
 */
function bufferedEnd(media: HTMLMediaElement) {
  for (let i = 0; i < media.buffered.length; i++) {
    const end = media.buffered.end(i);
    if (media.buffered.start(i) <= media.currentTime && media.currentTime <= end) {
      return end;
    }
  }
  return 0;
}

/**
 * The first chapters text track of the media element.
 */
function chapterTrack(media: HTMLMediaElement): TextTrack | undefined {
  for (let i = 0; i < media.textTracks.length; i++) {
    const track = media.textTracks[i];
    if (track?.kind === "chapters") return track;
  }
  return undefined;
}

/**
 * The `<track>` element that provides a text track.
 */
function trackElement(
  media: HTMLMediaElement,
  track: TextTrack,
): HTMLTrackElement | undefined {
  for (const element of media.querySelectorAll("track")) {
    if (element.track === track) return element;
  }
  return undefined;
}

/**
 * Chapters from the cues of a text track, clamped to the duration and ordered by start.
 */
function readChapters(track: TextTrack | undefined, total: number) {
  const chapters: MediaChapter[] = [];
  if (!track?.cues) return chapters;

  for (let i = 0; i < track.cues.length; i++) {
    const cue = track.cues[i];
    if (!cue) continue;

    const start = Math.min(Math.max(cue.startTime, 0), total);
    const end = Math.min(Math.max(cue.endTime, start), total);
    if (end <= start) continue;

    chapters.push({ start, end, title: (cue as VTTCue).text });
  }

  return chapters.sort((a, b) => a.start - b.start);
}

/**
 * Whether the volume can be changed. iOS ignores volume changes, only muting works there.
 */
function canSetVolume() {
  const audio = document.createElement("audio");
  audio.volume = 0.5;
  return audio.volume === 0.5;
}

/**
 * Base for media control buttons. The host element acts as the button.
 * The accessible name comes from the slotted content.
 */
export abstract class MediaButtonElement extends LitElement {
  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
    }

    :host([aria-disabled="true"]) {
      cursor: default;
    }

    /* The host has to be the event target, so gesture handlers recognize it as interactive */
    ::slotted(*) {
      pointer-events: none;
    }
  `;

  abstract controller: MediaController;

  abstract activate(): void;

  onClick = () => this.activate();

  // ARIA button pattern: Enter activates on keydown, Space on keyup
  onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      this.activate();
    } else if (e.key === " ") {
      // prevent page scroll
      e.preventDefault();
    }
  };

  onKeyUp = (e: KeyboardEvent) => {
    if (e.key === " ") this.activate();
  };

  connectedCallback() {
    super.connectedCallback();
    this.role = "button";
    this.tabIndex = 0;
    this.addEventListener("click", this.onClick);
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("keyup", this.onKeyUp);
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.onClick);
    this.removeEventListener("keydown", this.onKeyDown);
    this.removeEventListener("keyup", this.onKeyUp);
    super.disconnectedCallback();
  }
}

/**
 * Toggles playback. Shows the "play" slot while paused and the "pause" slot while playing.
 *
 * @example
 * ```html
 * <a-media-play>
 *   <span slot="play">Play</span>
 *   <span slot="pause">Pause</span>
 * </a-media-play>
 * ```
 */
export class MediaPlayElement extends MediaButtonElement {
  controller = new MediaController(this, ["play", "pause", "emptied"]);

  activate() {
    const media = connected(this.controller);
    if (media.paused) media.play();
    else media.pause();
  }

  render() {
    return html`<slot name=${this.controller.media?.paused === false ? "pause" : "play"}></slot>`;
  }
}

/**
 * Toggles mute. Shows the "mute" slot while audible and the "unmute" slot while muted.
 *
 * @example
 * ```html
 * <a-media-mute>
 *   <span slot="mute">Mute</span>
 *   <span slot="unmute">Unmute</span>
 * </a-media-mute>
 * ```
 */
export class MediaMuteElement extends MediaButtonElement {
  controller = new MediaController(this, ["volumechange"]);

  activate() {
    const media = connected(this.controller);
    media.muted = !media.muted;
  }

  render() {
    return html`<slot name=${this.controller.media?.muted ? "unmute" : "mute"}></slot>`;
  }
}

/**
 * Skips forward or backward by a number of seconds. Disabled while the duration is unknown.
 *
 * @example
 * ```html
 * <a-media-skip seconds="-15">Back 15 seconds</a-media-skip>
 * <a-media-skip seconds="30">Forward 30 seconds</a-media-skip>
 * ```
 */
export class MediaSkipElement extends MediaButtonElement {
  /** Seconds to skip, negative values skip backward. */
  @property({ type: Number })
  public accessor seconds = 15;

  controller = new MediaController(this, ["durationchange", "emptied"]);

  get disabled() {
    return duration(this.controller.media) === 0;
  }

  activate() {
    if (typeof this.seconds !== "number") {
      throw new Error("<a-media-skip> seconds has to be a number");
    }
    if (this.disabled) return;

    const media = connected(this.controller);
    media.currentTime = Math.min(
      Math.max(media.currentTime + this.seconds, 0),
      duration(media),
    );
  }

  protected willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    this.ariaDisabled = String(this.disabled);
  }

  render() {
    return html`<slot></slot>`;
  }
}

/**
 * Cycles through playback rates. Renders the current rate, like "1.5×", after the slotted content.
 *
 * @example
 * ```html
 * <a-media-rate rates="[1, 1.5, 2]">
 *   <span class="sr-only">Playback speed</span>
 * </a-media-rate>
 * ```
 */
export class MediaRateElement extends MediaButtonElement {
  /** Playback rates to cycle through. */
  @property({ type: Array })
  public accessor rates = [1, 1.25, 1.5, 2];

  controller = new MediaController(this, ["ratechange"]);

  activate() {
    const media = connected(this.controller);
    const index = this.rates.indexOf(media.playbackRate);
    const next = this.rates[(index + 1) % this.rates.length];
    if (next === undefined) {
      throw new Error("<a-media-rate> needs at least one rate");
    }
    media.playbackRate = next;
  }

  render() {
    return html`<slot></slot>${this.controller.media?.playbackRate ?? 1}×`;
  }
}

/**
 * Displays the current time, duration or remaining time of the media.
 *
 * @example
 * ```html
 * <a-media-time type="current"></a-media-time> / <a-media-time type="duration"></a-media-time>
 * ```
 */
export class MediaTimeElement extends LitElement {
  static styles = css`
    :host {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  `;

  /** Which time to display. */
  @property({ type: String })
  public accessor type: "current" | "duration" | "remaining" = "current";

  controller = new MediaController(this, TIME_EVENTS);

  render() {
    const media = this.controller.media;
    const total = duration(media);
    const current = media?.currentTime ?? 0;

    switch (this.type) {
      case "current":
        return formatTime(current, total);
      case "duration":
        return formatTime(total, total);
      case "remaining":
        return `-${formatTime(total - current, total)}`;
    }
  }
}

/**
 * Seek slider for the media timeline. The value is the progress from 0 to 1,
 * the buffer shows how far the media is loaded from the current time.
 * Chapters from a `<track kind="chapters">` are shown as segments with their title on hover.
 * Styled like `<a-range>` through its css custom properties and parts.
 *
 * @example
 * ```html
 * <a-media-seek label="Seek"></a-media-seek>
 * ```
 */
export class MediaSeekElement extends Range {
  static get styles() {
    return [
      Range.styles,
      css`
        :host {
          --media-chapter-gap: 2px;
          --media-chapter-highlight-background: rgb(0 0 0 / 0.3);
        }

        .progress[data-segmented]::before,
        .progress[data-segmented]::after {
          display: none;
        }

        .range:focus-visible .segments {
          outline: 1px solid var(--range-outline-color);
          outline-offset: 1px;
          border-radius: 1rem;
        }

        .handle {
          z-index: 2;
        }

        .segments {
          position: absolute;
          top: 0;
          bottom: 0;
          left: calc(var(--range-handle-size) / 2);
          width: 100%;
          z-index: 1;
          pointer-events: none;
        }

        .segment {
          position: absolute;
          top: 0;
          height: 100%;
          box-sizing: border-box;
          left: calc(var(--media-chapter-start) * 100%);
          width: calc((var(--media-chapter-end) - var(--media-chapter-start)) * 100%);
        }

        .segment-bar {
          position: absolute;
          inset: 0;
          right: var(--media-chapter-gap);
          border-radius: 1rem;
          overflow: hidden;
        }

        .segment:last-child .segment-bar {
          right: 0;
        }

        .segment-track {
          position: absolute;
          inset: 0;
          background: var(--range-track-background);
          opacity: 0.5;
        }

        .segment-bar::after {
          content: "";
          position: absolute;
          inset: 0;
          background: var(--media-chapter-highlight-background);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.15s ease;
        }

        .segment[data-highlighted] .segment-bar::after {
          opacity: 1;
        }

        .segment-buffer,
        .segment-progress {
          position: absolute;
          top: 0;
          left: 0;
          height: 100%;
        }

        .segment-buffer {
          width: calc(var(--media-chapter-buffer) * 100%);
          background: var(--range-buffer-background);
        }

        .segment-progress {
          width: calc(var(--media-chapter-fill) * 100%);
          background: var(--range-progress-background);
        }

        .chapter {
          position: absolute;
          bottom: calc(100% + 0.5rem);
          left: calc(var(--chapter-progress) * 100% + (var(--range-handle-size) / 2));
          transform: translateX(-50%);
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 0.75rem;
          border-radius: 0.5rem;
          background: var(--media-chapter-background, rgb(70 70 70 / 0.95));
          color: var(--media-chapter-color, white);
          font-size: 0.8125rem;
          line-height: 1;
          white-space: nowrap;
          pointer-events: none;
          box-shadow: 0 2px 6px rgb(0 0 0 / 0.2);
          z-index: 10;
        }

        .chapter-time {
          color: var(--media-chapter-time-color, rgb(255 255 255 / 0.65));
          font-variant-numeric: tabular-nums;
        }
      `,
    ];
  }

  /** Seconds to seek with the arrow keys. */
  @property({ type: Number, attribute: "key-step" })
  public accessor keyStep = 5;

  controller = new MediaController(this, [...TIME_EVENTS, "progress"]);

  @state()
  private accessor hoverValue: number | undefined = undefined;

  private chaptersTrack: TextTrack | undefined;
  private chaptersTrackElement: HTMLTrackElement | undefined;
  private chapters: MediaChapter[] = [];
  private segments: ChapterSegment[] = [];

  constructor() {
    super();
    this.step = 0.0001;
  }

  get valueText() {
    const total = duration(this.controller.media);
    const time = this.value * total;
    const text = `${formatTime(time, total)} of ${formatTime(total, total)}`;
    const chapter = this.chapterAt(time);
    return chapter ? `${text}, ${chapter.title}` : text;
  }

  private onChaptersLoad = () => this.requestUpdate();

  private syncChapters() {
    const media = this.controller.media;
    const track = media ? chapterTrack(media) : undefined;

    if (track !== this.chaptersTrack) {
      this.chaptersTrackElement?.removeEventListener("load", this.onChaptersLoad);
      this.chaptersTrack = track;
      this.chaptersTrackElement = media && track ? trackElement(media, track) : undefined;
      this.chaptersTrackElement?.addEventListener("load", this.onChaptersLoad);
    }

    // load the cues without rendering them
    if (track?.mode === "disabled") track.mode = "hidden";
  }

  private chapterAt(time: number) {
    return this.chapters.find((chapter) => time >= chapter.start && time < chapter.end);
  }

  private segmentStyle(segment: ChapterSegment) {
    const span = this.max - this.min;
    const length = segment.end - segment.start;
    const start = span === 0 ? 0 : (segment.start - this.min) / span;
    const end = span === 0 ? 0 : (segment.end - this.min) / span;
    const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
    const fill = length <= 0 ? 0 : clamp((this.value - segment.start) / length);
    const bufferValue = this.min + this.buffer * span;
    const buffer = length <= 0 ? 0 : clamp((bufferValue - segment.start) / length);
    return `--media-chapter-start: ${start}; --media-chapter-end: ${end}; --media-chapter-fill: ${fill}; --media-chapter-buffer: ${buffer}`;
  }

  private isActive(segment: ChapterSegment) {
    return this.value >= segment.start && this.value < segment.end;
  }

  private isHighlighted(segment: ChapterSegment) {
    return (
      this.hoverValue !== undefined &&
      this.hoverValue >= segment.start &&
      this.hoverValue < segment.end
    );
  }

  private onPointerMove = (event: PointerEvent) => {
    if (this.disabled || !event.isPrimary) return;
    this.hoverValue = this.min + this.getProgress(event) * (this.max - this.min);
  };

  private onPointerLeave = () => {
    this.hoverValue = undefined;
  };

  protected renderTrack() {
    if (!this.segments.length) return super.renderTrack();

    return html`
      <div part="track" class="progress" data-segmented>
        <div part="segments" class="segments">
          ${this.segments.map(
            (segment) => html`
              <div
                part="segment"
                class="segment"
                style="${this.segmentStyle(segment)}"
                data-active="${ifDefined(this.isActive(segment) ? "" : undefined)}"
                data-highlighted="${ifDefined(this.isHighlighted(segment) ? "" : undefined)}"
              >
                <div class="segment-bar">
                  <div part="segment-track" class="segment-track"></div>
                  <div part="segment-buffer" class="segment-buffer"></div>
                  <div part="segment-progress" class="segment-progress"></div>
                </div>
              </div>
            `,
          )}
        </div>
      </div>
    `;
  }

  protected renderOverlay() {
    if (this.hoverValue === undefined) return nothing;

    const total = duration(this.controller.media);
    const time = this.hoverValue * total;
    const chapter = this.chapterAt(time);
    if (!chapter) return nothing;

    return html`
      <div
        class="chapter"
        part="chapter"
        style="--chapter-progress: ${this.hoverValue}"
        aria-hidden="true"
      >
        <span class="chapter-time">${formatTime(time, total)}</span>
        <span class="chapter-title">${chapter.title}</span>
      </div>
    `;
  }

  protected willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    this.syncChapters();

    const media = this.controller.media;
    const total = duration(media);
    this.disabled = total === 0;

    this.chapters = readChapters(this.chaptersTrack, total);
    this.segments = this.chapters.map((chapter) => ({
      start: chapter.start / total,
      end: chapter.end / total,
    }));

    if (!media || total === 0) return;

    this.buffer = bufferedEnd(media) / total;
    // the user is dragging the handle, don't move it
    if (!this.dragStartPosition) {
      this.value = media.currentTime / total;
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("pointermove", this.onPointerMove);
    this.addEventListener("pointerleave", this.onPointerLeave);
  }

  disconnectedCallback() {
    this.removeEventListener("pointermove", this.onPointerMove);
    this.removeEventListener("pointerleave", this.onPointerLeave);
    this.chaptersTrackElement?.removeEventListener("load", this.onChaptersLoad);
    super.disconnectedCallback();
  }

  protected updateProgress(progress: number) {
    super.updateProgress(progress);
    const media = connected(this.controller);
    media.currentTime = this.value * duration(media);
  }

  protected onKeyDown(e: KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;

    const media = connected(this.controller);
    const total = duration(media);
    const time = {
      ArrowLeft: media.currentTime - this.keyStep,
      ArrowRight: media.currentTime + this.keyStep,
      Home: 0,
      End: total,
    }[e.key];
    if (time === undefined) return;

    e.preventDefault();
    media.currentTime = Math.min(Math.max(time, 0), total);
  }
}

/**
 * Volume slider from 0 to 1. Shows 0 while muted and unmutes when changed.
 * Hidden on platforms that don't allow changing the volume, like iOS.
 * Styled like `<a-range>` through its css custom properties and parts.
 *
 * @example
 * ```html
 * <a-media-volume label="Volume"></a-media-volume>
 * ```
 */
export class MediaVolumeElement extends Range {
  static get styles() {
    return [
      Range.styles,
      css`
        :host([hidden]) {
          display: none;
        }
      `,
    ];
  }

  /** Volume change with the arrow keys. */
  @property({ type: Number, attribute: "key-step" })
  public accessor keyStep = 0.1;

  controller = new MediaController(this, ["volumechange"]);

  get valueText() {
    return `${Math.round(this.value * 100)}%`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.hidden = !canSetVolume();
  }

  protected willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);

    const media = this.controller.media;
    if (media && !this.dragStartPosition) {
      this.value = media.muted ? 0 : media.volume;
    }
  }

  protected updateProgress(progress: number) {
    super.updateProgress(progress);
    this.setVolume(this.value);
  }

  protected onKeyDown(e: KeyboardEvent) {
    const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!direction) return;

    e.preventDefault();
    const media = connected(this.controller);
    this.setVolume((media.muted ? 0 : media.volume) + direction * this.keyStep);
  }

  setVolume(value: number) {
    const media = connected(this.controller);
    const clamped = Math.min(Math.max(value, 0), 1);
    media.volume = clamped;
    media.muted = clamped === 0;
  }
}
