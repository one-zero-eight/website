import { http } from "msw";
import {
  GoogleFileDefault_role,
  GoogleFileFile_type,
  GoogleFileSSOJoinInfoRole,
  type SchemaGoogleFile,
} from "../../../src/api/guard/types.ts";
import { apiUrls } from "../../env.ts";
import type { Persona } from "../../personas.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { people, users } from "../data/people.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";

function googleFile(
  slug: string,
  title: string,
  type: GoogleFileFile_type,
  joins: number,
): SchemaGoogleFile {
  return {
    author_id: MY_ACCOUNT_ID,
    default_role: GoogleFileDefault_role.writer,
    slug,
    file_id: `1AbCdEf${slug}`,
    file_type: type,
    title,
    owner_gmail: "ivan.petrov@gmail.com",
    owner_permission_id: "1234567890",
    expire_at: "2026-12-31T23:59:59Z",
    sso_joins: users.slice(0, joins).map((user, index) => ({
      user_id: user.id,
      gmail: `${people[index].email.split("@")[0].replace(".", "")}@gmail.com`,
      innomail: people[index].email,
      role:
        index === 0
          ? GoogleFileSSOJoinInfoRole.reader
          : GoogleFileSSOJoinInfoRole.writer,
      joined_at: `2026-10-0${index + 1}T12:00:00Z`,
    })),
    sso_joins_count: joins,
    sso_banned: [],
    sso_banned_count: 0,
    created_at: "2026-09-30T10:00:00Z",
  };
}

const files = [
  googleFile(
    ids.guardFileSlug,
    "Lab journal — OS 2026",
    GoogleFileFile_type.spreadsheet,
    4,
  ),
  googleFile(
    "team-report",
    "Team report: Software Project",
    GoogleFileFile_type.document,
    2,
  ),
];

export function guardHandlers(persona: Persona) {
  return [
    api.guard.get("/google/files", ({ response }) =>
      persona.account ? response(200).json(files) : notAuthenticated(),
    ),
    api.guard.get("/google/files/{slug}", ({ params, response }) => {
      const found = files.find((file) => file.slug === params.slug);
      return found ? response(200).json(found) : notFound();
    }),
    api.guard.get("/google/service-account-email", ({ response }) =>
      response(200).json({
        email: "innohassle-guard@innohassle.iam.gserviceaccount.com",
      }),
    ),
  ];
}

export function formsHandlers() {
  return [
    api.forms.get("/links/{slug}", ({ params, response }) =>
      params.slug === ids.formSlug
        ? response(200).json({
            url: "https://forms.yandex.ru/u/dorm-feedback/",
          })
        : notFound(),
    ),
  ];
}

export function studentAffairsHandlers() {
  return [
    http.post(`${apiUrls.studentAffairs}/sso/generate-link`, () =>
      notAuthenticated(),
    ),
  ];
}
