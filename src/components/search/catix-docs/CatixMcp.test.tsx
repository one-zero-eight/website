import { messages as ruMessages } from "@/locales/ru.po";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatixMcp } from "./CatixMcp";

const mocks = vi.hoisted(() => ({ showError: vi.fn() }));

vi.mock("@/components/toast", () => ({
  useToast: () => ({ showError: mocks.showError }),
}));
vi.mock("./mcp-apps.mdx", () => ({ default: () => null }));
vi.mock("./mcp-apps.ru.mdx", () => ({ default: () => null }));
vi.mock("./mcp.mdx", () => ({ default: () => null }));
vi.mock("./mcp.ru.mdx", () => ({ default: () => null }));

let root: Root;
let container: HTMLDivElement;
let clipboardDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  if (clipboardDescriptor) {
    Object.defineProperty(navigator, "clipboard", clipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, "clipboard");
  }
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("MCP endpoint copy", () => {
  it("shows a localized error when clipboard access is denied", async () => {
    const i18n = setupI18n({ locale: "ru", messages: { ru: ruMessages } });
    act(() => {
      root.render(
        createElement(I18nProvider, { i18n }, createElement(CatixMcp)),
      );
    });

    const copyButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Скопировать URL",
    )!;
    await act(async () => {
      copyButton.click();
      await Promise.resolve();
    });

    expect(mocks.showError).toHaveBeenCalledWith(
      "Не удалось скопировать адрес MCP",
      "Скопируйте адрес вручную из текста выше.",
    );
    expect(container.textContent).toContain(
      "https://grand-tundra-5389.a.tuna.free/mcp",
    );
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "https://grand-tundra-5389.a.tuna.free/mcp",
    );
  });
});
