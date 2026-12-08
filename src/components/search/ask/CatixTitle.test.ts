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
  const cat = () =>
    container.querySelector("img")!.parentElement as HTMLElement;

  it("meows for a moment after a click on the cat, not when the pointer only rests on the title", () => {
    act(() =>
      cat().dispatchEvent(new PointerEvent("pointerover", { bubbles: true })),
    );
    expect(title().textContent).toContain("catix");

    act(() => cat().click());
    expect(title().textContent).toContain("MEOW");
    expect(
      container.querySelector('img[src="/catix-cat-happy.svg"]'),
    ).not.toBeNull();

    act(() => vi.advanceTimersByTime(2000));
    expect(title().textContent).toContain("catix");
    expect(container.querySelector('img[src="/catix-cat.svg"]')).not.toBeNull();
  });
});
