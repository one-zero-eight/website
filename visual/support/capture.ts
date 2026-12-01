import type { Locator, Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import type { InflightTracker } from "./network.ts";

/** Tallest screenshot, in CSS pixels: endless lists should not blow up the files. */
export const MAX_HEIGHT = 6000;

const QUIET_MS = 300;
const READY_TIMEOUT_MS = 15_000;

/** Elements that mean "still loading". */
const LOADING_SELECTOR = ".skeleton, .loading";

async function waitFor(
  condition: () => Promise<boolean> | boolean,
  timeoutMs: number,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await condition()) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
}

/**
 * Waits until the page has settled: no requests in flight, no loading
 * indicators, fonts and images loaded. Returns the problems it gave up on.
 */
export async function waitForReady(page: Page, inflight: InflightTracker) {
  const problems: string[] = [];
  await page.waitForLoadState("load");

  const settle = async () => {
    const quiet = await waitFor(
      () => inflight.quietFor >= QUIET_MS,
      READY_TIMEOUT_MS,
    );
    if (!quiet) {
      problems.push(
        `Requests did not finish: ${inflight.pending().join(", ")}`,
      );
    }

    const loaded = await waitFor(
      () =>
        page.evaluate(
          (selector) =>
            [...document.querySelectorAll<HTMLElement>(selector)].every(
              (element) => element.offsetParent === null,
            ),
          LOADING_SELECTOR,
        ),
      READY_TIMEOUT_MS,
    );
    if (!loaded) problems.push("Loading indicators are still visible");
  };

  await settle();
  // Loaded data may trigger more requests (dependent queries, lazy chunks).
  await settle();

  const mediaLoaded = await page.evaluate(async (timeoutMs) => {
    const loaded = Promise.all([
      document.fonts.ready,
      // Lazy images outside the viewport never load: they are not awaited
      ...[...document.images]
        .filter((image) => !image.complete && image.loading !== "lazy")
        .map(
          (image) =>
            new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
            }),
        ),
    ]).then(() => true);
    const timeout = new Promise<boolean>((resolve) =>
      setTimeout(() => resolve(false), timeoutMs),
    );
    const result = await Promise.race([loaded, timeout]);
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    return result;
  }, READY_TIMEOUT_MS);
  if (!mediaLoaded) problems.push("Fonts or images did not load");
  return [...new Set(problems)];
}

/**
 * The app scrolls inside its own containers, not the document, so a regular
 * full-page screenshot shows only the viewport. Grow the viewport until the
 * largest scroll container fits, then capture it.
 */
export async function captureFullHeight(
  page: Page,
  inflight: InflightTracker,
  path: string,
  mask: Locator[],
) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("The page has no viewport");

  let height = viewport.height;
  for (let attempt = 0; attempt < 4; attempt++) {
    const overflow = await page.evaluate(() => {
      let maxOverflow =
        document.documentElement.scrollHeight - window.innerHeight;
      for (const element of document.querySelectorAll<HTMLElement>("body *")) {
        if (element.clientHeight < window.innerHeight / 3) continue;
        const { overflowY } = getComputedStyle(element);
        if (overflowY !== "auto" && overflowY !== "scroll") continue;
        maxOverflow = Math.max(
          maxOverflow,
          element.scrollHeight - element.clientHeight,
        );
      }
      return maxOverflow;
    });
    if (overflow <= 1 || height >= MAX_HEIGHT) break;
    height = Math.min(MAX_HEIGHT, height + overflow);
    await page.setViewportSize({ width: viewport.width, height });
    // Resizing may lazily render more content.
    await waitFor(() => inflight.quietFor >= QUIET_MS, READY_TIMEOUT_MS);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  }

  // Like toHaveScreenshot: the page is stable when two screenshots in a row match
  const take = () =>
    page.screenshot({
      animations: "disabled",
      caret: "hide",
      scale: "css",
      mask,
      maskColor: "#ff00ff",
    });
  let previous = await take();
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await take();
    if (current.equals(previous)) {
      writeFileSync(path, current);
      return { stable: true };
    }
    previous = current;
    await page.waitForTimeout(300);
  }
  writeFileSync(path, previous);
  return { stable: false };
}
