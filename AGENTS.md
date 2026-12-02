- Follow the user’s requirements carefully & to the letter.
- Be concise. For a clear task, proceed without unnecessary confirmation or a detailed step-by-step explanation. Provide a plan when requested; ask when a material decision is unresolved.
- Focus on easy and readability code, over being performant.
- Fully implement all requested functionality.
- Leave NO todo, placeholders or missing pieces.
- Verify the result with checks relevant to the change. Report what actually ran and any blockers; do not claim checks passed if they were not run.
- Include all required imports, and ensure proper naming of key components.
- If you think there might not be a correct answer, you say so.
- If you do not know the answer, say so, instead of guessing.
- Do not create unnecessary companion Markdown files such as QUICKSTART or TASK. Explicitly requested documentation is part of the task.
- Do not add backward compatibility or legacy normalization unless requested. This does not remove the need to preserve data in a migration task.
- Do not add contrived fallbacks to hide errors. Implement explicitly requested fallbacks within their requested scope.
- Before editing, check the relevant staged and unstaged changes. Preserve user changes and keep the task focused; do not refactor unrelated code just to match these guidelines.

### Coding Environment

The user asks questions about the following coding technologies:

- ReactJS
- TanStack Router
- TanStack Query and OpenAPI-TypeScript
- Vite
- pnpm
- TypeScript
- TailwindCSS v4 (custom theme and utilities are in src/app/styles.css)
- DaisyUI (you could read ./daisyui-llms.txt to get more information about DaisyUI, examples and etc.)
- Floating UI
- HTML
- CSS

Project setup:

- We use pnpm as package manager; versions and scripts are defined in `package.json`. Run frontend commands from the repository root with dependencies installed.
- The project runs via `pnpm run dev --host`. Check existing terminals before starting it: the dev server is most probably already running; do not start a duplicate.
- Local development server is available at https://local.innohassle.ru:3000 (default). Allowed ports: **3000–3099**.
- Check lint, types and formatting with `pnpm run lint`, `pnpm run typecheck`, `pnpm run prettier:check`. `pnpm run lint:fix` and `pnpm run prettify` modify files across the repository; do not use them as harmless checks over unrelated changes.
- Unit tests: `pnpm run test`; the search NDCG check is separate: `pnpm run test:ndcg`. Choose checks relevant to the change, not every suite for every small edit.
- `pnpm run test:e2e` requires Playwright browser binaries and currently tests the Tiptap fixture, not the authenticated SPA. Its server configuration is in `playwright.config.ts` and `vite.e2e.config.ts`; the SPA port rule above does not apply to that fixture.
- Generate API types with `pnpm run gen:api` only when needed. Sources and outputs are in `redocly.yaml`; verify the schema matches the intended backend contract. The command needs access to those schemas, overwrites generated types and formats `src/api`; review the resulting diff.

### Cursor Agent — Browser Automation

For Cursor Agent only (Browser Automation / `cursor-ide-browser`):

- Use the Cursor browser against https://local.innohassle.ru:3000 (or another port in **3000–3099** / the route under test).
- When work is parallel (another agent already using the browser or a non-default port), open a **new** browser tab: call `browser_navigate` with `newTab: true` instead of reusing an existing tab.
- If the app is not authorized (signed-out UI, "Sign in" prompt, or auth-gated content), ask the user to sign in in that browser tab. Do not try to complete SSO/login yourself. This should be done once per session commonly.
- If automation does not work, most probably user needs to enable it in the Cursor settings (Browser & Network).

### Code Implementation Guidelines

Follow these rules when you write code:

- Use early returns whenever possible to make the code more readable.
- Use named exports for new React components. Import existing APIs in their current form (for example, the default import of `Tooltip` below); do not migrate unrelated exports as part of a local task.
- Always use Tailwind classes for styling HTML elements; avoid separate CSS or `<style>` tags for that markup. Reuse the theme and utilities in `src/app/styles.css`.
- Use cn to combine Tailwind classes (`import { cn } from "@/lib/ui/cn";`).
- Use descriptive variable and function/const names. Also, event functions should be named with a "handle" prefix, like `handleClick` for onClick and `handleKeyDown` for onKeyDown.
- If the handler just changes state or could be written in one short line, try to inline it instead of creating a function.
- Use functions instead of consts for components. Define a type inside the function props if separate type is not needed (do not write interfaces). For example, `export function CustomComponent({ label }: { label: string }) { return ( <div> ... </div> ) }`.
- Use TanStack Router file-based routing (in `src/app/routes` directory)
- If the file to import is in the same directory, import it like `import "./myfile"`.
- If the local import is in some other directory, start the import with `@/` (it is an alias to `src/`) instead of writing `..`.
- If you change the html tag, make sure to place <> correctly, and update closing tags.
- The components should be adaptive for mobile and desktop.
- Try not to set z-index.
- Use container queries. We use `@container/content` for main section (without sidebar), `@container/modal` for Modal content.
- Always set `type="button"` for buttons.
- Do not manually add `aria-*` attributes. This does not mean removing interaction props, focus or role behavior supplied by existing Floating UI components.
- When data is loading prefer to use skeleton components `className="skeleton"`, when action is in progress use circle spinner `<span className="loading loading-spinner loading-sm" />`.
- Show error state to the user if useQuery returned the error.

