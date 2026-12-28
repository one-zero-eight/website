import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import {
  Weekday,
  type SchemaCourseConfig,
  type SchemaScheduleConfig,
} from "@/api/schedule-assistant/types.ts";
import { CreateClassModal } from "./CreateClassModal.tsx";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
const i18n = setupI18n({ locale: "en", messages: {} });
import { buildMeetingPickerIndex } from "./meetingPickerIndex.ts";
import { activeForPeriod } from "./sessionWindows.ts";
import { buildMeetings } from "./timetableViewerModel.ts";

const mocks = vi.hoisted(() => ({
  courses: [] as SchemaCourseConfig[],
  placement: vi.fn(() => ({
    data: {
      Math: [{ status: "covered", placed: 1, required: 1, by_group: {} }],
    },
  })),
  mutate: vi.fn(),
  showError: vi.fn(),
}));
vi.mock("@/components/schedule-assistant/terms/TermContext.tsx", () => ({
  useTermId: () => "fall-2026",
}));
vi.mock("@/components/schedule-assistant/config/useConfig.tsx", () => ({
  useCoursesQuery: () => ({ data: mocks.courses }),
  usePlacementStatus: mocks.placement,
  useUpdateCourseMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@/components/toast", () => ({
  useToast: () => ({ showError: mocks.showError }),
}));
vi.mock("@/components/common/Modal.tsx", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/common/SelectDropdown.tsx", () => ({
  SelectDropdown: () => null,
}));
vi.mock("./EditClassAudienceModal.tsx", () => ({
  EditClassAudienceModal: () => null,
  EditClassAudienceSummaryRow: () => null,
  EditClassPerGroupModal: () => null,
}));
vi.mock("./SessionSeriesEditor.tsx", () => ({
  SessionSeriesEditor: ({
    active,
    weeklySlots,
    lockedRowCount,
  }: {
    active: unknown;
    weeklySlots: unknown[];
    lockedRowCount: number;
  }) =>
    createElement("div", {
      "data-active": JSON.stringify(active),
      "data-row-count": weeklySlots.length,
      "data-locked-count": lockedRowCount,
    }),
}));

const first = { start_date: "2026-09-01", end_date: "2026-09-15" };
const second = { start_date: "2026-09-16", end_date: "2026-09-30" };
function configFor(): SchemaScheduleConfig {
  return {
    term: {
      starting_day: Weekday.MONDAY,
      sections: [],
      periods: [
        {
          id: "main",
          name: "Main",
          name_ru: "Основной",
          ...{ start_date: first.start_date, end_date: second.end_date },
        },
        ...[
          { id: "first", name: "First", ...first },
          { id: "second", name: "Second", ...second },
        ],
      ],
      main_period: "main",
      time_grids: [
        {
          id: "main",
          name: "Main",
          name_ru: "Основная",
          days: Object.values(Weekday),
          time_slots: [],
        },
      ],
      main_time_grid: "main",
    },
    students_groups: [{ code: "G" }],
    rooms: [],
    instructors: [],
    courses: [
      {
        name: "Math",
        section_code: "core",
        components: [
          {
            tag: "lec",
            audience: ["G"],
            per_group: false,
            instructor_pool: [],
            sessions: [first, second].map((_, index) => ({
              audience: ["G"],
              active: activeForPeriod(index === 0 ? "first" : "second"),
              weekly_pattern: [
                {
                  weekday: Weekday.TUESDAY,
                  start_time: "09:00:00",
                  end_time: "10:30:00",
                  room: `block-${index + 1}`,
                },
              ],
            })),
          },
        ],
      },
    ],
  } as unknown as SchemaScheduleConfig;
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => {
  mocks.mutate.mockReset();
  mocks.showError.mockReset();
});

it("creates inside the default block without leaking same-audience sibling rows", async () => {
  const config = configFor();
  mocks.courses = config.courses!;
  const original = structuredClone(mocks.courses[0]);
  const meetings = buildMeetings(config);
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () =>
      root.render(
        createElement(
          I18nProvider,
          { i18n },
          createElement(CreateClassModal, {
            open: true,
            onOpenChange: vi.fn(),
            config,
            meetings,
            meetingPickerIndex: buildMeetingPickerIndex(meetings),
            layoutMode: "groups",
            cellContext: {
              weekday: "Tue",
              time: "11:00",
              date: "2026-09-22",
              groupId: "G",
            },
            preset: { courseIdx: 0, componentIdx: 0, audience: ["G"] },
            defaultBlockId: "second",
          }),
        ),
      ),
    );
    const editor = container.querySelector("[data-active]")!;
    expect(mocks.placement).toHaveBeenCalledWith(second, true);
    expect(editor.getAttribute("data-active")).toBe(
      JSON.stringify(activeForPeriod("second")),
    );
    expect(editor.getAttribute("data-row-count")).toBe("3");
    expect(editor.getAttribute("data-locked-count")).toBe("1");
    await act(async () =>
      [...container.querySelectorAll("button")]
        .find((button) => button.textContent === "Add")!
        .click(),
    );
    expect(mocks.showError).not.toHaveBeenCalled();
    expect(mocks.mutate).toHaveBeenCalledOnce();
    const updated = mocks.mutate.mock.lastCall![0].body as SchemaCourseConfig;
    expect(updated.components[0].sessions).toHaveLength(2);
    expect(updated.components[0].sessions![0]).toEqual(
      original.components[0].sessions![0],
    );
    expect(updated.components[0].sessions![1]).toMatchObject({
      active: activeForPeriod("second"),
    });
    expect(updated.components[0].sessions![1].weekly_pattern).toHaveLength(2);
    expect(
      updated.components[0].sessions![1].weekly_pattern?.map(
        (slot) => slot.room,
      ),
    ).not.toContain("block-1");
    expect(mocks.courses[0]).toEqual(original);
    expect(container.querySelector("select")).toBeNull();
  } finally {
    await act(async () => root.unmount());
  }
});
