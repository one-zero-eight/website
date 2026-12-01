/** What a test records about a screenshot, next to it. */
export type CaseMeta = {
  id: string;
  page: string;
  route: string;
  url: string;
  persona: string;
  state: string | null;
  variant: string;
  problems: string[];
  unmocked: string[];
  pageErrors: string[];
  consoleErrors: string[];
};
