import { describe, expect, it } from "vitest";
import { groupChatsByDate, monthLabel } from "./ask-chat-groups";

const now = new Date(2026, 11, 8, 12);
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 86_400_000).toISOString();

describe("groupChatsByDate", () => {
  it("puts chats younger than 30 days into one recent group and older ones into months", () => {
    const chats = [
      { id: "a", updated_at: daysAgo(1) },
      { id: "b", updated_at: daysAgo(29) },
      { id: "c", updated_at: new Date(2026, 10, 7).toISOString() },
      { id: "d", updated_at: new Date(2026, 10, 2).toISOString() },
      { id: "e", updated_at: new Date(2026, 9, 20).toISOString() },
    ];
    expect(
      groupChatsByDate(chats, now).map((g) => [
        g.key,
        g.chats.map((c) => c.id),
      ]),
    ).toEqual([
      ["recent", ["a", "b"]],
      ["2026-11", ["c", "d"]],
      ["2026-10", ["e"]],
    ]);
  });

  it("treats a chat exactly 30 days old as a month chat", () => {
    const groups = groupChatsByDate([{ updated_at: daysAgo(30) }], now);
    expect(groups.map((g) => g.key)).toEqual(["2026-11"]);
  });

  it("returns no groups for no chats", () => {
    expect(groupChatsByDate([], now)).toEqual([]);
  });
});

describe("monthLabel", () => {
  it("names the month and year without the Russian year suffix", () => {
    expect(monthLabel("2026-11", "ru")).toBe("Ноябрь 2026");
    expect(monthLabel("2026-11", "en")).toBe("November 2026");
  });
});
