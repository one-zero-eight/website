import { useLingui } from "@lingui/react";
import Mcp from "./mcp.mdx";
import McpRu from "./mcp.ru.mdx";

export function CatixMcp() {
  const { i18n } = useLingui();
  return (
    <div className="prose mx-auto px-4 py-4 lg:py-16">
      {i18n.locale === "ru" ? <McpRu /> : <Mcp />}
    </div>
  );
}