### Project Layout

```text
src/
├── app/
│   ├── routes/                     # TanStack file-based routing
│   │   ├── _with_menu/             # routes under menu layout
│   │   └── ...                     # other route files
│   └── route-tree.gen.ts           # auto-generated, do not edit
├── components/
│   ├── layout/                     # Topbar, menu links, layout UI
│   ├── common/                     # shared reusable components
│   ├── maps/                       # Maps service, all UI and logic should be under service folder
│   │   ├── MapsPage.tsx
│   │   ├── MapsPageTabs.tsx
│   │   └── utils.ts
│   ├── room-booking/               # Room booking service, contains many pages
│   │   ├── BookingPageTabs.tsx
│   │   ├── AccessLevelIcon.tsx
│   │   ├── utils.ts
│   │   ├── bookings-list/
│   │   │   └── BookingsListPage.tsx
│   │   ├── rooms-list/
│   │   │   └── RoomsList.tsx
│   │   ├── room-page/
│   │   │   ├── RoomPage.tsx
│   │   │   ├── RoomMapPreview.tsx
│   │   │   ├── RoomCalendar.tsx
│   │   │   └── RoomCalendarViewer.tsx
│   │   ├── rules/
│   │   │   ├── RoomBookingRules.tsx
│   │   │   └── RulesSection.tsx
│   │   └── timeline/
│   │       ├── RoomBookingPage.tsx
│   │       ├── BookingModal.tsx
│   │       └── BookingTimeline.tsx
│   └── ...
└── api/
    ├── */types.ts                  # OpenAPI-generated types
    └── ...                         # service clients/hooks
```

### How to add a new route

Create a file in `src/app/routes`, then follow the pattern (it is example for maps page):

```tsx
// src/app/routes/_with_menu/maps.$id.tsx
import { Topbar } from "@/components/layout/Topbar.tsx";
import { MapsPage } from "@/components/maps/MapsPage.tsx";
import { MapsPageTabs } from "@/components/maps/MapsPageTabs.tsx";
import { Helmet } from "@dr.pogodin/react-helmet";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu/maps/$id")({
  component: RouteComponent,
  // If you want to use search params, you need to define validateSearch function:
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    return {
      q: search.q ? search.q.toString() : undefined,
    };
  },
  // otherwise, omit validateSearch function fully.
});

function RouteComponent() {
  const { q } = Route.useSearch(); // if you need search params, get it here and pass to children
  const { id } = Route.useParams(); // if you need params, get it here and pass to children

  return (
    <>
      <Helmet>
        <title>Maps</title>
        <meta
          name="description"
          content="View plans of Innopolis University."
        />
      </Helmet>
      <Topbar title="Maps" />
      <MapsPageTabs /> // Only if you need tabs, otherwise omit it.
      <RequireAuth>
        {" "}
        // Wrap if user should be authenticated to view this page.
        <MapsPage q={q} id={id} /> // Component from
        "src/components/maps/MapsPage.tsx"
      </RequireAuth>
    </>
  );
}
```

`src/app/route-tree.gen.ts` is auto-generated; do not edit it manually.
For navigation, use `<Link to="/maps" params={{ id: 123 }} search={{ q: "test" }}>...</Link>` or `const navigate = useNavigate(); navigate({ to: "/maps",  params: { id: 123 }, search: { q: "test" } })`.

If you create a new service, most probably you need to add it to the sidebar in `src/components/layout/menu-links.tsx` file.

`src/components/clubs/ClubsTabs.tsx` is a good example of tabs component.

### Visual (screenshot) tests

Every route is screenshotted in CI (EN/RU × light/dark × desktop/tablet/mobile × different roles) against a production build with all API requests mocked. The harness lives in `visual/`; see the "Visual tests" section of `README.md` for details.

