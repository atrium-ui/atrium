import { type CSSResultGroup, LitElement, css, html, nothing } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";

declare global {
  interface HTMLElementTagNameMap {
    "a-range": Range;
  }
}

// TODO: form integration
// TODO: multi value range

/**
 * A simple range slider component for a single value.
 *
 * @example
 * ```html
 * <a-range value="0.5"></a-range>
 * ```
 *
 * @see https://atrium-ui.dev/elements/a-select/
 */
export class Range extends LitElement {
  static get styles(): CSSResultGroup {
    return css`
      :host {
        display: inline-block;

        --range-handle-background: var(--theme-color, #bfa188);
        --range-progress-background: var(--theme-color, #bfa188);
        --range-track-background: #eee;
        --range-track-height: 0.125rem;
        --range-track-padding: 0.25rem 0;
        --range-handle-size: 0.625rem;
        --range-buffer-background: var(--range-track-background);
      }

      .range {
        outline: none;
        position: relative;
        touch-action: none;
        user-select: none;
        user-drag: none;
        cursor: pointer;
        padding: var(--range-track-padding);
        margin-right: var(--range-handle-size);
      }

      .progress {
        height: var(--range-track-height);
        position: relative;
        cursor: pointer;
      }
      .progress::before {
        content: "";
        display: block;
        width: calc(100% + var(--range-handle-size));
        height: 100%;
        background: var(--range-track-background);
        opacity: 0.5;
        border-radius: 1rem;
        margin: 0 calc(var(--range-handle-size) / -2px);
        transition: outline 0.15s ease;
        outline: solid 1px transparent;
        outline-offset: 1px;
      }
      .range:focus-visible .progress::before {
        outline-color: var(--range-outline-color);
      }
      .progress::after {
        content: "";
        display: block;
        width: calc((var(--progress) * 100%) + var(--range-handle-size));
        pointer-events: none;
        height: 100%;
        background: var(--range-progress-background);
        border-radius: 1rem;
        margin: 0 calc(var(--range-handle-size) / -2px);
        position: absolute;
        top: 0;
      }

      .buffer {
        width: calc((var(--buffer) * 100%) + var(--range-handle-size));
        pointer-events: none;
        height: 100%;
        background: var(--range-buffer-background);
        border-radius: 1rem;
        margin: 0 calc(var(--range-handle-size) / -2px);
        position: absolute;
        top: 0;
      }

      .handle {
        width: var(--range-handle-size);
        height: var(--range-handle-size);
        border-radius: 50%;
        background: var(--range-handle-background);
        position: absolute;
        left: calc(var(--progress) * 100% + (var(--range-handle-size) / 2));
        top: 50%;
        transform: translate(-50%, -50%);
        cursor: pointer;
      }
      .handle:hover {
        transform: translate(-50%, -50%) scale(1.02);
      }
      .handle:active {
        transform: translate(-50%, -50%) scale(0.985);
        filter: brightness(1.05);
      }
    `;
  }

  /** The current value of the range. */
  @property({ type: Number })
  public accessor value = 0;

  public get valueAsNumber(): number {
    return this.value;
  }

  /** Minimum value of the range. */
  @property({ type: Number })
  public accessor min = 0;

  /** Maximum value of the range. */
  @property({ type: Number })
  public accessor max = 1;

  /** Step value of the range. */
  @property({ type: Number })
  public accessor step = 0.01;

  /** Secondary progress from 0 to 1 behind the value, like the buffered part of a video. */
  @property({ type: Number })
  public accessor buffer = 0;

  /** Disabled state of the range. */
  @property({ type: Boolean })
  public accessor disabled = false;

  /** Accessible label of the slider. */
  @property({ type: String })
  public accessor label: string | undefined = undefined;

  @query(".progress")
  private accessor progressElement!: HTMLElement;

  @query(".handle")
  private accessor handleElement!: HTMLElement;

  /** Human readable value for assistive technology, like "1:30 of 9:12". */
  public get valueText(): string | undefined {
    return undefined;
  }

  public dragStartPosition: number | undefined = 0;

  private lastProgress = 0;

  protected onHandleMouseDown(event: MouseEvent): void {
    this.lastProgress = this.progress;
    this.dragStartPosition = event.clientX;
  }

  protected onMouseUp(): void {
    this.dragStartPosition = undefined;
  }

  protected onMouseMove(e: MouseEvent): void {
    if (this.dragStartPosition) {
      const deltaPixels = e.x - this.dragStartPosition;
      const rect = this.progressElement.getClientRects()[0];
      if (!rect) throw new Error("Progress element not found");

      const deltaProgress = deltaPixels / rect.width;

      const progress = Math.min(1, Math.max(this.lastProgress + deltaProgress, 0));

      this.updateProgress(progress);
      e.preventDefault();
    }
  }

  protected onProgressClick(event: MouseEvent): void {
    if ((event.target as HTMLElement)?.className === "handle") {
      return;
    }

    this.updateProgress(this.getProgress(event));

    this.onHandleMouseDown(event);
  }

  /** Pointer position as progress from 0 to 1, with the handle centred on the pointer. */
  protected getProgress(event: MouseEvent): number {
    const rect = this.progressElement.getClientRects()[0];
    if (!rect) throw new Error("Progress element not found");

    const handleWidth = this.handleElement.getBoundingClientRect().width / 2;
    return Math.min(Math.max((event.x - handleWidth - rect.x) / rect.width, 0), 1);
  }

  private get progress() {
    return this.value / (this.max - this.min);
  }

  /** Track rendered below the handle. Subclasses can render a custom track. */
  protected renderTrack(): unknown {
    return html`
      <div part="track" class="progress">
        <div part="buffer" class="buffer"></div>
      </div>
    `;
  }

  /** Content rendered above the range, like a tooltip for the hovered value. */
  protected renderOverlay(): unknown {
    return nothing;
  }

  protected updateProgress(progress: number): void {
    if (this.disabled) return;

    // map progress range to value
    const value = this.min + progress * (this.max - this.min);
    this.value = Math.round(value / this.step) * this.step;

    this.dispatchEvent(new CustomEvent("input", { detail: { value: this.value } }));
  }

  protected onKeyDown(e): void {
    const ev = e as KeyboardEvent;

    switch (ev.key) {
      case "ArrowLeft":
        this.dispatchEvent(new CustomEvent("input:backward"));
        break;
      case "ArrowRight":
        this.dispatchEvent(new CustomEvent("input:forward"));
        break;
    }
  }

  connectedCallback(): void {
    super.connectedCallback();

    window.addEventListener("pointermove", this.onMouseMove.bind(this));
    window.addEventListener("pointerup", this.onMouseUp.bind(this));
    window.addEventListener("pointercancel", this.onMouseUp.bind(this));
    this.addEventListener("keydown", this.onKeyDown.bind(this));
  }

  render() {
    return html`
      <div
        style="--progress: ${this.progress}; --buffer: ${this.buffer}"
        class="range"
        role="slider"
        aria-label=${ifDefined(this.label)}
        aria-valuemin=${this.min}
        aria-valuemax=${this.max}
        aria-valuenow="${this.value}"
        aria-valuetext=${ifDefined(this.valueText)}
        aria-orientation="horizontal"
        aria-disabled="${this.disabled}"
        tabindex="0"
        @mousedown="${(e) => this.onProgressClick(e)}"
      >
        ${this.renderTrack()}
        <div part="handle" class="handle" @pointerdown="${(e) => this.onHandleMouseDown(e)}"></div>
        ${this.renderOverlay()}
      </div>
    `;
  }
}
