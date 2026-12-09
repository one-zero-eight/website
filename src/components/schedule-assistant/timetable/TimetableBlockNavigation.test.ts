import { setupI18n } from "@lingui/core";
const i18n = setupI18n({ locale: "en", messages: {} });
import { I18nProvider } from "@lingui/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { TimetableWeekPeriodLabel } from "./TimetableBlockNavigation.tsx";
import { renderToStaticMarkup } from "react-dom/server";

const periods = [
  {
    id: "first",
    name: "Первый блок",
    start_date: "2026-09-01",
    end_date: "2026-09-15",
  },
  {
    id: "second",
    name: "Второй блок",
    start_date: "2026-09-16",
    end_date: "2026-09-30",
  },
];
const weeks = [
  { key: "2026-08-31", start: "2026-08-31", end: "2026-09-06" },
  { key: "2026-09-07", start: "2026-09-07", end: "2026-09-13" },
  { key: "2026-09-14", start: "2026-09-14", end: "2026-09-20" },
];

describe("TimetableWeekPeriodLabel", () => {
  it.each([
    [weeks[0], "Первый блок"],
    [weeks[1], "Первый блок"],
    [weeks[2], "Первый блок / Второй блок"],
    [
      { key: "2026-09-21", start: "2026-09-21", end: "2026-09-27" },
      "Второй блок",
    ],
  ])(
    "labels the selected week instead of individual events (%j)",
    (week, label) => {
      const html = renderToStaticMarkup(
        createElement(I18nProvider, {
          i18n,
          children: createElement(TimetableWeekPeriodLabel, { periods, week }),
        }),
      );
      expect(html).toContain(label);
      expect(html).not.toContain("button");
    },
  );

  it("does not show a label outside blocks, without weeks, or without blocks", () => {
    for (const props of [
      { periods, week: undefined },
      { periods: [], week: weeks[0] },
      {
        periods,
        week: { key: "2026-10-05", start: "2026-10-05", end: "2026-10-11" },
      },
    ]) {
      expect(
        renderToStaticMarkup(
          createElement(I18nProvider, {
            i18n,
            children: createElement(TimetableWeekPeriodLabel, props),
          }),
        ),
      ).toBe("");
    }
  });
});