- **New page:** add the route to `visual/scenarios.ts`. Its type requires every route from `src/app/route-tree.gen.ts`, so `pnpm run typecheck` fails until the route is added. Set `url` with real params (ids from `visual/mocks/data/ids.ts`) for routes with `$params`, or use `{ skip: "reason" }` for redirects and layouts. Optional: `states` (interactions such as opening a modal), `mask` (parts that change by themselves), `storage` (extra localStorage), `variants`/`personaVariants` (fewer variants, e.g. `authWall` for a signed-out persona that only sees the auth wall).
- **Personas (users and roles):** list only the personas the page content differs for in the scenario's `personas` (the sidebar is covered by `/dashboard` and `/menu`). Personas are defined in `visual/personas.ts`: a base account (or `null` for signed out) plus roles in services. A new service role is a new field there, a new persona if needed, and the mock of that service's "who am I" endpoint reading it.
- **Mocks:** handlers are in `visual/mocks/handlers/<service>.ts` (registered in `handlers/index.ts`), shared fixtures in `visual/mocks/data/`. Use the typed factories from `visual/mocks/http.ts` (`api.<service>.get("/path", ({ response }) => response(200).json(...))`), so the mocks follow `src/api/*/types.ts`; use helpers from `handlers/common.ts` for error responses and `msw`'s `http` with a full URL only for endpoints missing from the schema (`.ics`, static files). Keep data deterministic: fixed dates around the frozen time (2026-10-14 10:30 MSK), no randomness. A page calling an endpoint without a mock fails with `Request without a mock: GET https://…`: add the handler. After `pnpm run gen:api`, fix the mocks the typecheck points to.
- **Checks:** do not run the whole screenshot suite (`pnpm vrt`, `pnpm vrt:diff` without filters, or Playwright with `visual/playwright.config.ts` over all tests) unless the user explicitly asks: it takes minutes and loads the machine. To check your change, run `pnpm run typecheck` and, if really needed, a filtered run of the affected pages, e.g. `pnpm vrt -- --grep "clubs" --project desktop-light-en`.

### API calls

We use TanStack Query with OpenAPI-TypeScript to call the API.
We have several services, you can find types in `src/api/*/types.ts` files. Also do not ever change generated files manually. In feature code, use the existing `$service` query/mutation client instead of calling `fetch` or the low-level transport directly.

Example of GET query:

```ts
import { $accounts } from "@/api/accounts";

const { data, isPending, isError, error, refetch } = $accounts.useQuery(
  "get",
  "/users/me",
);
```

Example of GET query with query and path params:

```ts
import { $events } from "@/api/events";

const { data, isPending, isError, error, refetch } = $events.useQuery(
  "get",
  "/event-groups/{event_group_id}",
  {
    params: { path: { event_group_id: 8888 }, query: { as_admin: true } },
  },
);
```

Example of POST mutation with body, query and path params:

```ts
import { $accounts } from "@/api/accounts";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { useQueryClient } from "@tanstack/react-query";

const queryClient = useQueryClient();
const { mutate, isPending, isError, error } = $accounts.useMutation(
  "post",
  "/providers/{provider}/connect",
  {
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: $accounts.queryOptions("get", "/users/me").queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: $accounts.queryOptions("get", "/providers/{provider}/connect")
          .queryKey,
      });
    },
    onError: (error) => {
      showError("Error", formatApiErrorMessage(error));
    },
  },
);

function onClick() {
  mutate({
    params: {
      path: { provider: "telegram" },
      query: { force_connect: true },
    },
    body: {
      hash: "STRING",
      id: 8888,
      first_name: "STRING",
      last_name: "STRING",
      username: "STRING",
      photo_url: "STRING",
      auth_date: 8888,
    },
  });
}
```

Try not to use isLoading state, use isPending instead.
Do not use accountsFetch, workshopsFetch, use $accounts, $workshops instead.

### Icons

We use Iconify icons with TailwindCSS plugin:

Examples:

- `<span className="icon-[material-symbols--exercise-outline]" />`
- `<span className="icon-[mdi--calendars]" />`
- `<span className="icon-[material-symbols--exercise-outline] text-primary shrink-0 text-5xl" />`

If user asks you to find a suitable icon, use the following instruction:

1. Prefer sets already used in project (`material-symbols`, `mdi`) unless user asks another style.
   2.1. If better-icons skill is available, use it to search icons (you could do multiple searches).
   2.2: If not available, you could explore icon sets and search icons using Iconify API (you could run many queries):

- Search: `https://api.iconify.design/search?query=<keyword>&prefix=<prefix>`
- Icon data: `https://api.iconify.design/<prefix>.json?icons=<name1>,<name2>,...`

### Internationalization via Lingui

