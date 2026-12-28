import { Weekday } from "@/api/schedule-assistant/types.ts";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { serializeScheduleConfig } from "./scheduleConfigYaml.ts";

it("links the schedule schema and preserves string values for the YAML importer", () => {
  const config = {
    term: {
      name: "Spring",
      periods: [
        {
          id: "main",
          name: "Main",
          start_date: "2027-01-18",
          end_date: "2027-05-05",
        },
      ],
      main_period: "main",
      time_grids: [
        {
          id: "main",
          name: "Main",
          days: [Weekday.FRIDAY],
          time_slots: [{ start_time: "09:00", end_time: "10:30" }],
        },
      ],
      main_time_grid: "main",
      starting_day: Weekday.MONDAY,
      sections: [],
    },
    rooms: [{ id: "108", name: "ON" }],
  };
  const text = serializeScheduleConfig(config);
  const url =
    "https://raw.githubusercontent.com/one-zero-eight/monorepo/main/src/schedule_assistant/schedule-config.schema.yaml";
  expect(text.split("\n").slice(0, 2)).toEqual([
    `# yaml-language-server: $schema=${url}`,
    `$schema: ${url}`,
  ]);
  expect(parse(text, { version: "1.1" })).toEqual({ $schema: url, ...config });
  expect(serializeScheduleConfig({ ...config, $schema: null })).toBe(text);
  expect(serializeScheduleConfig({ ...config, $schema: "./old.yaml" })).toBe(
    text,
  );
});
