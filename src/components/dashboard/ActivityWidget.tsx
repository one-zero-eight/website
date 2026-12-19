import { cn } from "@/lib/ui/cn";
import { type ReactNode, useState } from "react";
import { useMediaQuery } from "usehooks-ts";

type ActivityWidgetProps = {
  renderHeader: (collapsed: boolean) => ReactNode;
  showLabel: string;
  hideLabel: string;
  children: ReactNode;
};

export function ActivityWidget({
  staticLayout,
  ...props
}: ActivityWidgetProps & { staticLayout?: string }) {
  const isNarrowPortrait = useMediaQuery(
    "(max-width: 767px) and (orientation: portrait)",
  );

  return (
    <section
      className={cn(
        "bg-base-200 rounded-box min-w-0 p-4",
        isNarrowPortrait && "col-span-full",
        !isNarrowPortrait && staticLayout
          ? staticLayout
          : "flex flex-col gap-4",
      )}
    >
      {isNarrowPortrait ? (
        <CollapsibleActivity {...props} />
      ) : (
        <>
          {props.renderHeader(false)}
          {props.children}
        </>
      )}
    </section>
  );
}

function CollapsibleActivity({
  renderHeader,
  showLabel,
  hideLabel,
  children,
}: ActivityWidgetProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <div className="relative -m-4 flex items-center justify-between gap-3 p-4">
        {renderHeader(collapsed)}
        <button
          type="button"
          className="bg-primary/10 text-primary active:bg-primary/20 flex size-11 shrink-0 cursor-pointer items-center justify-center self-start rounded-full after:absolute after:inset-0"
          onClick={() => setCollapsed((value) => !value)}
        >
          <span className="sr-only">{collapsed ? showLabel : hideLabel}</span>
          <span
            className={cn(
              "icon-[material-symbols--keyboard-arrow-down] text-3xl motion-safe:transition-transform",
              !collapsed && "rotate-180",
            )}
          />
        </button>
      </div>
      {!collapsed && children}
    </>
  );
}
