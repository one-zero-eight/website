import type { mapsTypes } from "@/api/maps";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapViewer } from "./MapViewer.tsx";

const mocks = vi.hoisted(() => ({
  svg: "",
  width: 800,
  height: 600,
  popupOpen: false,
  popupElement: null as Element | null,
  setPopupOpen: null as ((open: boolean) => void) | null,
  resize: null as (() => void) | null,
}));
vi.mock("@/api/maps/map-image.ts", () => ({
  useMapImage: () => ({ data: { data: mocks.svg } }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/components/maps/viewer/DetailsPopup.tsx", () => ({
  DetailsPopup: ({
    elementRef,
    isOpen,
    setIsOpen,
  }: {
    elementRef: Element | null;
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
  }) => {
    mocks.popupElement = elementRef;
    mocks.popupOpen = isOpen;
    mocks.setPopupOpen = setIsOpen;
    return null;
  },
}));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1800" viewBox="0 0 400 300">
  <rect id="room" width="100" height="100"/>
  <text id="room-label" x="10" y="30">Room label</text>
</svg>`;
const scene: mapsTypes.SchemaScene = {
  scene_id: "floor",
  title: "Floor",
  ru_title: "Этаж",
  svg_file: "floor.svg",
  geo_reference: null,
  areas: [
    {
      svg_polygon_id: "room",
      title: "Room",
      ru_title: null,
      legend_id: null,
      description: null,
      people: [],
      prioritized: false,
      room_booking_id: null,
      scene_pointer: null,
    },
  ],
};

let container: HTMLDivElement;
let root: Root;

async function render(nextScene = scene) {
  await act(async () =>
    root.render(
      createElement(MapViewer, { scene: nextScene, highlightAreas: [] }),
    ),
  );
}

async function clickRoom() {
  const room = container.querySelector('[id="room"]')!;
  await act(async () => {
    room.dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        clientX: 500,
        clientY: 350,
      }),
    );
    window.dispatchEvent(
      new MouseEvent("mouseup", { clientX: 500, clientY: 350 }),
    );
  });
  return room;
}

function cameraMatrix() {
  const camera = container.querySelector("div > svg > g")!;
  return camera.getAttribute("transform")!.slice(7, -1).split(",").map(Number);
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.svg = svg;
  mocks.width = 800;
  mocks.height = 600;
  mocks.popupElement = null;
  mocks.popupOpen = false;
  mocks.resize = null;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        mocks.resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(100, 50, mocks.width, mocks.height),
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("inline map rendering", () => {
  it("keeps vector text in the page and fits the plan to the viewport", async () => {
    await render();
    expect(container.querySelector("img")).toBeNull();
    const artwork = container.querySelector("image")!;
    expect(artwork.getAttribute("href")).toMatch(/^data:image\/svg\+xml/);
    expect(artwork.getAttribute("width")).toBe("800");
    expect(artwork.getAttribute("height")).toBe("600");
    expect(container.querySelector('[id="room-label"]')?.textContent).toBe(
      "Room label",
    );
    const viewport = container.querySelector("div > svg")!;
    const plan = container.querySelector("g > svg")!;
    expect(viewport.getAttribute("viewBox")).toBe("0 0 800 600");
    expect(plan.getAttribute("width")).toBe("800");
    expect(plan.getAttribute("height")).toBe("600");
    expect(plan.getAttribute("viewBox")).toBe("0 0 400 300");
  });

  it("keeps the clicked room connected across popup and parent rerenders", async () => {
    await render();
    const room = await clickRoom();
    expect(mocks.popupOpen).toBe(true);
    expect(mocks.popupElement).toBe(room);
    expect(room.isConnected).toBe(true);
    expect(container.querySelector('[id="room"]')).toBe(room);

    await act(async () => mocks.setPopupOpen?.(false));
    await render({ ...scene, title: "Renamed floor" });
    expect(room.isConnected).toBe(true);
    expect(container.querySelector('[id="room"]')).toBe(room);
  });

  it("drops an old popup reference when the scene and SVG source change", async () => {
    await render();
    const oldRoom = await clickRoom();
    mocks.svg = svg.replace("Room label", "Another floor");
    await render({ ...scene, scene_id: "another", svg_file: "another.svg" });
    expect(oldRoom.isConnected).toBe(false);
    expect(mocks.popupOpen).toBe(false);
    expect(mocks.popupElement).toBeNull();
    expect(container.querySelector('[id="room-label"]')?.textContent).toBe(
      "Another floor",
    );
  });

  it("clears the popup if refreshed area metadata replaces its overlay", async () => {
    await render();
    const oldRoom = await clickRoom();
    await render({
      ...scene,
      areas: scene.areas?.map((area) => ({ ...area })),
    });
    expect(oldRoom.isConnected).toBe(false);
    expect(mocks.popupOpen).toBe(false);
    expect(mocks.popupElement).toBeNull();
    expect(container.querySelector("g > svg")?.getAttribute("width")).toBe(
      "800",
    );
    expect(container.querySelector("image")?.getAttribute("width")).toBe("800");
  });

  it("fits the location overlay to the same viewport and zoom", async () => {
    await act(async () =>
      root.render(
        createElement(MapViewer, {
          scene,
          highlightAreas: [],
          userLocation: { x: 100, y: 200, heading: null, visible: false },
        }),
      ),
    );
    const overlay = container.querySelector("g > svg.pointer-events-none")!;
    expect(overlay.getAttribute("width")).toBe("800");
    expect(overlay.getAttribute("height")).toBe("600");
    expect(overlay.getAttribute("style")).toContain("--map-zoom: 1");
    mocks.width = 1200;
    mocks.height = 700;
    await act(async () => mocks.resize?.());
    expect(overlay.getAttribute("width")).toBe("1200");
    expect(overlay.getAttribute("height")).toBe("700");
  });

  it("resizes the SVG viewport without replacing room elements", async () => {
    await render();
    const room = await clickRoom();
    mocks.width = 1200;
    mocks.height = 700;
    await act(async () => mocks.resize?.());
    expect(container.querySelector("div > svg")?.getAttribute("viewBox")).toBe(
      "0 0 1200 700",
    );
    expect(container.querySelector("g > svg")?.getAttribute("width")).toBe(
      "1200",
    );
    expect(container.querySelector("image")?.getAttribute("width")).toBe(
      "1200",
    );
    expect(container.querySelector("image")?.getAttribute("height")).toBe(
      "700",
    );
    expect(room.isConnected).toBe(true);
    expect(container.querySelector('[id="room"]')).toBe(room);
  });

  it("batches wheel events and keeps the point under the pointer fixed", async () => {
    await render();
    let nextFrame: FrameRequestCallback | undefined;
    const requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        nextFrame = callback;
        return 123;
      });
    const viewport = container.querySelector("div > svg")!;
    await act(async () => {
      for (let index = 0; index < 3; index++) {
        viewport.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            clientX: 500,
            clientY: 350,
            deltaY: -100,
          }),
        );
      }
    });
    expect(requestFrame).toHaveBeenCalledTimes(1);
    await act(async () => nextFrame!(0));
    const [a, b, c, d, x, y] = cameraMatrix();
    expect(a).toBeCloseTo(1.001 ** 300);
    expect(b).toBe(0);
    expect(c).toBe(0);
    expect(d).toBe(a);
    expect(a * 400 + x).toBeCloseTo(400);
    expect(d * 300 + y).toBeCloseTo(300);
  });

  it("rotates vector coordinates around the current view centre", async () => {
    await render();
    let nextFrame: FrameRequestCallback | undefined;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      nextFrame = callback;
      return 123;
    });
    const viewport = container.querySelector("div > svg")!;
    await act(async () => {
      viewport.dispatchEvent(
        new MouseEvent("mousedown", {
          bubbles: true,
          button: 2,
          clientX: 500,
          clientY: 350,
        }),
      );
      window.dispatchEvent(
        new MouseEvent("mousemove", { clientX: 612.5, clientY: 350 }),
      );
      window.dispatchEvent(new MouseEvent("mouseup", { button: 2 }));
      nextFrame!(0);
    });
    const [a, b, c, d, x, y] = cameraMatrix();
    expect(a).toBeCloseTo(Math.SQRT1_2);
    expect(b).toBeCloseTo(Math.SQRT1_2);
    expect(c).toBeCloseTo(-Math.SQRT1_2);
    expect(d).toBeCloseTo(Math.SQRT1_2);
    expect(a * 400 + c * 300 + x).toBeCloseTo(400);
    expect(b * 400 + d * 300 + y).toBeCloseTo(300);
  });
});
