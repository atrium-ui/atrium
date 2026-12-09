import { userEvent } from "@testing-library/user-event";
import { beforeEach, afterEach, test, expect, describe } from "bun:test";
import type { MoveEvent, Track } from "../src/Track.js";
import type { Track as TrackElement } from "../src/Track.js";
import { Vec2 } from "../src/Track.js";
import {
  fixElementSizes,
  label,
  random,
  wait,
  onFrame,
  press,
  setup,
  fakePointer,
} from "@atrium-ui/test";

describe("Track", () => {
  const { pointer } = userEvent.setup();

  beforeEach(() => {
    setup();

    globalThis.frameHook = onFrame(() => {
      if (process.env.DEBUG) {
        const track = document.querySelector<Track>("a-track");
        console.info(
          "FRAME >",
          track?.position,
          track?.currentItem,
          track?.velocity,
          track?.target,
        );
      }
    });

    return {
      test: true,
    };
  });

  afterEach(() => {
    if (globalThis.frameHook) {
      globalThis.frameHook();
    }
  });

  test("construct track element", async () => {
    await import("../src/index.js");

    const TrackConstructor = customElements.get("a-track");
    expect(TrackConstructor).toBeDefined();

    const track = document.createElement("a-track");
    expect(track).toBeInstanceOf(TrackConstructor!);

    const html = "<a-track></a-track>";
    const ele = document.createElement("div");
    ele.innerHTML = html;

    expect(ele.children[0]).toBeInstanceOf(TrackConstructor!);
  });

  test(label("import track element"), async () => {
    await import("../dist/index.js");

    // is defined in custom element registry
    expect(customElements.get("a-track")).toBeDefined();
  });

  test(label("deconstruct track element"), async () => {
    const track = await trackWithChildren();
    track.remove();
    // @ts-ignore
    expect(track.animation).toBeUndefined();
  });

  test(label("debug is false"), async () => {
    const track = await trackWithChildren();
    expect(track.debug).toBe(false);
  });

  test(label("item count"), async () => {
    const track = await trackWithChildren(10);
    expect(track.itemCount).toBe(10);
  });

  test(label("wrapped items excluded from trackWidth"), async () => {
    const track = await trackWithChildren(4);

    // Simulate 4 items: 3 on first row, 1 wrapped to second row
    // Items have varying heights (100, 150, 120, 100) but first 3 share the same row
    const items = track.items as HTMLElement[];
    const rects = [
      { left: 0, top: 0, width: 100, height: 100 },
      { left: 100, top: 0, width: 150, height: 150 }, // taller item, same row
      { left: 250, top: 0, width: 120, height: 120 },
      { left: 0, top: 150, width: 100, height: 100 }, // wrapped
    ];

    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemHeights = undefined;

    // Only the 3 non-wrapped items should contribute: 100 + 150 + 120 = 370
    expect(track.trackWidth).toBe(370);
  });

  test(label("items with different heights same row all counted"), async () => {
    const track = await trackWithChildren(3);

    const items = track.items as HTMLElement[];
    const rects = [
      { left: 0, top: 0, width: 100, height: 50 },
      { left: 100, top: 0, width: 200, height: 200 }, // much taller
      { left: 300, top: 0, width: 150, height: 80 },
    ];

    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemHeights = undefined;

    // All 3 on same row: 100 + 200 + 150 = 450
    expect(track.trackWidth).toBe(450);
  });

  test(label("RTL items and gaps are measured in logical order"), async () => {
    const track = await trackWithChildren(3, {
      dir: "rtl",
      width: 250,
      itemWidth: 100,
    });

    const items = track.items as HTMLElement[];
    const rects = [
      { left: 240, top: 0, width: 100, height: 200 },
      { left: 120, top: 0, width: 100, height: 200 },
      { left: 0, top: 0, width: 100, height: 200 },
    ];

    for (let i = 0; i < items.length; i++) {
      const rect = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...rect,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
      });
    }

    track.position.x = 0;
    // @ts-ignore
    track.updateLayout();

    expect(track.trackWidth).toBe(340);
    expect(track.getToItemPosition(0).x).toBe(0);
    expect(track.getToItemPosition(1).x).toBe(120);
    expect(track.getToItemPosition(2).x).toBe(240);
  });

  test(label("vertical: wrapped items excluded from trackHeight"), async () => {
    const track = await trackWithChildren(4, { vertical: true });

    const items = track.items as HTMLElement[];
    // 3 items in first column, 1 wrapped to second column
    const rects = [
      { left: 0, top: 0, width: 100, height: 100 },
      { left: 0, top: 100, width: 150, height: 120 }, // wider item, same column
      { left: 0, top: 220, width: 100, height: 80 },
      { left: 150, top: 0, width: 100, height: 100 }, // wrapped to new column
    ];

    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemHeights = undefined;

    // Only 3 non-wrapped items: 100 + 120 + 80 = 300
    expect(track.trackHeight).toBe(300);
  });

  test(label("hidden items contribute neither size nor gap"), async () => {
    const track = await trackWithChildren(3, { itemWidth: 100 });

    const items = track.items as HTMLElement[];
    const rects = [
      { left: 0, top: 0, width: 100, height: 200 },
      { left: 100, top: 0, width: 100, height: 200 },
      // display: none fillers measure at the origin
      { left: 0, top: 0, width: 0, height: 0 },
    ];

    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemHeights = undefined;
    // @ts-ignore
    track._itemOffsets = undefined;

    expect(track.trackWidth).toBe(200);
    expect(track.getToItemPosition(1).x).toBe(100);
  });

  test(label("loop gap ignores hidden trailing items"), async () => {
    const track = await trackWithChildren(3, { itemWidth: 100, loop: true });

    const items = track.items as HTMLElement[];
    const rects = [
      { left: 0, top: 0, width: 100, height: 200 },
      { left: 110, top: 0, width: 100, height: 200 },
      // display: none filler measures at the origin
      { left: 0, top: 0, width: 0, height: 0 },
    ];

    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore — property is writable after fixElementSizes
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemHeights = undefined;
    // @ts-ignore
    track._itemOffsets = undefined;

    // 100 + 10 + 100 plus the 10px gap before the first clone
    expect(track.trackWidth).toBe(220);
  });

  test(label("custom trait"), async () => {
    const track = await trackWithChildren();

    let input = false;
    let update = false;
    let format = false;
    let start = false;
    let stop = false;

    track.addTrait({
      id: "test",

      input() {
        input = true;
      },

      update() {
        update = true;
      },

      stop() {
        stop = true;
      },

      start() {
        start = true;
      },

      format() {
        format = true;
      },
    });

    // @ts-ignore
    track.onFormat();
    track.startAnimate();

    await wait(100);

    expect(start).toBeTrue();
    expect(input).toBeTrue();
    expect(update).toBeTrue();
    expect(format).toBeTrue();

    track.remove();

    expect(stop).toBeTrue();
  });

  test(label("check snap trait"), async () => {
    const track = await trackWithChildren();
    track.snap = true;
    await track.updateComplete;
    expect(track.findTrait("snap")).toBeDefined();
  });

  test(label("arrow key navigation"), async () => {
    const track = await trackWithChildren();
    track.tabIndex = 0;
    track.focus();

    press(track, "ArrowRight");

    await wait(track.transitionTime + 100);

    expect(document.activeElement).toBe(track);
    expect(track.currentItem).toBe(1);
  });

  test(label("RTL arrow key navigation follows the visual direction"), async () => {
    const track = await trackWithChildren(4, {
      width: 100,
      itemWidth: 100,
    });
    track.parentElement?.setAttribute("dir", "rtl");
    track.tabIndex = 0;
    track.focus();
    track.moveTo(0, "none");
    await wait(200);

    press(track, "ArrowLeft");
    await wait(track.transitionTime + 100);
    expect(track.currentItem).toBe(1);

    press(track, "ArrowRight");
    await wait(track.transitionTime + 100);
    expect(track.currentItem).toBe(0);
  });

  test(label("RTL uses negative native scrollLeft"), async () => {
    const track = await trackWithChildren(4, {
      dir: "rtl",
      width: 100,
      itemWidth: 100,
    });
    Object.defineProperty(track, "scrollWidth", { value: 400 });
    track.position.x = 100;

    // @ts-ignore
    track.drawUpdate();

    expect(track.scrollLeft).toBe(-100);
    expect(track.slotElement?.style.transform).toBe("translateX(0px) translateY(0px)");
  });

  test(label("RTL horizontal wheel input advances in logical order"), async () => {
    const track = await trackWithChildren(4, {
      dir: "rtl",
      width: 100,
      itemWidth: 100,
    });
    track.position.x = 0;
    track.inputForce.set(0);

    track.dispatchEvent(
      new WheelEvent("wheel", {
        deltaX: -20,
        cancelable: true,
      }),
    );

    expect(track.inputForce.x).toBe(20);
  });

  test(label("RTL pointer drag is mapped to logical movement"), async () => {
    const track = await trackWithChildren(4, {
      dir: "rtl",
      width: 100,
      itemWidth: 100,
    });

    track.dispatchEvent(fakePointer("pointerdown", 100, 100));
    window.dispatchEvent(fakePointer("pointermove", 120, 100));

    // A physical drag to the right advances the content toward the next RTL item.
    // @ts-ignore
    expect(track.inputState.move.value.x).toBe(-20);

    window.dispatchEvent(fakePointer("pointerup", 120, 100));
  });

  test(label("move event details"), async () => {
    const track = await trackWithChildren();
    track.addEventListener("move", ((e: MoveEvent) => {
      expect(e.detail.direction).toBeDefined();
      expect(e.detail.velocity).toBeDefined();
      expect(e.detail.position).toBeDefined();

      e.preventDefault();
    }) as EventListener);

    // @ts-ignore
    expect(track.canMove()).toBeFalse();
  });

  test(label("moveBy"), async () => {
    const track = await trackWithChildren(10);

    track.moveTo(2);
    await wait(track.transitionTime + 100);
    expect(track.currentItem).toBe(2);

    track.moveBy(2);
    await wait(track.transitionTime + 100);

    expect(track.currentItem).toBe(4);
  });

  test(label("centered index 1"), async () => {
    const track = await trackWithChildren(10, {
      align: "center",
    });

    expect(track.align).toBe("center");

    track.moveTo(1);
    await wait(track.transitionTime + 100);

    expect(track.currentItem).toBe(1);
    expect(Math.abs(track.currentPosition)).toBeGreaterThan(0);

    let offset = 0;
    for (let i = 0; i < track.currentItem; i++) {
      offset += track.itemWidths[i];
    }
    offset += track.itemWidths[track.currentItem] / 2;

    expect(track.currentPosition).toBeCloseTo(offset - track.width / 2);
  });

  test(label("centered index 0"), async () => {
    const track = await trackWithChildren(10, {
      align: "center",
    });

    expect(track.align).toBe("center");

    track.moveTo(0);
    await wait(track.transitionTime + 300);

    expect(track.currentItem).toBe(0);

    // @ts-ignore
    const offset = track.itemWidths[track.currentItem] / 2;
    expect(track.currentPosition).toBeCloseTo(offset - track.width / 2);
  });

  test(label("just snap"), async () => {
    const track = await trackWithChildren(10, { snap: true });

    await track.updateComplete;
    expect(track.snap).toBe(true);
    expect(track.findTrait("snap")).toBeDefined();

    track.setTarget(undefined);
    track.startAnimate();
    track.inputForce.x += 100;
    await wait(50);
    const target = track.target?.clone();
    expect(target).toBeDefined();
    await wait(track.transitionTime + 100);
    expect(track.position[0]).toBeCloseTo(target?.[0], -2);
  });

  test(label("drag with snap"), async () => {
    const track = await trackWithChildren(10, { snap: true, current: 2 });

    await track.updateComplete;
    track.moveTo(4, "none");
    await wait(200);

    console.info(track.position, track.overflowWidth, track.target);

    const start = [...track.position];

    await pointer([
      { keys: "[TouchA>]", target: track, coords: { x: 10, y: 10 } },
      { pointerName: "TouchA", target: track, coords: { x: 200, y: 10 } },
      { keys: "[/TouchA]", target: track },
    ]);

    await wait(300);

    // has moved at all?
    expect(track.position[0] !== start[0] || track.position[1] !== start[1]).toBeTrue();

    // target should be set by snap
    if (track.target) {
      expect(track.target).toBeDefined();
      expect(track.position[0]).toBeCloseTo(track.target?.[0], -2);
    } else {
      console.warn("out of bounds?");
    }
  });

  test(label("drag with snap negative"), async () => {
    const track = await trackWithChildren(10, { snap: true });

    await track.updateComplete;
    const start = [...track.position];

    await pointer([
      { keys: "[TouchA>]", target: track, coords: { x: 10, y: 650 } },
      { pointerName: "TouchA", target: track, coords: { x: 10, y: 10 } },
      { keys: "[/TouchA]", target: track },
    ]);

    await wait(200);

    expect(track.position[0] !== start[0] || track.position[1] !== start[1]).toBeTrue();

    // target should be set by snap
    if (track.position.x > 0) {
      expect(track.target).toBeDefined();
      expect(track.position[0]).toBeCloseTo(track.target?.[0], -2);
    }
  });

  test(label("drag with snap vertical"), async () => {
    const track = await trackWithChildren(10, { snap: true, current: 3, vertical: true });

    await track.updateComplete;
    const start = [...track.position];

    await pointer([
      { keys: "[TouchA>]", target: track, coords: { x: 10, y: 650 } },
      { pointerName: "TouchA", target: track, coords: { x: 10, y: 10 } },
      { keys: "[/TouchA]", target: track },
    ]);

    // A drag this long flings the track past the end of its bounds. Depending on
    // the randomized track height the bounce either returns far enough inside
    // the bounds for snap to pick up a target, or it decays onto the boundary
    // from the outside - SnapTrait ignores positions that are not at least 1px
    // inside the bounds, so no target is set in that case. Either way the track
    // has to come to rest, at a snap target or at the end of the track.
    await waitForRest(track, start);

    expect(track.position[0] !== start[0] || track.position[1] !== start[1]).toBeTrue();

    if (track.target) {
      expect(track.position[1]).toBeCloseTo(track.target[1], -2);
    } else {
      expect(track.position[1]).toBeCloseTo(track.scrollBounds.bottom, -2);
    }
  });

  test(label("stop when grabbing"), async () => {
    const track = await trackWithChildren(10, { snap: true });

    track.transitionTime = 1000;
    track.moveTo(8, "ease");
    await wait(track.transitionTime / 2);

    // grab it bevore transition ends
    track.dispatchEvent(fakePointer("pointerdown", 0, 0));
    console.info("Grabbed track");

    await wait();
    const pos = track.position[0];

    // wait
    await wait(200);
    // pos should not have changed
    expect(track.position[0]).toBe(pos);
  });

  test(label("click without move should not result in a cancled click"), async () => {
    const track = await trackWithChildren(10, { snap: true, align: "center" });

    track.dispatchEvent(fakePointer("pointerdown", 100, 100));
    console.info("down");

    await wait(6);

    const ev = fakePointer("pointerup", 100, 100);
    track.dispatchEvent(ev);
    console.info("up");

    expect(ev.defaultPrevented).toBe(false);

    track.dispatchEvent(fakePointer("pointerdown", 100, 100));
    console.info("down");

    await wait(100);
    window.dispatchEvent(fakePointer("pointermove", 150, 110));
    await wait(100);

    const ev2 = fakePointer("pointerup", 100, 100);
    track.dispatchEvent(ev2);
    console.info("up");

    expect(ev2.defaultPrevented).toBe(true);
  });

  test(label("wheel event works"), async () => {
    const track = await trackWithChildren(10, {});
    track.moveTo(8, "none");
    await wait(200);

    const start = [...track.position];

    const ev = new WheelEvent("wheel", {
      deltaX: -200,
      deltaY: 0,
      cancelable: true,
    });
    console.info("fired");
    track.dispatchEvent(ev);

    await wait(100);

    expect(ev.defaultPrevented).toBe(true);
    expect(track.position[0]).not.toBe(start[0]);
  });

  test(label("itemsInView works"), async () => {
    const track = await trackWithChildren(10, {});
    await wait(200);

    console.info("itemsInView", track.itemsInView);
    await wait(100);

    expect(track.itemsInView).toBeGreaterThan(0);
  });

  test(label("itemsInView ignores zero-sized items"), async () => {
    const track = await trackWithChildren(5);

    const containerWidth = 600;
    const itemHeight = 200;
    // Items 1 and 3 are zero-width — should be skipped, not counted toward fit.
    const widths = [200, 0, 200, 0, 200];

    // @ts-ignore
    track.getBoundingClientRect = () => ({
      width: containerWidth,
      height: itemHeight,
      top: 0,
      left: 0,
      right: containerWidth,
      bottom: itemHeight,
    });

    const items = track.items as HTMLElement[];
    let acc = 0;
    for (let i = 0; i < items.length; i++) {
      const w = widths[i];
      const left = acc;
      acc += w;
      // @ts-ignore
      items[i].getBoundingClientRect = () => ({
        left,
        top: 0,
        width: w,
        height: itemHeight,
        right: left + w,
        bottom: itemHeight,
      });
    }

    // @ts-ignore
    track._width = undefined;
    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;
    // @ts-ignore
    track._itemsInView = undefined;

    // 3 real items of 200px each fit exactly in 600px. The two zero-sized
    // items must not be counted, and must not cause an infinite loop.
    expect(track.itemsInView).toBe(3);
  });

  test(label("itemsInView includes horizontal gaps"), async () => {
    const track = await trackWithChildren(3, { width: 250, itemWidth: 100 });
    const items = track.items as HTMLElement[];

    for (let i = 0; i < items.length; i++) {
      const left = i * 200;
      // @ts-ignore
      items[i].getBoundingClientRect = () => ({
        left,
        top: 0,
        width: 100,
        height: 100,
        right: left + 100,
        bottom: 100,
      });
    }

    track.currentItem = 0;
    // @ts-ignore
    track.updateLayout();

    // Two 100px items alone would fit, but their 100px gap does not.
    expect(track.itemsInView).toBe(1);
  });

  test(label("itemsInView includes vertical gaps"), async () => {
    const track = await trackWithChildren(3, { vertical: true, height: 250 });
    const items = track.items as HTMLElement[];

    for (let i = 0; i < items.length; i++) {
      const top = i * 200;
      // @ts-ignore
      items[i].getBoundingClientRect = () => ({
        left: 0,
        top,
        width: 100,
        height: 100,
        right: 100,
        bottom: top + 100,
      });
    }

    track.currentItem = 0;
    // @ts-ignore
    track.updateLayout();

    expect(track.itemsInView).toBe(1);
  });

  test(label("should snap to the end with overflow auto"), async () => {
    const track = await trackWithChildren(10, {
      snap: true,
      width: "800",
    });

    track.moveTo(track.itemCount - 1, "none");
    await wait(200);

    // should be and end of scroll bounds
    expect(track.target).toBeDefined();
    expect(track.position[0]).toBeCloseTo(track.overflowWidth, -2);
  });

  test(label("should snap to the end with overflow auto with interaction"), async () => {
    const track = await trackWithChildren(10, {
      snap: true,
      width: "800",
    });

    track.moveTo(track.itemCount - 1, "none");
    await wait(200);

    // click on the track once to reset target
    track.dispatchEvent(fakePointer("pointerdown", 100, 100));
    console.info("down");
    await wait(100);
    track.dispatchEvent(fakePointer("pointerup", 100, 100));
    console.info("up");
    await wait(200);

    // should be and end of scroll bounds after one click
    expect(track.position[0]).toBeCloseTo(track.overflowWidth, -2);
  });

  test(label("a single item should snap to the start without overflow"), async () => {
    const track = await trackWithChildren(1, { snap: true, width: 800 });

    track.moveTo(0, "none");
    await wait(200);

    expect(track.position[0]).toBeCloseTo(0);
  });

  test(label("snap to second last item works"), async () => {
    // itemWidth=350 ensures the last two items sum to 700 > 600 (track width), so item 4
    // stays within maxIndex and moveTo doesn't clamp to overflowWidth instead.
    const track = await trackWithChildren(6, { snap: true, width: 600, itemWidth: 350 });

    const secondLastItemIndex = track.itemCount - 2;

    track.moveTo(secondLastItemIndex, "none");
    await wait(200);

    const targetPosition = track.getToItemPosition(secondLastItemIndex);

    expect(track.position[0]).toBe(targetPosition[0]);
  });

  test(label("maxIndex stays within the scroll bounds"), async () => {
    // 6 * 300 = 1800 wide track in a 900 wide viewport, so item 3 is the last item
    // that can be aligned to the start without scrolling past the end.
    const track = await trackWithChildren(6, { snap: true, width: 900, itemWidth: 300 });

    expect(track.overflowWidth).toBe(900);
    expect(track.maxIndex).toBe(3);
    expect(track.getToItemPosition(track.maxIndex)[0]).toBeLessThanOrEqual(
      track.scrollBounds.right + 3,
    );
  });

  test(label("maxIndex is bounded with an empty align attribute"), async () => {
    // anything but "center" aligns items at the start of the track
    const track = await trackWithChildren(6, {
      snap: true,
      width: 900,
      itemWidth: 300,
      align: "",
    });

    expect(track.align).toBe("");
    expect(track.maxIndex).toBe(3);
  });

  test(label("inertia does not snap past the end of the track"), async () => {
    const track = await trackWithChildren(6, {
      snap: true,
      width: 900,
      itemWidth: 300,
      align: "",
    });

    track.moveTo(0, "none");
    await wait(200);

    // fling to the end with a lot of inertia
    track.setTarget(undefined);
    track.startAnimate();
    track.inputForce.x += 800;
    await wait(600);

    expect(track.position[0]).toBeLessThanOrEqual(track.overflowWidth + 1);
    expect(track.position[0]).toBeCloseTo(track.overflowWidth, -1);
  });

  test(label("dont loop to aroung without loop enabled"), async () => {
    const track = await trackWithChildren(10, { snap: true, width: 800 });

    expect(track.loop).toBe(false);

    track.moveTo(4, "none");

    track.moveBy(-5, "none");
    await wait(200);

    expect(track.currentIndex).toBe(0);
  });

  test(label("overflowWidth is stable with fractional track width"), async () => {
    // Regression: when the track has a fractional CSS width (e.g. 315.5px), the old
    // offsetWidth-based measurement rounds to an integer (315 or 316) while items are
    // measured via getBoundingClientRect which returns fractional values. This caused
    // overflowWidth to oscillate between a negative and a large positive value each
    // time the ResizeObserver fired.
    const track = await trackWithChildren(2);

    const trackWidth = 315.5;
    // Two items whose widths sum to more than the track, ensuring real overflow
    const item0Width = 315.828125 / 2;
    const item1Width = 315.828125 / 2;

    // Mock the track's own getBoundingClientRect with the fractional width
    // and offsetWidth with the integer-rounded value (the old bug source)
    Object.defineProperty(track, "offsetWidth", { writable: true });
    // @ts-ignore
    track.offsetWidth = Math.round(trackWidth); // 316 — what the old code used
    // @ts-ignore
    track.getBoundingClientRect = () => ({
      width: trackWidth,
      height: 200,
      top: 0,
      left: 0,
      right: trackWidth,
      bottom: 200,
    });

    const items = track.items as HTMLElement[];
    const rects = [
      { left: 0, top: 0, width: item0Width, height: 200 },
      { left: item0Width, top: 0, width: item1Width, height: 200 },
    ];
    for (let i = 0; i < items.length; i++) {
      const r = rects[i];
      // @ts-ignore
      items[i].getBoundingClientRect = () => ({
        ...r,
        right: r.left + r.width,
        bottom: r.top + r.height,
      });
    }

    // @ts-ignore
    track._width = undefined;
    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;

    const overflow1 = track.overflowWidth;

    // Simulate a second ResizeObserver firing (clears cached values again)
    // @ts-ignore
    track._width = undefined;
    // @ts-ignore
    track._itemRects = undefined;
    // @ts-ignore
    track._itemWidths = undefined;

    const overflow2 = track.overflowWidth;

    // Both reads must agree — no oscillation
    expect(overflow1).toBeCloseTo(overflow2, 5);
    // And it must reflect the real fractional overflow: 315.828125 - 315.5 = 0.328125
    expect(overflow1).toBeCloseTo(315.828125 - trackWidth, 5);
  });

  test(
    label("hasOverflow is false when items match container within subpixel tolerance"),
    async () => {
      // Regression: when the summed item widths equal the container width but differ
      // by a tiny subpixel amount (e.g. 0.5px from getBoundingClientRect rounding),
      // hasOverflow flipped between true/false on every layout, causing a feedback
      // loop between overflowing and not-overflowing states.
      const track = await trackWithChildren(2);

      const trackWidth = 600;
      // Two items whose widths sum to *just barely* more than the container —
      // the kind of sub-pixel drift you get when an item is sized to fill its parent.
      const item0Width = 300.25;
      const item1Width = 300.25;

      // @ts-ignore
      track.getBoundingClientRect = () => ({
        width: trackWidth,
        height: 200,
        top: 0,
        left: 0,
        right: trackWidth,
        bottom: 200,
      });

      const items = track.items as HTMLElement[];
      const rects = [
        { left: 0, top: 0, width: item0Width, height: 200 },
        { left: item0Width, top: 0, width: item1Width, height: 200 },
      ];
      for (let i = 0; i < items.length; i++) {
        const r = rects[i];
        // @ts-ignore
        items[i].getBoundingClientRect = () => ({
          ...r,
          right: r.left + r.width,
          bottom: r.top + r.height,
        });
      }

      // @ts-ignore
      track._width = undefined;
      // @ts-ignore
      track._itemRects = undefined;
      // @ts-ignore
      track._itemWidths = undefined;

      // 600.5 - 600 = 0.5px — not real overflow, just rounding noise.
      expect(track.overflowWidth).toBeCloseTo(0.5, 5);
      expect(track.hasOverflow).toBe(false);
    },
  );

  test(label("loop with snap"), async () => {
    const track = await trackWithChildren(10, { snap: true, width: 800, loop: true });

    // move to first cloned item
    track.moveTo(11);
    await wait(200);

    console.error(track.position);

    expect(track.currentIndex).toBe(1);

    expect(track.loop).toBe(true);
  });

  test(label("getItemAtPosition with gaps"), async () => {
    const track = await trackWithChildren(3, {
      width: 800,
      loop: true,
      itemWidth: 100,
    });

    // fixElementSizes reports left/right as 0, so lay the items out by hand to
    // get a real 20px gap between them
    const gap = 20;
    const itemWidth = 100;
    for (let i = 0; i < 3; i++) {
      const child = track.children[i] as HTMLElement;
      const left = i * (itemWidth + gap);
      // @ts-ignore
      child.getBoundingClientRect = () => ({
        width: itemWidth,
        height: 200,
        top: 0,
        left,
        right: left + itemWidth,
        bottom: 200,
      });
    }

    // @ts-ignore
    track.updateLayout();

    // 3 items and 3 gaps, the last one sitting between the last item and the
    // first clone
    expect(track.trackWidth).toBe(3 * itemWidth + 3 * gap);

    const at = (x: number) => track.getItemAtPosition(new Vec2(x, 0));

    // item 0 [0, 100), gap, item 1 [120, 220), gap, item 2 [240, 340)
    expect(at(0)?.index).toBe(0);
    expect(at(99)?.index).toBe(0);
    expect(at(110)?.index).toBe(1); // inside a gap, belongs to the item after it
    expect(at(130)?.index).toBe(1);
    expect(at(250)?.index).toBe(2);

    // the trailing gap [340, 360) belongs to the first item of the next
    // repetition, it must not resolve to null
    expect(at(350)).not.toBeNull();
    expect(at(350)?.index).toBe(0);
    expect(at(350)?.domIndex).toBe(3);

    // mirrored into negative space: item 2 sits at [-120, -20)
    expect(at(-110)?.index).toBe(2);
    expect(at(-110)?.domIndex).toBe(-1);
    // and the gap in front of the first item is item 0 again
    expect(at(-10)?.index).toBe(0);
    expect(at(-10)?.domIndex).toBe(0);
  });
});

