import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
  useRole,
  useTypeahead,
} from "@floating-ui/react";
import { cn } from "@/lib/ui/cn";
import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";

export function FitnessResultSelect({
  id,
  value,
  options,
  disabled,
  warning,
  error,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  disabled: boolean;
  warning: boolean;
  error: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useLingui();
  const labels = [t`Not recorded`, ...options];
  const selectedIndex = value === "" ? 0 : Number(value) + 1;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const listRef = useRef<Array<HTMLElement | null>>([]);
  const labelsRef = useRef<Array<string | null>>(labels);
  labelsRef.current = labels;

  const { refs, floatingStyles, context } = useFloating({
    open: open && !disabled,
    onOpenChange: setOpen,
    placement: "bottom-start",
    middleware: [
      offset(4),
      flip(),
      shift({ padding: 8 }),
      size({
        apply({ rects, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            width: `${rects.reference.width}px`,
            maxHeight: `${Math.max(0, availableHeight)}px`,
          });
        },
      }),
    ],
    whileElementsMounted: autoUpdate,
  });
  const click = useClick(context, { enabled: !disabled });
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "select" });
  const navigation = useListNavigation(context, {
    listRef,
    activeIndex,
    selectedIndex,
    onNavigate: setActiveIndex,
    loop: true,
    enabled: !disabled,
  });
  const typeahead = useTypeahead(context, {
    listRef: labelsRef,
    activeIndex,
    onMatch: setActiveIndex,
    enabled: open && !disabled,
  });
  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions(
    [click, dismiss, role, navigation, typeahead],
  );

  function handleSelect(index: number) {
    onChange(index === 0 ? "" : String(index - 1));
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        id={id}
        ref={refs.setReference}
        disabled={disabled}
        className={cn(
          "border-base-300 bg-base-100 rounded-field focus-visible:outline-primary disabled:text-base-content/50 flex h-10 w-full min-w-36 items-center justify-between gap-2 border px-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed",
          warning && "border-warning",
          error && "border-error",
        )}
        {...getReferenceProps()}
      >
        <span className="min-w-0 truncate">{labels[selectedIndex]}</span>
        <span className="icon-[material-symbols--expand-more] shrink-0 text-xl" />
      </button>
      {open && !disabled && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              className="border-base-300 bg-base-100 rounded-box z-30 overflow-y-auto border p-1 shadow-lg outline-none"
              {...getFloatingProps()}
            >
              {labels.map((label, index) => (
                <button
                  key={index}
                  type="button"
                  ref={(element) => {
                    listRef.current[index] = element;
                  }}
                  tabIndex={activeIndex === index ? 0 : -1}
                  className={cn(
                    "hover:bg-base-200 w-full rounded-sm px-3 py-2 text-left text-sm outline-none",
                    activeIndex === index && "bg-base-200",
                    selectedIndex === index && "font-semibold",
                  )}
                  {...getItemProps({
                    active: activeIndex === index,
                    selected: selectedIndex === index,
                    onClick: () => handleSelect(index),
                  })}
                >
                  {label}
                </button>
              ))}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
