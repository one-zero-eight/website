import { searchTypes } from "@/api/search";
import { describe, expect, it } from "vitest";
import { incomplete, isForm } from "./ask-approval";

const field = (
  overrides: Partial<searchTypes.SchemaAskField>,
): searchTypes.SchemaAskField => ({
  name: "title",
  kind: "text",
  value: "",
  required: true,
  ...overrides,
});

const approval = (
  ...fields: searchTypes.SchemaAskField[]
): searchTypes.SchemaAskApproval => ({
  id: "cp",
  actions: [
    { name: "call_api_tool", target: "rooms_book_room", args: {}, fields },
  ],
});

describe("incomplete", () => {
  it("is true while a required field is empty", () => {
    expect(incomplete(approval(field({})), {})).toBe(true);
    expect(incomplete(approval(field({})), { 0: { title: "  " } })).toBe(true);
  });
  it("is false once the user fills it", () => {
    expect(incomplete(approval(field({})), { 0: { title: "Retro" } })).toBe(
      false,
    );
  });
  it("ignores a required field that has a value and an optional empty one", () => {
    expect(incomplete(approval(field({ value: "Planning" })), {})).toBe(false);
    expect(incomplete(approval(field({ required: false })), {})).toBe(false);
  });
});

describe("isForm", () => {
  const action = (target: string): searchTypes.SchemaAskAction => ({
    name: target,
    target,
    args: {},
    fields: [],
  });
  const of = (...targets: string[]): searchTypes.SchemaAskApproval => ({
    id: "cp",
    actions: targets.map(action),
  });

  it("is true only when every action is a request_details form", () => {
    expect(isForm(of("request_details"))).toBe(true);
    expect(isForm(of("rooms_book_room"))).toBe(false);
    expect(isForm(of("request_details", "rooms_book_room"))).toBe(false);
  });
});