/**
 * Waits for the track to come to rest, so tests do not race the bounce back
 * from an out-of-bounds overshoot.
 */
async function waitForRest(track: TrackElement, from: number[], timeout = 2000) {
  const axis = track.vertical ? 1 : 0;
  for (let waited = 0; waited < timeout; waited += 20) {
    const target = track.target;
    // the fling only registers a frame or two after the pointer events, so an
    // untouched position means it has not started moving yet
    const moved = track.position[axis] !== from[axis];
    const atTarget = target ? Math.abs(track.position[axis] - target[axis]) < 1 : true;
    if (moved && atTarget && Math.abs(track.velocity[axis]) < 0.1) return;
    await wait(20);
  }
}

async function trackWithChildren(
  itemCount = 10,
  attributes: Record<string, string | boolean | number> & { itemWidth?: number } = {},
) {
  await import("../src/index.js");

  const { itemWidth: fixedItemWidth, ...trackAttributes } = attributes;

  const widths = new Array<number>(itemCount)
    .fill(0)
    .map(() => fixedItemWidth ?? Math.floor(random() * 500 + 150));

  const totalSize = widths.reduce((acc, w) => acc + w, 0);
  const width = +(trackAttributes.width || 0) || random() * (totalSize / 4);
  const height = +(trackAttributes.height || 0) || random() * 800;

  console.info("items", widths);

  const div = document.createElement("div");
  const markup = `
    <a-track id="track" class="outline-2 outline-red-500 overflow-visible w-[${width}px] h-[${height}px]" ${Object.entries(
      trackAttributes,
    )
      .map(([key, value]) => `${key}="${value}"`)
      .join(" ")}>
      ${widths.map((w) => `<canvas class="bg-white border-2" width="${w}" height="200"></canvas>`).join("")}
    </a-track>
  `;
  div.innerHTML = markup;

  const track = div.children[0] as TrackElement;
  fixElementSizes(track, width, height);

  // increase animation speed for testing
  track.transitionTime = 100;

  for (let i = 0; i < itemCount; i++) {
    const child = track.children[i] as HTMLCanvasElement;
    fixElementSizes(
      child,
      Number.parseInt(child.getAttribute("width") || "0"),
      Number.parseInt(child.getAttribute("height") || "0"),
    );
  }

  document.body.append(div);

  if (track.vertical) {
    track.position.y = random() * track.overflowHeight;
  } else {
    track.position.x = random() * track.overflowWidth;
  }

  // @ts-ignore
  track.updateLayout();
  // @ts-ignore
  track.onFormat();

  console.info(
    "track",
    "wxh",
    track.width,
    track.height,
    "track wxh",
    track.trackWidth,
    track.trackHeight,
    "position",
    track.position,
  );
  console.error("\n", track.outerHTML);

  return track;
}
