import {
  TermStatus,
  type SchemaTermSummary,
} from "@/api/schedule-assistant/types.ts";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TermGate, useTermContext } from "./TermContext.tsx";
import { readRememberedTermId, rememberTermId } from "./terms.ts";

const mocks = vi.hoisted(() => ({ terms: [] as SchemaTermSummary[] }));
vi.mock("@/api/schedule-assistant", () => ({
  $scheduleAssistant: {
    useQuery: () => ({ data: mocks.terms, isPending: false, isError: false }),
  },
}));

function term(id: string, start: string, end: string): SchemaTermSummary {
  return {
    id,
    name: id,
    status: TermStatus.published,
    semester: { start_date: start, end_date: end },
    teaching_window: { start_date: start, end_date: end },
  };
}

const past = term("spring-2026", "2026-01-12", "2026-05-20");
const current = term("fall-2026", "2026-08-24", "2026-12-27");
const future = term("spring-2027", "2027-01-12", "2027-05-20");

function TermChoices() {
  const { term, terms, selectTerm } = useTermContext();
  return createElement(
    "div",
    null,
    createElement("output", null, term.id),
    ...terms.map((candidate) =>
      createElement(
        "button",
        {
          key: candidate.id,
          type: "button",
          onClick: () => selectTerm(candidate.id),
        },
        candidate.id,
      ),
    ),
  );
}

function TermPage({ initialTermId }: { initialTermId?: string }) {
  const [urlTermId, setUrlTermId] = useState(initialTermId);
  return createElement(TermGate, {
    urlTermId,
    onSelectTerm: setUrlTermId,
    emptyState: "No terms",
    notFoundMessage: "Term not found",
    selectDefaultLabel: "Default term",
    children: createElement(TermChoices),
  });
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 14, 12));
  localStorage.clear();
  mocks.terms = [past, current, future];
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});

describe("term selection persistence", () => {
  it.each([past, future])(
    "restores $id after the page is remounted without a URL term",
    async (selected) => {
      await act(async () => root.render(createElement(TermPage)));
      expect(container.querySelector("output")?.textContent).toBe(current.id);
      const choice = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === selected.id,
      );
      if (!choice) throw new Error(`Missing term choice: ${selected.id}`);
      await act(async () => choice.click());
      expect(container.querySelector("output")?.textContent).toBe(selected.id);
      expect(readRememberedTermId()).toBe(selected.id);

      await act(async () => root.unmount());
      root = createRoot(container);
      mocks.terms = [...mocks.terms];
      await act(async () => root.render(createElement(TermPage)));
      expect(container.querySelector("output")?.textContent).toBe(selected.id);
    },
  );

  it("opens an explicit URL term ahead of the remembered choice", async () => {
    rememberTermId(future.id);
    await act(async () =>
      root.render(createElement(TermPage, { initialTermId: past.id })),
    );
    expect(container.querySelector("output")?.textContent).toBe(past.id);
  });

  it("uses the current term when the saved choice was deleted or is unavailable", async () => {
    rememberTermId("deleted-term");
    await act(async () => root.render(createElement(TermPage)));
    expect(container.querySelector("output")?.textContent).toBe(current.id);
  });
});
