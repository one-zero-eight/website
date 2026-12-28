import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import {
  Weekday,
  type SchemaScheduleConfig,
} from "@/api/schedule-assistant/types.ts";
import { InstructorPicker } from "./InstructorPicker.tsx";

const mocks = vi.hoisted(() => ({
  buildOptions: vi.fn((_options: { dates: string[] }) => [
    { value: "a", label: "Alice" },
    { value: "b", label: "Bob" },
    { value: "c", label: "Carol" },
  ]),
}));
vi.mock("./instructorPickerOptions.ts", () => ({
  buildInstructorPickerOptions: mocks.buildOptions,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeEach(() => mocks.buildOptions.mockClear());

it("toggles co-teachers only on Ctrl-click and replaces them on plain click", async () => {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const previous = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  function Picker() {
    const [value, onChange] = useState<string | string[] | null>("a");
    return createElement(InstructorPicker, {
      config: {} as SchemaScheduleConfig,
      meetings: [],
      meetingIndex: null,
      value,
      onChange,
      weekday: "Tue",
      start: "09:00",
      end: "10:30",
    });
  }
  async function select(label: string, modifiers: MouseEventInit = {}) {
    const button = [...document.querySelectorAll("li button")].find(
      (item) => item.textContent === label,
    )!;
    await act(async () => {
      button.dispatchEvent(
        new MouseEvent("click", { bubbles: true, ...modifiers }),
      );
    });
  }
  try {
    await act(async () =>
      root.render(createElement(I18nProvider, { i18n }, createElement(Picker))),
    );
    const trigger = container.querySelector("button")!;
    await act(async () => trigger.click());
    await select("Bob", { ctrlKey: true });
    expect(trigger.textContent).toBe("AliceBob");
    await select("Carol", { ctrlKey: true });
    expect(trigger.textContent).toBe("AliceBobCarol");
    await select("Alice", { ctrlKey: true });
    expect(trigger.textContent).toBe("BobCarol");
    await select("Bob", { metaKey: true });
    expect(trigger.textContent).toBe("Bob");
    await act(async () => trigger.click());
    await select("Alice");
    expect(trigger.textContent).toBe("Alice");
    expect(document.querySelector("li button")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    HTMLElement.prototype.scrollIntoView = previous;
  }
});

it("checks instructors only on source dates inside the selected session window", async () => {
  const config = {
    term: {
      starting_day: Weekday.MONDAY,
      sections: [],
      periods: [
        {
          id: "main",
          name: "Main",
          name_ru: "Основной",
          ...{ start_date: "2026-09-01", end_date: "2026-09-30" },
        },
      ],
      main_period: "main",
      time_grids: [
        {
          id: "main",
          name: "Main",
          name_ru: "Основная",
          days: [Weekday.TUESDAY],
          time_slots: [],
        },
      ],
      main_time_grid: "main",
    },
    students_groups: [],
  } as unknown as SchemaScheduleConfig;
  const active = { start_date: "2026-09-16", end_date: "2026-09-30" };
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () =>
      root.render(
        createElement(
          I18nProvider,
          { i18n },
          createElement(InstructorPicker, {
            config,
            meetings: [],
            meetingIndex: null,
            value: "",
            weekday: "Tue",
            weeklySlot: {
              weekday: Weekday.TUESDAY,
              start_time: "09:00:00",
              end_time: "10:30:00",
            },
            audienceTokens: [],
            active,
            start: "09:00",
            end: "10:30",
            onChange: vi.fn(),
          }),
        ),
      ),
    );
    expect(mocks.buildOptions).toHaveBeenCalled();
    const options = mocks.buildOptions.mock.lastCall![0] as { dates: string[] };
    expect(options.dates).toEqual(["2026-09-22", "2026-09-29"]);
  } finally {
    await act(async () => root.unmount());
  }
});
