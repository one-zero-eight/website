import { Trans } from "@lingui/react/macro";
import { Link, ValidateLinkOptions } from "@tanstack/react-router";

export function CatixPageTabs() {
  return (
    <div className="border-base-300 flex shrink-0 flex-row gap-2 overflow-x-auto border-b px-1 whitespace-nowrap">
      <TabLink to="/catix">
        <Trans>Chat</Trans>
      </TabLink>
      <TabLink to="/catix/apps">
        <Trans>Applications</Trans>
      </TabLink>
      <TabLink to="/catix/mcp">MCP</TabLink>
      <TabLink to="/catix/how-it-works">
        <Trans>How it works?</Trans>
      </TabLink>
    </div>
  );
}

function TabLink(props: ValidateLinkOptions) {
  return (
    <Link
      className="px-3 py-2.5"
      activeOptions={{ exact: true, includeSearch: false }}
      activeProps={{ className: "border-b-2 border-b-primary" }}
      {...props}
    />
  );
}