- Locale `en` is default and is used in source code. `ru` is translated in `src/locales/ru.po`.
- Macros: JSX from `@lingui/react/macro` (`Trans`, `useLingui` / `t`); JS/`msg` from `@lingui/core/macro`.
- Prefer `Trans` or `t` for strings; use `msg` only for deferred translation (e.g. constants outside components).
- Runtime helpers: `@/locales/lib` (`useAppLocale`, `getLocaleLabel`).
- On new pages use i18n. When the English and Russian texts should match, do not split msgid into several.
- Do not i18n sidebar `menu-links` titles (use plain English strings). Do not i18n raw API content.
- After adding/changing extractable strings: run `pnpm lingui:extract`, fill `msgstr` in `ru.po`, add `.po` to commit with the code.
- Interpolate values with ICU placeholders:
  - JSX: `<Trans>Hello, {name}</Trans>`
  - strings: `const { t } = useLingui(); t\`Hello, ${name}\``
  - plurals: `<Plural value={count} one="# message" other="# messages" />` (from `@lingui/react/macro`)
  - In `ru.po` keep the same placeholders, e.g. `msgstr "Привет, {name}"`.

## React data fetching

Fetch data in the component that owns the feature logic.

Guidelines:

- If a component is an autonomous feature block, it may own its own `useQuery`.
- Do not push data fetching into components that are only visual structure.
- Prefer explicit ownership of data over rigid separation by layer.
- Avoid scattering unrelated queries across many small components without clear boundaries.
- Since we use TanStack Query, repeated requests to the same endpoint are deduplicated and cached, so colocated queries usually do not create extra network load.

```tsx
function DashboardPage() {
  return (
    <div className="grid gap-4">
      <AcademicCalendarWidget />
      <SportsWidget />
    </div>
  );
}

function SportsWidget() {
  const { data: profile } = $sport.useQuery("get", "/profile/student");
  const { data: hours } = $sport.useQuery(
    "get",
    "/attendance/{student_id}/hours",
    { params: { path: { student_id: Number(profile?.id) } } },
    { enabled: !!profile },
  );
  return <div>{/* widget UI */}</div>;
}

function AcademicCalendarWidget() {
  const { academicCalendar } = useMyAcademicCalendar();
  return <div>{/* widget UI */}</div>;
}
```

### Tooltips

We have a component for tooltips. It is implemented using Floating UI.
Example:

```tsx
import Tooltip from "@/components/common/Tooltip.tsx";

<Tooltip content="Tooltip text">
  <button type="button" className="btn">
    Hover me
  </button>
</Tooltip>;
```

### Toasts

We have a toast system to display notifications in the top right corner of the screen.
Example:

```tsx
import { useToast } from "@/components/toast";

const { showInfo, showSuccess, showError, showWarning } = useToast();

function handleClick() {
  showInfo("Info", "This is an info toast");
  showSuccess("Success", "This is a success toast");
  showError("Error", "This is an error toast");
  showWarning("Warning", "This is a warning toast");
}
```

### Modals

We have a modal component to display full-screen dialogs. It is implemented using Floating UI.
Example:

```tsx
import { Modal } from "@/components/common/Modal.tsx";

const [modalOpen, setModalOpen] = useState(false);

<Modal open={modalOpen} onOpenChange={setModalOpen} title="Modal title">
  <div>Modal body</div>
  <div className="mt-2 flex justify-end gap-2">
    <button type="button" className="btn btn-ghost">
      Cancel
    </button>
    <button type="button" className="btn btn-primary">
      Create
    </button>
  </div>
</Modal>;
```

Where applicable, create separate component for your modal (especially if modal is complex):

```tsx
export function DetailsModal({
  open,
  onOpenChange,
  id,
}: {
  open: boolean;
  onOpenChange: (boolean) => void;
  id: string;
}) {
  // ...
  return (
    <Modal open={modalOpen} onOpenChange={setModalOpen} title="Details">
      <div>...</div>
      <div>...</div>
      <div>...</div>
    </Modal>
  );
}
```

### Git

When finishing a task with code changes:

- stage only the relevant changes (not the full working tree / unrelated diffs); do not stage secrets (`.env`, credentials)
- draft a concise conventional commit message matching recent `git log` style (focus on why). **Always include a scope** (e.g. `feat(schedule): …`); use comma-separated scopes for a few areas (`chore(schedule, maps): …`); use `general` for repo-wide changes (`docs(general): …`)
- **Base the message on the full staged diff** (`git diff --cached` / all files being committed), not only the last edit in the chat. One commit = one message that covers the whole staged set.
- if the change is tied to a GitHub issue, put a trailer in the commit body: `Closes one-zero-eight/monorepo#123` when the commit closes the issue, or `Relates one-zero-eight/monorepo#123` when it only relates to it
- do **not** run `git commit` unless the user explicitly asks
