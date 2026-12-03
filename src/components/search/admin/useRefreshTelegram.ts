import { $search } from "@/api/search";
import { formatApiErrorDescriptor } from "@/api/helpers/create-query-client";
import { useToast } from "@/components/toast";
import { msg } from "@lingui/core/macro";

const REFRESH_DELAY_MS = 15_000;

// The Telegram list comes from the userbot: ask it to refresh, then reload after it had time to
export function useRefreshTelegram(onDone: () => void) {
  const { showSuccess, showError } = useToast();
  const { mutate, isPending } = $search.useMutation(
    "post",
    "/admin/telegram/refresh",
    {
      onSuccess: () => {
        showSuccess(
          msg`Asked the userbot to refresh; it takes up to 15 seconds`,
        );
        setTimeout(onDone, REFRESH_DELAY_MS);
      },
      onError: (error) =>
        showError(msg`Error`, formatApiErrorDescriptor(error)),
    },
  );
  return { refresh: () => mutate({}), isPending };
}
