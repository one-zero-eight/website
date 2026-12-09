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
            updates: [
              {
                update_id: "invite-existing",
                slot_id: "lesson",
                title: "Algorithms",
                before: "08.06.2026 · 107 · Приглашённые: нет",
                after: "08.06.2026 · 107 · Приглашённые: teacher@example.test",
              },
            ],
            disabled: false,
            applying: false,
            onApply,
          }),
        ),
      );
      expect(container.textContent).toContain("teacher@example.test");
      expect(onApply).not.toHaveBeenCalled();
      const checkbox = container.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      );
      expect(checkbox).not.toBeNull();
      await act(async () => checkbox!.click());
      expect(onApply).not.toHaveBeenCalled();
      await act(async () => findButton("Изменить (1)").click());
      expect(document.body.textContent).toContain(
        "Добавленные участники получат приглашения",
      );
      expect(document.body.textContent).toContain("удалённые — отмены");
      expect(onApply).not.toHaveBeenCalled();
      await act(async () => findButton("Изменить").click());
      expect(onApply).toHaveBeenCalledExactlyOnceWith(["invite-existing"]);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });
});
