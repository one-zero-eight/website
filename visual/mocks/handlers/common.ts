import { HttpResponse } from "msw";

/*
 * Error responses are usually not described in the OpenAPI schemas. They are
 * typed as `never` so that typed handlers can return them next to the typed
 * success responses.
 */

export function notAuthenticated(): never {
  return HttpResponse.json(
    { detail: "Not authenticated" },
    { status: 401 },
  ) as never;
}

export function forbidden(): never {
  return HttpResponse.json({ detail: "Forbidden" }, { status: 403 }) as never;
}

export function notFound(detail = "Not found"): never {
  return HttpResponse.json({ detail }, { status: 404 }) as never;
}

export function emptyResponse(status = 200): never {
  return new HttpResponse(null, { status }) as never;
}
