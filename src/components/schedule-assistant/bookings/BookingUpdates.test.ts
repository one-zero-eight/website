import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { BookingUpdates } from "./BookingUpdates.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function findButton(text: string) {
  const button = [...document.querySelectorAll("button")].find(
    (element) => element.textContent?.trim() === text,
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  return button;
}

describe("booking invitation updates", () => {
  it("shows the invited people and sends only the explicitly confirmed update", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onApply = vi.fn();
    try {
      await act(async () =>
        root.render(
          createElement(BookingUpdates, {
            kind: "invitations",
            updates: [
              {
                update_id: "invite-existing",
                slot_id: "lesson",
                title: "Algorithms",
                before: "08.06.2026 · 107 · Приглашённые: нет",
                after: "08.06.2026 · 107 · Приглашённые: teacher@example.test",
              },
              {
                update_id: "invite-next",
                slot_id: "next",
                title: "Algorithms",
                before: "15.06.2026 · 107 · Приглашённые: нет",
                after: "15.06.2026 · 107 · Приглашённые: other@example.test",
              },
            ],
            disabled: false,
            applying: false,
            onApply,
          }),
        ),
      );
      const group = container.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      );
      await act(async () => group!.click());
      expect(findButton("Отправить приглашения (2)")).toBeTruthy();
      await act(async () => findButton("Сбросить выбор").click());
      await act(async () => group!.parentElement!.click());
      expect(container.textContent).toContain("teacher@example.test");
      const checkbox = container.querySelector<HTMLInputElement>("label input");
      await act(async () => checkbox!.click());
      expect(group!.indeterminate).toBe(true);
      expect(onApply).not.toHaveBeenCalled();
      await act(async () => findButton("Отправить приглашения (1)").click());
      expect(document.body.textContent).toContain(
        "Добавленные участники получат приглашения",
      );
      expect(document.body.textContent).toContain("удалённые — отмены");
      expect(onApply).not.toHaveBeenCalled();
      await act(async () => findButton("Отправить").click());
      expect(onApply).toHaveBeenCalledExactlyOnceWith(["invite-existing"]);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });
});
