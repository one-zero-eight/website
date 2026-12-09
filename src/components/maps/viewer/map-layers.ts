/** Keep artwork in an SVG image, but render labels and hit areas in the page. */
export function createMapLayers(svgSource: string, areaIds: readonly string[]) {
  const document = new DOMParser().parseFromString(svgSource, "image/svg+xml");
  if (document.querySelector("parsererror")) {
    throw new Error("Invalid map SVG");
  }

  const svg = document.documentElement;
  svg.setAttribute("text-rendering", "geometricPrecision");
  const serializer = new XMLSerializer();
  const artwork = svg.cloneNode(true) as Element;
  for (const text of artwork.querySelectorAll("text")) text.remove();
  const imageUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serializer.serializeToString(artwork))}`;
  const interactiveIds = new Set(areaIds);

  function keepInteractiveElements(element: Element): boolean {
    if (element.localName === "text") return true;
    if (interactiveIds.has(element.id)) {
      // Keep the area's own geometry and any children. CSS hover/pulse rules
      // reveal it; otherwise only the background image should be visible.
      element.setAttribute(
        "style",
        `${element.getAttribute("style") ?? ""};opacity:0;pointer-events:all`,
      );
      return true;
    }
    // References and embedded styling may be needed by retained shapes.
    if (element.localName === "defs" || element.localName === "style") {
      return true;
    }

    let hasInteractiveChildren = false;
    for (const child of Array.from(element.children)) {
      if (keepInteractiveElements(child)) {
        hasInteractiveChildren = true;
      } else {
        child.remove();
      }
    }
    return hasInteractiveChildren;
  }

  // Keep the root viewBox and ancestor transforms so both layers line up,
  // including maps whose coordinate system differs from university floors.
  keepInteractiveElements(svg);
  return { imageUrl, interactionSvg: serializer.serializeToString(svg) };
}
