import { http } from "msw";
import type { SchemaViewUser } from "../../../src/api/accounts/types.ts";
import type { Persona } from "../../personas.ts";
import { fakeJwt } from "../../support/environment.ts";
import { apiUrls } from "../../env.ts";
import { api } from "../http.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { users } from "../data/people.ts";
import { notAuthenticated, notFound } from "./common.ts";

export function buildAccountUser(persona: Persona): SchemaViewUser | null {
  const account = persona.account;
  if (!account) return null;
  return {
    id: MY_ACCOUNT_ID,
    innopolis_info: {
      email: account.email,
      name: account.name,
      is_student: account.isStudent,
      is_staff: account.isStaff,
      is_college: account.isCollege,
      updated_at: "2026-09-01T09:00:00Z",
    },
    telegram_info: account.telegram
      ? {
          id: 123456789,
          first_name: account.name.split(" ")[0],
          last_name: account.name.split(" ")[1],
          username: "innohassle_user",
          photo_url: null,
          updated_at: "2026-09-01T09:00:00Z",
        }
      : null,
    innohassle_admin: account.innohassleAdmin,
    preferences: { dorm_building: 2, dorm_floor: 3 },
  };
}

export function accountsHandlers(persona: Persona) {
  const me = buildAccountUser(persona);
  const token = me ? fakeJwt(me.innopolis_info!.email) : null;

  return [
    api.accounts.get("/users/me", ({ response }) =>
      me ? response(200).json(me) : notAuthenticated(),
    ),
    api.accounts.get("/tokens/generate-my-token", ({ response }) =>
      token ? response(200).json({ access_token: token }) : notAuthenticated(),
    ),
    api.accounts.get("/oauth/requests/{request_id}", ({ response }) =>
      me
        ? response(200).json({
            client_name: "Claude Code",
            redirect_uri: "http://localhost:53682/callback",
            redirect_target: "localhost",
            scopes: ["me", "sport"],
            expires_at: "2026-09-01T09:10:00Z",
          })
        : notAuthenticated(),
    ),
    api.accounts.get("/oauth/grants", ({ response }) =>
      me
        ? response(200).json([
            {
              id: "6a7f3e0a70169fa97930b0e7",
              client_name: "Cursor",
              scopes: ["me", "sport"],
              created_at: "2026-08-20T10:00:00Z",
              last_used_at: "2026-09-01T08:30:00Z",
            },
          ])
        : notAuthenticated(),
    ),
    api.accounts.get("/tokens/generate-my-sport-token", ({ response }) =>
      token ? response(200).json({ access_token: token }) : notAuthenticated(),
    ),
    // No session to copy to the mirror host
    http.post(`${apiUrls.accounts}/session/mirror/transfer-token`, () =>
      notAuthenticated(),
    ),
    // Room TV: show the pairing code and wait for an approval forever
    api.accounts.post("/rooms/start-device-flow", ({ response }) =>
      response(200).json({ code: "483912", secret_string: "visual-secret" }),
    ),
    api.accounts.post("/rooms/device-flow-token", ({ response }) =>
      response(200).json({
        at: "2026-10-14T07:30:00Z",
        secret_string: "visual-secret",
        room_id: null,
        token: null,
      }),
    ),
    api.accounts.get("/users/by-id/{user_id}", ({ params, response }) => {
      const user = users.find((item) => item.id === params.user_id);
      return user ? response(200).json(user) : notFound("User not found");
    }),
    api.accounts.post(
      "/users/by-innomail/get-bulk",
      async ({ request, response }) => {
        const emails = await request.json();
        return response(200).json(
          Object.fromEntries(
            emails.map((email) => [
              email,
              users.find((user) => user.innopolis_info?.email === email) ??
                null,
            ]),
          ),
        );
      },
    ),
    api.accounts.get("/users/suggest-user-on-typing", ({ response }) =>
      response(200).json(users),
    ),
  ];
}
