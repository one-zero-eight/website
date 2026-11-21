import { Trans } from "@lingui/react/macro";
import type { ReactNode } from "react";

export function WidgetLoadError({
  children,
  isFetching,
  onRetry,
}: {
  children: ReactNode;
  isFetching: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="bg-error/10 text-error rounded-field flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span>{children}</span>
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        disabled={isFetching}
        onClick={onRetry}
      >
        {isFetching ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <Trans>Retry</Trans>
        )}
      </button>
    </div>
  );
}
