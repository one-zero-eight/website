import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatixTitle } from "./CatixTitle";

describe("CatixTitle", () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root.render(createElement(CatixTitle)));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const title = () => container.firstElementChild as HTMLElement;
  const point = (type: "pointerover" | "pointerout") =>
    act(() => title().dispatchEvent(new PointerEvent(type, { bubbles: true })));

  it("meows only after the pointer has stayed on the name", () => {
    expect(container.querySelector("button")).toBeNull();
    point("pointerover");
    act(() => vi.advanceTimersByTime(1000));
    expect(title().textContent).toContain("catix");

    act(() => vi.advanceTimersByTime(600));
    expect(title().textContent).toContain("MEOW");
    expect(
      container.querySelector('img[src="/catix-cat-happy.svg"]'),
    ).not.toBeNull();
  });

  it("does not meow when the pointer leaves early, and goes back to the name after a meow", () => {
    point("pointerover");
    act(() => vi.advanceTimersByTime(1000));
    point("pointerout");
    act(() => vi.advanceTimersByTime(2000));
    expect(title().textContent).toContain("catix");

    point("pointerover");
    act(() => vi.advanceTimersByTime(1500));
    expect(title().textContent).toContain("MEOW");
    point("pointerout");
    expect(title().textContent).toContain("catix");
  });
});
