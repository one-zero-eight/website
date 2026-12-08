import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskSourcesList } from "./AskSources";

const transport = vi.hoisted(() => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  return fetch;
});
vi.mock("@/api/search/links.ts", () => ({
  SEARCH_API_URL: "http://localhost/search",
}));
vi.mock("@/api/helpers/access-token.ts", () => ({
  getMyAccessToken: () => "fixture-token",
  invalidateMyAccessToken: vi.fn(),
}));
vi.mock("@/components/common/AuthWall", () => ({
  RequireAuth: ({ children }: { children: ReactNode }) => children,
}));

const catalogue = {
  verified_groups: ["B26"],
  sources: [
    {
      chat_id: "-1001",
      title: "Private group chat",
      group_codes: ["B26"],
      forum: false,
      default_mode: "store",
      topics: [],
      has_stored_messages: true,
    },
  ],
};

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
}

describe("Sources shared-client lifecycle", () => {
  let root: Root;
  let container: HTMLDivElement;
  let client: QueryClient;
  function mount() {
    act(() =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            I18nProvider,
            { i18n: setupI18n({ locale: "en", messages: { en: {} } }) },
            createElement(AskSourcesList),
          ),
        ),
      ),
    );
  }
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    transport.mockReset().mockImplementation(async (request: Request) => {
      if (request.url.endsWith("/sources/requests")) {
        return Response.json({ verified_groups: ["B26"], requests: [] });
      }
      return Response.json(catalogue);
    });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    client.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  it("fetches on mount with shared auth and never reveals cached sources on remount", async () => {
    mount();
    await settle();
    expect(document.body.textContent).toContain("Private group chat");
    const request = transport.mock.calls[0][0] as Request;
    expect(request.url).toBe("http://localhost/search/sources");
    expect(request.headers.get("authorization")).toBe("Bearer fixture-token");
    expect(transport).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    root = createRoot(container);
    await settle();
    expect(document.body.textContent).not.toContain("Private group chat");
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    let finish!: (response: Response) => void;
    transport.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    mount();
    await settle();
    expect(document.body.textContent).toContain("Loading sources");
    expect(document.body.textContent).not.toContain("Private group chat");
    await act(async () =>
      finish(Response.json({ detail: "unavailable" }, { status: 503 })),
    );
    await settle();
    expect(document.body.textContent).toContain("Could not load sources.");
    expect(document.body.textContent).not.toContain("Private group chat");
    expect(transport).toHaveBeenCalledTimes(2);
  });
});
