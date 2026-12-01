import type { Locator, Page } from "@playwright/test";
import type { FileRouteTypes } from "../src/app/route-tree.gen.ts";
import type { PersonaId } from "./personas.ts";
import type { VariantFilter } from "./variants.ts";

export type RoutePath = FileRouteTypes["fullPaths"];

export type Scenario = {
  /** Tells several scenarios of one route apart. */
  name?: string;
  /** What to open. Defaults to the route path; required for routes with params. */
  url?: string;
  /** Only the personas the page looks different for. */
  personas: PersonaId[];
  /** Restricts the variants (all by default). */
  variants?: VariantFilter;
  /** Restricts the variants per persona, e.g. the same auth wall everywhere. */
  personaVariants?: Partial<Record<PersonaId, VariantFilter>>;
  /** Interactions after the page is ready; each is a screenshot of its own. */
  states?: Record<string, (page: Page) => Promise<void>>;
  /** Extra localStorage entries (raw strings, as the app stores them). */
  storage?: Record<string, string>;
  /** Parts that change by themselves (build ids and so on): painted over. */
  mask?: (page: Page) => Locator[];
};

/** Every route of the app is either shot or skipped with a reason. */
export type RouteEntry = Scenario | Scenario[] | { skip: string };

export type Case = {
  /** Directory name of the screenshots: `<page>__<persona>[__<state>]`. */
  id: string;
  route: RoutePath;
  /** Human-readable page name: the URL or the scenario name. */
  page: string;
  url: string;
  persona: PersonaId;
  state: string | null;
  variants: VariantFilter | undefined;
  interact: ((page: Page) => Promise<void>) | null;
  storage: Record<string, string>;
  mask: ((page: Page) => Locator[]) | null;
};

function slug(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "root"
  );
}

function mergeFilters(
  a: VariantFilter | undefined,
  b: VariantFilter | undefined,
): VariantFilter | undefined {
  if (!a) return b;
  if (!b) return a;
  return {
    viewports:
      a.viewports && b.viewports
        ? a.viewports.filter((item) => b.viewports!.includes(item))
        : (a.viewports ?? b.viewports),
    themes:
      a.themes && b.themes
        ? a.themes.filter((item) => b.themes!.includes(item))
        : (a.themes ?? b.themes),
    locales:
      a.locales && b.locales
        ? a.locales.filter((item) => b.locales!.includes(item))
        : (a.locales ?? b.locales),
  };
}

export function expandCases(routes: Record<RoutePath, RouteEntry>): Case[] {
  const cases: Case[] = [];
  for (const [route, entry] of Object.entries(routes) as [
    RoutePath,
    RouteEntry,
  ][]) {
    if ("skip" in entry) continue;
    for (const scenario of Array.isArray(entry) ? entry : [entry]) {
      if (!scenario.url && route.includes("$")) {
        throw new Error(`Scenario for ${route} needs a url with real params`);
      }
      const url = scenario.url ?? route;
      const page = scenario.name ? `${route} (${scenario.name})` : url;
      const pageSlug = slug(scenario.name ? `${route}-${scenario.name}` : url);
      const states: [string | null, Case["interact"]][] = [
        [null, null],
        ...Object.entries(scenario.states ?? {}),
      ];
      for (const persona of scenario.personas) {
        for (const [state, interact] of states) {
          cases.push({
            id: [pageSlug, persona, state && slug(state)]
              .filter(Boolean)
              .join("__"),
            route,
            page,
            url,
            persona,
            state,
            variants: mergeFilters(
              scenario.variants,
              scenario.personaVariants?.[persona],
            ),
            interact,
            storage: scenario.storage ?? {},
            mask: scenario.mask ?? null,
          });
        }
      }
    }
  }

  const ids = new Set<string>();
  for (const item of cases) {
    if (ids.has(item.id)) throw new Error(`Duplicate case id: ${item.id}`);
    ids.add(item.id);
  }
  return cases;
}
