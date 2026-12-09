import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Weekday } from "@/api/schedule-assistant/types.ts";
import { MeetingDetailPanel } from "./MeetingDetailPanel.tsx";
import type { TimetableViewConfig } from "./timetableViewTypes.ts";
import type { Meeting } from "./timetableViewerModel.ts";

const config: TimetableViewConfig = {
  term: {
    name: "Fall",
    starting_day: Weekday.MONDAY,
    sections: [],
    periods: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основной",
        ...{ start_date: "2026-09-01", end_date: "2026-12-31" },
      },
    ],
    main_period: "main",
    time_grids: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основная",
        days: [Weekday.MONDAY],
        time_slots: [],
      },
    ],
    main_time_grid: "main",
  },
  courses: [
    {
      name: "Math",
      section_code: "core",
      moodle_url: "https://moodle.example/course/1",
      instructors: [],
      components: [{ tag: "lec", audience: [], sessions: [] }],
    },
  ],
  instructors: [],
  rooms: [],
  students_groups: [],
};
const meeting: Meeting = {
  instance_id: "0:0:0:occ:0",
  course: "Math",
  tag: "lec",
  date: "2026-09-07",
  start: "09:00",
  end: "10:30",
  room: "101",
  groups: [],
  instructors: [],
  section: "core",
  notes: "Bring a laptop\n<script>alert(1)</script>",
};

describe("public meeting details", () => {
  it("renders without a query provider or editor and safely displays full notes", () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { i18n },
        createElement(MeetingDetailPanel, {
          config,
          meeting,
          allMeetings: [meeting],
          onNavigateToMeeting: () => {},
        }),
      ),
    );
    expect(html).toContain("Bring a laptop");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("Edit");
    expect(html).toContain("Course components");
    expect(html).toContain("https://moodle.example/course/1");
  });
});
