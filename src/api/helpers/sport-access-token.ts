import { accountsFetch } from "@/api/accounts";
import { checkIsTokenExpired } from "@/api/helpers/access-token.ts";
import { queryClient } from "@/app/query-client.ts";
import { useLocalStorage } from "usehooks-ts";

const TOKEN_KEY = "accessTokenSport";

export function getMySportAccessToken() {
  // Remove quotes as this is stored as JSON
  return localStorage.getItem(TOKEN_KEY)?.slice(1, -1) ?? null;
}

export function setMySportAccessToken(token: string) {
  // Stored as JSON, as useLocalStorage does
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  // Notify usehooks-ts about the change
  window.dispatchEvent(new StorageEvent("local-storage", { key: TOKEN_KEY }));
}

export function invalidateMySportAccessToken() {
  // Check if the token is already invalid
  const prevToken = getMySportAccessToken();
  if (!prevToken) return false;

  localStorage.removeItem(TOKEN_KEY);
  // Notify usehooks-ts about the change
  window.dispatchEvent(new StorageEvent("local-storage", { key: TOKEN_KEY }));
  // Clear the query cache
  queryClient.clear();
  return true;
}

export function useMySportAccessToken() {
  return useLocalStorage<string | null>(TOKEN_KEY, null);
}

// The user's InNoHassle Sport token goes with a question: with it the assistant reads their sport hours and trainings and
// checks them in to a training once they confirm it. It lives a day, so an expired one is fetched again. Without it the
// assistant answers without their sport.
export async function sportHeaders(): Promise<Record<string, string>> {
  let token = getMySportAccessToken();
  if (token && checkIsTokenExpired(token, new Date()) === true) {
    const { data } = await accountsFetch
      .GET("/tokens/generate-my-sport-token")
      .catch(() => ({ data: undefined }));
    token = data?.access_token ?? null;
    if (token) setMySportAccessToken(token);
  }
  return token ? { "X-Sport-Token": token } : {};
}
