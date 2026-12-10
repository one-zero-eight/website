import { $accounts, accountsTypes } from "@/api/accounts";
import { useLocalStorage } from "usehooks-ts";

export function useMe() {
  const [storedMe] = useLocalStorage<accountsTypes.SchemaViewUser | null>(
    "user",
    null,
  );
  const { data: me } = useMeRawQuery();
  return { me: me || storedMe || undefined };
}

export function useMeRawQuery() {
  return $accounts.useQuery(
    "get",
    "/users/me",
    {},
    {
      staleTime: 30 * 1000, // Cache response for 30 seconds
    },
  );
}

export function getMyAvatarUrl() {
  return `${import.meta.env.VITE_ACCOUNTS_API_URL}/users/me/avatar.jpg`;
}
