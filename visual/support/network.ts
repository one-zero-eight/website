import type { BrowserContext, Page, Request, Route } from "@playwright/test";
import { getResponse, type RequestHandler } from "msw";
import { createHash } from "node:crypto";

export type NetworkReport = {
  /** Requests to other hosts that no mock answered. They were blocked. */
  unmocked: string[];
};

/** A deterministic picture for every external image URL. */
function placeholderImage(url: string) {
  const hash = createHash("sha256").update(url).digest();
  const hue = hash[0] * 1.4;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue} 70% 65%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360} 70% 45%)"/>
</linearGradient></defs><rect width="400" height="300" fill="url(#g)"/>
<circle cx="200" cy="150" r="${40 + (hash[1] % 60)}" fill="rgba(255,255,255,.35)"/></svg>`;
  return { status: 200, contentType: "image/svg+xml", body: svg };
}

async function mockedResponse(handlers: RequestHandler[], request: Request) {
  const method = request.method();
  const body =
    method === "GET" || method === "HEAD"
      ? undefined
      : request.postDataBuffer();
  const response = await getResponse(
    handlers,
    new globalThis.Request(request.url(), {
      method,
      headers: await request.allHeaders(),
      body: body ? new Uint8Array(body) : undefined,
    }),
  );
  if (!response) return null;
  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: Buffer.from(await response.arrayBuffer()),
  };
}

/**
 * All traffic of the browser context goes through here. The app comes from the
 * local server, the mocks answer the API calls, everything else is replaced
 * with placeholders or blocked and reported: the tests never reach real hosts.
 */
export async function enableNetwork(
  context: BrowserContext,
  handlers: RequestHandler[],
): Promise<NetworkReport> {
  const report: NetworkReport = { unmocked: [] };

  async function handle(route: Route, request: Request) {
    const url = new URL(request.url());
    const mocked = await mockedResponse(handlers, request);
    if (mocked) return route.fulfill(mocked);

    if (request.resourceType() === "image") {
      return route.fulfill(placeholderImage(request.url()));
    }
    // Embedded third-party pages (forms, documents, videos)
    if (
      request.resourceType() === "document" &&
      request.frame().parentFrame()
    ) {
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<body style="margin:0;display:grid;place-items:center;height:100vh;background:#eee;font:16px sans-serif;color:#666">${url.host}</body>`,
      });
    }
    // Third-party scripts of embeds and videos: their content is not ours
    if (
      request.resourceType() === "media" ||
      request.resourceType() === "script"
    ) {
      return route.fulfill({ status: 404 });
    }

    report.unmocked.push(`${request.method()} ${url.origin}${url.pathname}`);
    return route.abort("blockedbyclient");
  }

  // The app's own files are not routed: passing every request through the
  // test process would make loading pages several times slower
  await context.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/])/, handle);
  return report;
}

/** Counts requests that have not finished yet. */
export function trackInflight(page: Page) {
  const inflight = new Set<Request>();
  let lastChange = Date.now();
  const add = (request: Request) => {
    inflight.add(request);
    lastChange = Date.now();
  };
  const remove = (request: Request) => {
    inflight.delete(request);
    lastChange = Date.now();
  };
  page.on("request", add);
  page.on("requestfinished", remove);
  page.on("requestfailed", remove);
  return {
    get count() {
      return inflight.size;
    },
    get quietFor() {
      return inflight.size > 0 ? 0 : Date.now() - lastChange;
    },
    pending() {
      return [...inflight].map((request) => request.url());
    },
  };
}

export type InflightTracker = ReturnType<typeof trackInflight>;
