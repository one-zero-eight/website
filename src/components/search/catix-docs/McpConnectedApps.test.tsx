import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { McpConnectedApps } from "./McpConnectedApps";

const mocks = vi.hoisted(() => ({
  token: "token" as string | null,
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  showConfirm: vi.fn(),
  showError: vi.fn(),
  showInfo: vi.fn(),
  showSuccess: vi.fn(),
  invalidateQueries: vi.fn(),
  refetch: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@/api/search", () => ({
  $search: {
    useQuery: mocks.useQuery,
    useMutation: mocks.useMutation,
    queryOptions: () => ({ queryKey: ["search", "get", "/mcp-oauth/grants"] }),
  },
}));
vi.mock("@/api/helpers/access-token.ts", () => ({
  useMyAccessToken: () => [mocks.token],
}));
vi.mock("@/components/common/AuthWall.tsx", () => ({
  AuthWall: () => "Sign in required",
}));
vi.mock("@/components/toast", () => ({
  useToast: () => ({
    showConfirm: mocks.showConfirm,
    showError: mocks.showError,
    showInfo: mocks.showInfo,
    showSuccess: mocks.showSuccess,
  }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

const grants = [
  {
    id: "session-1",
    client_id: "https://chatgpt.com/oauth/client.json",
    client_name: "ChatGPT",
    verified_client_host: "chatgpt.com",
    created_at: 1_900_000_000,
    expires_at: 1_950_000_000,
  },
];

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.token = "token";
  mocks.useQuery.mockReturnValue({
    data: grants,
    isPending: false,
    isError: false,
    refetch: mocks.refetch,
  });
  mocks.useMutation.mockReturnValue({ mutate: mocks.mutate, isPending: false });
  mocks.showConfirm.mockResolvedValue(true);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function render() {
  const i18n = setupI18n({ locale: "en", messages: { en: {} } });
  act(() => {
    root.render(
      createElement(I18nProvider, { i18n }, createElement(McpConnectedApps)),
    );
  });
}

describe("connected MCP applications", () => {
  it("lists the signed-in user's clients and requires confirmation before revoking one", async () => {
    mocks.showConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render();
    expect(container.textContent).toContain("ChatGPT");
    expect(container.textContent).toContain("chatgpt.com");
    expect(container.textContent).toContain("Access expires:");

    const disconnect = container.querySelector("button")!;
    await act(async () => disconnect.click());
    expect(mocks.mutate).not.toHaveBeenCalled();
    await act(async () => disconnect.click());
    expect(mocks.showConfirm).toHaveBeenCalledTimes(2);
    expect(mocks.mutate).toHaveBeenCalledWith({
      params: { path: { grant_id: "session-1" } },
    });

    const options = mocks.useMutation.mock.calls[0][2];
    await act(async () => options.onSuccess());
    expect(mocks.showSuccess).toHaveBeenCalledOnce();
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["search", "get", "/mcp-oauth/grants"],
    });
  });

  it("refreshes the grants after a stale revocation returns 404", async () => {
    render();
    await act(async () => container.querySelector("button")!.click());
    expect(mocks.mutate).toHaveBeenCalledOnce();

    const options = mocks.useMutation.mock.calls[0][2];
    await act(async () => options.onError({ httpCode: 404 }));

    expect(mocks.showInfo).toHaveBeenCalledOnce();
    expect(mocks.showError).not.toHaveBeenCalled();
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["search", "get", "/mcp-oauth/grants"],
    });
  });

  it("shows sign-in instead of querying for a guest", () => {
    mocks.token = null;
    render();
    expect(container.textContent).toContain("Sign in required");
    expect(mocks.useQuery).not.toHaveBeenCalled();
  });

  it("shows an empty state and retries a failed request", () => {
    mocks.useQuery.mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch: mocks.refetch,
    });
    render();
    expect(container.textContent).toContain(
      "No MCP applications connected yet.",
    );

    mocks.useQuery.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch: mocks.refetch,
    });
    render();
    expect(container.textContent).toContain(
      "Could not load connected applications.",
    );
    act(() => container.querySelector("button")!.click());
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
