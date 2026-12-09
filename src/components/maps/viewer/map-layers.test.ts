import { describe, expect, it } from "vitest";
import { createMapLayers } from "./map-layers.ts";

const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 400 300" width="800" height="600">
  <defs><path id="room-shape" d="M0 0h20v30H0z"/></defs>
  <g id="floor" transform="translate(12 34)">
    <path id="walls" d="M0 0h100v100H0z"/>
    <text id="label" x="10" y="20">Room 101</text>
    <g id="areas" transform="rotate(15)">
      <path id="101" d="M0 0h20v30H0z" style="fill:red;opacity:1"/>
      <g id="102" transform="translate(30 0)"><use href="#room-shape"/></g>
      <path id="unlisted-room" d="M50 0h20v30H50z"/>
    </g>
  </g>
</svg>`;

function parse(svg: string) {
  return new DOMParser().parseFromString(svg, "image/svg+xml");
}

describe("map rendering layers", () => {
  it("keeps all detailed artwork in a vector image, not a bitmap", () => {
    const { imageUrl } = createMapLayers(source, ["101"]);
    expect(imageUrl).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    const image = parse(decodeURIComponent(imageUrl.split(",")[1]));
    expect(image.querySelector("#walls")).not.toBeNull();
    expect(image.querySelector("#label")).toBeNull();
    expect(image.querySelector('[id="101"]')?.getAttribute("style")).toBe(
      "fill:red;opacity:1",
    );
    expect(image.documentElement.getAttribute("text-rendering")).toBe(
      "geometricPrecision",
    );
  });

  it("keeps inline labels, interactive geometry and their coordinate system", () => {
    const { interactionSvg } = createMapLayers(source, ["101", "102"]);
    const overlay = parse(interactionSvg);
    expect(overlay.documentElement.getAttribute("viewBox")).toBe(
      "10 20 400 300",
    );
    expect(overlay.documentElement.getAttribute("width")).toBe("800");
    expect(overlay.querySelector("#floor")?.getAttribute("transform")).toBe(
      "translate(12 34)",
    );
    expect(overlay.querySelector("#areas")?.getAttribute("transform")).toBe(
      "rotate(15)",
    );
    expect(overlay.querySelector("#walls, #unlisted-room")).toBeNull();
    expect(overlay.querySelector("#label")?.textContent).toBe("Room 101");
    expect(overlay.querySelectorAll("#areas > *")).toHaveLength(2);
    expect(overlay.querySelector('[id="101"]')?.getAttribute("d")).toBe(
      "M0 0h20v30H0z",
    );
  });

  it("makes areas transparent but hit-testable without blocking hover or pulse opacity", () => {
    const overlay = parse(createMapLayers(source, ["101"]).interactionSvg);
    const area = overlay.querySelector<SVGElement>('[id="101"]')!;
    expect(area.style.opacity).toBe("0");
    expect(area.style.pointerEvents).toBe("all");
    expect(area.style.getPropertyPriority("opacity")).toBe("");
  });

  it("preserves grouped areas and referenced geometry", () => {
    const overlay = parse(createMapLayers(source, ["102"]).interactionSvg);
    expect(overlay.querySelector('[id="102"] use')?.getAttribute("href")).toBe(
      "#room-shape",
    );
    expect(overlay.querySelector("defs #room-shape")).not.toBeNull();
    expect(overlay.querySelector('[id="102"]')?.getAttribute("transform")).toBe(
      "translate(30 0)",
    );
  });

  it("keeps labels without artwork when no areas are registered", () => {
    const overlay = parse(createMapLayers(source, []).interactionSvg);
    expect(overlay.querySelector("#walls, #areas")).toBeNull();
    expect(overlay.querySelector("#label")?.textContent).toBe("Room 101");
    expect(overlay.documentElement.getAttribute("viewBox")).toBe(
      "10 20 400 300",
    );
  });

  it("reports malformed SVG instead of silently substituting another map", () => {
    expect(() => createMapLayers("<svg><path></svg>", [])).toThrow(
      "Invalid map SVG",
    );
  });
});
