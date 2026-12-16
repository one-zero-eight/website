import { useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useToast } from "@/components/toast";
import McpApps from "./mcp-apps.mdx";
import McpAppsRu from "./mcp-apps.ru.mdx";
import McpInfo from "./mcp.mdx";
import McpInfoRu from "./mcp.ru.mdx";

const MCP_ENDPOINT = "https://grand-tundra-5389.a.tuna.free/mcp";

export function CatixMcp() {
  const { i18n, t } = useLingui();
  const { showError } = useToast();
  const [copied, setCopied] = useState(false);
  const isRussian = i18n.locale === "ru";

  async function handleCopyEndpoint() {
    try {
      await navigator.clipboard.writeText(MCP_ENDPOINT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showError(
        t`Could not copy the MCP URL`,
        t`Copy it manually from the text above.`,
      );
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 lg:py-16">
      <div className="not-prose rounded-box border-base-300 mb-6 flex flex-wrap items-center justify-between gap-3 border p-4">
        <div className="min-w-0">
          <p className="text-base-content/70 mb-1 text-sm">
            <Trans>MCP endpoint</Trans>
          </p>
          <code className="break-all">{MCP_ENDPOINT}</code>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleCopyEndpoint}
        >
          {copied ? <Trans>Copied!</Trans> : <Trans>Copy URL</Trans>}
        </button>
      </div>
      <div className="prose prose-sm sm:prose-base prose-pre:whitespace-pre-wrap prose-pre:break-all wrap-anywhere">
        {isRussian ? (
          <>
            <McpInfoRu />
            <McpAppsRu />
          </>
        ) : (
          <>
            <McpInfo />
            <McpApps />
          </>
        )}
      </div>
    </div>
  );
}
