import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { Trans } from "@lingui/react/macro";

export function FitnessTestError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  return (
    <div className="alert alert-error flex flex-wrap justify-between gap-2">
      <span>{formatApiErrorMessage(error)}</span>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <Trans>Retry</Trans>
        </button>
      )}
    </div>
  );
}

export function FitnessTestSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="skeleton h-12 w-full" />
      <div className="skeleton h-12 w-full" />
      <div className="skeleton h-12 w-full" />
    </div>
  );
}
