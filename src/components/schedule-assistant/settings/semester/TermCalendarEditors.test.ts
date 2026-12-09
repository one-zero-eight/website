import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Weekday,
  type SchemaTermConfig,
} from "@/api/schedule-assistant/types.ts";
import { TermPeriodsEditor } from "./TermPeriodsEditor.tsx";
import { TermTimeGridsEditor } from "./TermTimeGridsEditor.tsx";

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), setFieldDirty: vi.fn() }));
const term: SchemaTermConfig = {
  name: "Fall 2026",
  starting_day: Weekday.MONDAY,
  periods: [
    {
      id: "main",
      name: "Main",
      start_date: "2026-08-24",
      end_date: "2026-12-27",
    },
    {
      id: "block_2",
      name: "Block 2",
      start_date: "2026-10-26",
      end_date: "2026-12-27",
    },
    {
      id: "mfai",
      name: "MFAI",
      start_date: "2026-09-01",
      end_date: "2027-01-25",
    },
  ],
  main_period: "main",
  time_grids: [
    {
      id: "main",
      name: "Main",
      days: [Weekday.MONDAY],
      time_slots: [{ start_time: "09:00:00", end_time: "10:30:00" }],
    },
    {
      id: "mfai",
      name: "MFAI",
      days: [Weekday.FRIDAY],
      time_slots: [{ start_time: "09:30:00", end_time: "11:00:00" }],
    },
  ],
  main_time_grid: "main",
  sections: [
    {
      code: "core",
      name: "Core",
      programs: [
        {
          code: "MFAI",
          name: "MFAI",
          period: "mfai",
          time_grid: "mfai",
          groups: [],
          tracks: [],
        },
      ],
    },
  ],
};

vi.mock("@/components/schedule-assistant/config/useConfig.tsx", () => ({
  useConfig: () => ({
    config: {
      term,
      courses: [
        {
          name: "Math",
          components: [
            { tag: "lec", sessions: [{ active: { period: "block_2" } }] },
          ],
        },
      ],
    },
  }),
  useSemesterSettings: () => ({ term }),
  useUpdateTermMutation: () => ({
    mutate: mocks.mutate,
    isPending: false,
    error: null,
    reset: vi.fn(),
  }),
  formatTermTimeSlots: (slots: { start_time: string; end_time: string }[]) =>
    slots
      .map(
        (slot) => `${slot.start_time.slice(0, 5)}-${slot.end_time.slice(0, 5)}`,
      )
      .join("\n"),
  parseTermTimeSlotsText: (text: string) =>
    text.split("\n").map((line) => {
      const [start, end] = line.split("-");
      return { start_time: `${start}:00`, end_time: `${end}:00` };
    }),
}));
vi.mock("@/components/schedule-assistant/terms/TermContext.tsx", () => ({
  useTermId: () => "fall-2026",
}));
vi.mock(
  "@/components/schedule-assistant/settings/settingsSaveStatus.tsx",
  () => ({
    useSettingsSaveStatusContext: () => ({
      setFieldDirty: mocks.setFieldDirty,
    }),
  }),
);
vi.mock("@/components/schedule-assistant/DateInput.tsx", () => ({
  DateInput: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) =>
    createElement("input", {
      value,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        onChange(event.target.value),
    }),
}));

let container: HTMLDivElement;
let root: Root;
function button(text: string) {
  const found = [...container.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!found) throw new Error(`Missing button: ${text}`);
  return found;
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.mutate.mockReset();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
});

describe("term calendar editors", () => {
  it("keeps the main period first and protects program and session references", async () => {
    await act(async () => root.render(createElement(TermPeriodsEditor)));
    expect(container.querySelector("input")?.value).toBe("Main");
    expect(
      [...container.querySelectorAll("button")]
        .filter((candidate) => candidate.textContent === "Удалить")
        .every((candidate) => candidate.disabled),
    ).toBe(true);
    expect(container.textContent).toContain("серии курсов: Math");
    expect(container.textContent).toContain("программы: MFAI");
  });

  it("keeps new periods local until save and persists the main reference", async () => {
    await act(async () => root.render(createElement(TermPeriodsEditor)));
    await act(async () => button("Добавить период").click());
    expect(mocks.mutate).not.toHaveBeenCalled();
    await act(async () => button("Сохранить периоды").click());
    const request = mocks.mutate.mock.calls[0][0];
    expect(request.params.path.term_id).toBe("fall-2026");
    expect(request.body.main_period).toBe("main");
    expect(request.body.periods).toHaveLength(4);
    expect(request.body.periods[2].end_date).toBe("2027-01-25");
  });

  it("edits teaching days inside each grid and saves no term-level days or slots", async () => {
    await act(async () => root.render(createElement(TermTimeGridsEditor)));
    const saturday = [...container.querySelectorAll("button")].filter(
      (candidate) => candidate.textContent === "Сб",
    )[1];
    await act(async () => saturday.click());
    expect(mocks.mutate).not.toHaveBeenCalled();
    await act(async () => button("Сохранить сетки").click());
    const saved = mocks.mutate.mock.calls[0][0].body;
    expect(saved.time_grids[0].days).toEqual([Weekday.MONDAY]);
    expect(saved.time_grids[1].days).toEqual([
      Weekday.FRIDAY,
      Weekday.SATURDAY,
    ]);
    expect(saved.main_time_grid).toBe("main");
    expect(saved).not.toHaveProperty("days");
    expect(saved).not.toHaveProperty("time_slots");
    expect(saved).not.toHaveProperty("blocks");
  });
});
