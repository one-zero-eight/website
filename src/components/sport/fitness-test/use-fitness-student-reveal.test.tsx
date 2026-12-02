import { act, StrictMode, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  useFitnessStudentReveal,
  type FitnessStudentRevealRequest,
} from "./use-fitness-student-reveal";

const scrollPage = vi.fn();
const scrollCell = vi.fn();

function RevealHarness({
  request,
  ids,
}: {
  request: FitnessStudentRevealRequest;
  ids: number[];
}) {
  const tableRef = useRef<HTMLTableElement>(null);
  const highlighted = useFitnessStudentReveal(
    tableRef,
    request,
    ids.includes(request.studentId),
  );
  return (
    <div
      data-scroll-restoration-id="content"
      ref={(element) => {
        if (!element) return;
        element.scrollTo = scrollPage;
        element.getBoundingClientRect = () => new DOMRect(0, 100, 800, 600);
        Object.defineProperty(element, "clientHeight", {
          configurable: true,
          value: 600,
        });
      }}
    >
      <table ref={tableRef}>
        <tbody>
          {ids.map((id) => (
            <tr
              key={id}
              id={`fitness-student-${id}`}
              ref={(element) => {
                if (element)
                  element.getBoundingClientRect = () =>
                    new DOMRect(0, 1000, 800, 48);
              }}
            >
              <td>
                <input
                  id={`fitness-${id}-1`}
                  ref={(element) => {
                    if (element) element.scrollIntoView = scrollCell;
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <output>{[...highlighted].join(",")}</output>
    </div>
  );
}

function requestFor(studentId: number): FitnessStudentRevealRequest {
  return { studentId, exerciseId: 1, highlight: true };
}

describe("fitness student reveal", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits for the row to mount, scrolls the page, and highlights it for five seconds", () => {
    const request = requestFor(1001);
    act(() => root.render(<RevealHarness request={request} ids={[]} />));
    expect(scrollPage).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    act(() => root.render(<RevealHarness request={request} ids={[1001]} />));
    expect(scrollPage).toHaveBeenCalledExactlyOnceWith({
      top: 624,
      behavior: "instant",
    });
    expect(document.activeElement?.id).toBe("fitness-1001-1");
    expect(container.querySelector("output")?.textContent).toBe("1001");
    act(() => vi.advanceTimersByTime(4999));
    expect(container.querySelector("output")?.textContent).toBe("1001");
    act(() => vi.advanceTimersByTime(1));
    expect(container.querySelector("output")?.textContent).toBe("");
  });

  it("expires highlights independently when multiple students are added", () => {
    act(() =>
      root.render(<RevealHarness request={requestFor(1001)} ids={[1001]} />),
    );
    act(() => vi.advanceTimersByTime(2000));
    act(() =>
      root.render(
        <RevealHarness request={requestFor(1002)} ids={[1001, 1002]} />,
      ),
    );
    expect(container.querySelector("output")?.textContent).toBe("1001,1002");
    act(() => vi.advanceTimersByTime(3000));
    expect(container.querySelector("output")?.textContent).toBe("1002");
    act(() => vi.advanceTimersByTime(2000));
    expect(container.querySelector("output")?.textContent).toBe("");
  });

  it("does not repeat the scroll when a handled row is hidden and shown again", () => {
    const request = requestFor(1001);
    act(() => root.render(<RevealHarness request={request} ids={[1001]} />));
    act(() => root.render(<RevealHarness request={request} ids={[]} />));
    act(() => root.render(<RevealHarness request={request} ids={[1001]} />));
    expect(scrollPage).toHaveBeenCalledTimes(1);
  });

  it("handles Strict Mode cleanup and clears outstanding timers on unmount", () => {
    act(() =>
      root.render(
        <StrictMode>
          <RevealHarness request={requestFor(1001)} ids={[1001]} />
        </StrictMode>,
      ),
    );
    // jsdom queues selection events when the focused input is selected.
    act(() => vi.advanceTimersByTime(0));
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(container.querySelector("output")?.textContent).toBe("");
    act(() =>
      root.render(
        <StrictMode>
          <RevealHarness request={requestFor(1002)} ids={[1001, 1002]} />
        </StrictMode>,
      ),
    );
    act(() => vi.advanceTimersByTime(0));
    expect(vi.getTimerCount()).toBe(1);
    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
  });
});
