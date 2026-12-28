import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Weekday,
  type SchemaCourseConfig,
  type SchemaScheduleConfig,
} from "@/api/schedule-assistant/types.ts";
import { EditClassModal } from "./EditClassModal.tsx";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
const i18n = setupI18n({ locale: "en", messages: {} });
import { buildMeetingPickerIndex } from "./meetingPickerIndex.ts";
import { activeForPeriod } from "./sessionWindows.ts";
import { buildMeetings } from "./timetableViewerModel.ts";

const mocks = vi.hoisted(() => ({
  courses: [] as SchemaCourseConfig[],
  mutate: vi.fn(),
  showError: vi.fn(),
}));
vi.mock("@/components/schedule-assistant/terms/TermContext.tsx", () => ({
  useTermId: () => "fall-2026",
}));
vi.mock("@/components/schedule-assistant/config/useConfig.tsx", () => ({
  useCoursesQuery: () => ({ data: mocks.courses }),
  useUpdateCourseMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@/components/toast", () => ({
  useToast: () => ({ showError: mocks.showError }),
}));
vi.mock("@/components/common/Modal.tsx", () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./EditClassAudienceModal.tsx", () => ({
  EditClassAudienceModal: () => null,
  EditClassAudienceSummaryRow: () => null,
  EditClassPerGroupModal: () => null,
}));
vi.mock("./SessionSeriesEditor.tsx", () => ({
  SessionSeriesEditor: ({
    active,
  }: {
    active?: { start_date: string; end_date: string } | null;
  }) =>
    createElement("span", {
      "data-template-active": JSON.stringify(active),
    }),
  SessionPlacementToggle: ({
    onChange,
  }: {
    onChange: (placement: "weekly" | "dates_pattern") => void;
  }) =>
    createElement(
      "div",
      null,
      createElement(
        "button",
        { type: "button", onClick: () => onChange("dates_pattern") },
        "To dates",
      ),
      createElement(
        "button",
        { type: "button", onClick: () => onChange("weekly") },
        "To weekly",
      ),
    ),
}));
vi.mock("./EditableSessionEventsEditor.tsx", () => ({
  EditableSessionEventsEditor: ({
    events,
    afterHeader,
  }: {
    events: { date: string }[];
    afterHeader: ReactNode;
  }) =>
    createElement(
      "div",
      { "data-event-dates": events.map((event) => event.date).join(",") },
      afterHeader,
    ),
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
            sessions: ["first", "second"].map((blockId) => ({
              audience: ["G"],
              active: activeForPeriod(blockId),
              weekly_pattern: [
                {
                  weekday: Weekday.TUESDAY,
                  start_time: "09:00:00",
                  end_time: "10:30:00",
                  instructor: ["T1", "T2"],
                  edits: [{ select_week: "2026-10-05", room: "inactive edit" }],
                },
              ],
              dates_pattern: null,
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
async function mount(config: SchemaScheduleConfig) {
  mocks.courses = config.courses!;
  const meetings = buildMeetings(config);
  const meeting = meetings.find(
    (meeting) => meeting.instance_id === "0:0:1:wp:0:2026-09-22",
  )!;
  const container = document.createElement("div");
  const root = createRoot(container);
  await act(async () =>
    root.render(
      createElement(
        I18nProvider,
        { i18n },
        createElement(EditClassModal, {
          open: true,
          onOpenChange: vi.fn(),
          meeting,
          config,
          meetings,
          meetingPickerIndex: buildMeetingPickerIndex(meetings),
        }),
      ),
    ),
  );
  return {
    container,
    click: async (label: string) =>
      act(async () =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === label)!
          .click(),
      ),
    cleanup: async () => act(async () => root.unmount()),
  };
}

describe("EditClassModal session windows", () => {
  it("expands the meeting series within its frozen block window", async () => {
    const config = configFor();
    const editor = await mount(config);
    try {
      expect(editor.container.querySelector("select")).toBeNull();
      expect(
        editor.container
          .querySelector("[data-event-dates]")
          ?.getAttribute("data-event-dates"),
      ).toBe("2026-09-22,2026-09-29");
      expect(
        editor.container
          .querySelector("[data-template-active]")
          ?.getAttribute("data-template-active"),
      ).toBe(JSON.stringify(activeForPeriod("second")));
    } finally {
      await editor.cleanup();
    }
  });

  it("keeps weekly-to-dates and reverse conversions within the selected series window", async () => {
    const config = configFor();
    const editor = await mount(config);
    try {
      await editor.click("To dates");
      expect(
        editor.container
          .querySelector("[data-event-dates]")
          ?.getAttribute("data-event-dates"),
      ).toBe("2026-09-22,2026-09-29");
      await editor.click("To weekly");
      expect(
        editor.container
          .querySelector("[data-event-dates]")
          ?.getAttribute("data-event-dates"),
      ).toBe("2026-09-22,2026-09-29");
      await editor.click("To dates");
      await editor.click("Save");
      const updated = mocks.mutate.mock.lastCall![0].body as SchemaCourseConfig;
      expect(updated.components[0].sessions![1]).toMatchObject({
        active: activeForPeriod("second"),
      });
      expect(updated.components[0].sessions![1].weekly_pattern).toEqual([]);
      expect(
        updated.components[0].sessions![1].dates_pattern?.map(
          (row) => row.instructor,
        ),
      ).toEqual([
        ["T1", "T2"],
        ["T1", "T2"],
      ]);
      expect(
        updated.components[0].sessions![1].dates_pattern?.map(
          (occurrence) => occurrence.date,
        ),
      ).toEqual(["2026-09-22", "2026-09-29"]);
      expect(updated.components[0].sessions![0]).toEqual(
        config.courses![0].components[0].sessions![0],
      );
    } finally {
      await editor.cleanup();
    }
  });
});
