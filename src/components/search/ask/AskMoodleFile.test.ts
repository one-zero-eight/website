import { i18n as appI18n, setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskMoodleFile } from "./AskMoodleFile";

const api = vi.hoisted(() => ({ download: vi.fn(), query: vi.fn() }));
vi.mock("@/api/search", () => ({
  $search: {
    useQuery: (method: string, path: string, options: unknown) => {
      api.query(method, path, options);
      return { refetch: api.download, isFetching: false, error: null };
    },
  },
}));

const sha256 = "ab".repeat(32);

describe("AskMoodleFile", () => {
  let root: Root;
  let container: HTMLDivElement;
  let downloads: string[];

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    appI18n.loadAndActivate({ locale: "en", messages: {} });
    downloads = [];
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:moodle");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => {
      root.render(
        createElement(
          I18nProvider,
          { i18n: setupI18n({ locale: "en", messages: { en: {} } }) },
          createElement(AskMoodleFile, {
            file: { sha256, filename: "Lecture 5.pdf" },
          }),
        ),
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    api.download.mockReset();
    api.query.mockReset();
  });

  const click = () =>
    act(async () =>
      container.querySelector<HTMLButtonElement>("button")!.click(),
    );

  it("downloads the file by its sha256 under its own name", async () => {
    api.download.mockResolvedValueOnce({ data: new Blob(["x"]) });
    await click();
    expect(api.query).toHaveBeenCalledWith(
      "get",
      "/users/my-moodle/files/{sha256}",
      expect.objectContaining({ params: { path: { sha256 } } }),
    );
    expect(downloads).toEqual(["Lecture 5.pdf"]);
  });

  it("shows why the file could not be downloaded", async () => {
    api.download.mockResolvedValueOnce({
      error: {
        httpCode: 404,
        body: { detail: "No such file in your Moodle data" },
      },
    });
    await click();
    expect(container.textContent).toContain("No such file in your Moodle data");
    expect(downloads).toEqual([]);
  });
});
