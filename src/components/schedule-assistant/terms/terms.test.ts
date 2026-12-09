import {
  TermStatus,
  type SchemaTermSummary,
} from "@/api/schedule-assistant/types.ts";
import { beforeEach, describe, expect, it } from "vitest";
import {
  localIsoDate,
  pickDefaultTermId,
  readRememberedTermId,
  rememberTermId,
} from "./terms.ts";

function term(id: string, start: string, end: string): SchemaTermSummary {
  return {
    id,
    name: id,
    status: TermStatus.published,
    semester: { start_date: start, end_date: end },
    teaching_window: { start_date: start, end_date: end },
  };
}

const fall = term("fall-2026", "2026-08-24", "2026-12-27");
const winter = term("winter-2026", "2026-09-01", "2027-01-25");
const spring = term("spring-2027", "2027-01-12", "2027-05-20");
const terms = [fall, winter, spring];

beforeEach(() => localStorage.clear());

describe("pickDefaultTermId", () => {
  it("picks the latest started running term without a remembered choice", () => {
    expect(pickDefaultTermId(terms, "2026-10-01", null)).toBe("winter-2026");
  });

  it("prefers the remembered term among running terms", () => {
    expect(pickDefaultTermId(terms, "2026-10-01", "fall-2026")).toBe(
      "fall-2026",
    );
  });

  it("keeps a remembered upcoming term instead of the running term", () => {
    expect(pickDefaultTermId(terms, "2026-10-01", "spring-2027")).toBe(
      "spring-2027",
    );
  });

  it("keeps a remembered past term instead of the running term", () => {
    expect(pickDefaultTermId(terms, "2027-03-01", "fall-2026")).toBe(
      "fall-2026",
    );
  });

  it("ignores a remembered term that is no longer available", () => {
    expect(pickDefaultTermId(terms, "2026-10-01", "deleted-term")).toBe(
      "winter-2026",
    );
  });

  it("picks the nearest upcoming term between terms", () => {
    expect(pickDefaultTermId([fall, spring], "2027-01-05", null)).toBe(
      "spring-2027",
    );
  });

  it("picks the latest term after every term ended", () => {
    expect(pickDefaultTermId(terms, "2027-07-01", null)).toBe("spring-2027");
  });

  it("returns nothing without terms", () => {
    expect(pickDefaultTermId([], "2027-07-01", "fall-2026")).toBeUndefined();
  });
});

describe("remembered term", () => {
  it("restores the selected term from persistent browser storage", () => {
    rememberTermId("spring-2027");
    expect(readRememberedTermId()).toBe("spring-2027");
    expect(pickDefaultTermId(terms, "2026-10-01", readRememberedTermId())).toBe(
      "spring-2027",
    );
  });

  it("replaces the previous choice", () => {
    rememberTermId("fall-2026");
    rememberTermId("spring-2027");
    expect(readRememberedTermId()).toBe("spring-2027");
  });
});

describe("localIsoDate", () => {
  it("formats the local calendar date", () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});
