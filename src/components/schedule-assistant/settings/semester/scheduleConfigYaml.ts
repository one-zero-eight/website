import type { SchemaScheduleConfig } from "@/api/schedule-assistant/types.ts";
import { stringify } from "yaml";

const schemaUrl =
  "https://raw.githubusercontent.com/one-zero-eight/monorepo/main/src/schedule_assistant/schedule-config.schema.yaml";

export function serializeScheduleConfig({
  $schema: _schema,
  ...config
}: SchemaScheduleConfig) {
  // PyYAML interprets unquoted times like 10:30 as base-60 integers.
  const body = stringify(
    { $schema: schemaUrl, ...config },
    { compat: "yaml-1.1" },
  );
  return `# yaml-language-server: $schema=${schemaUrl}\n${body}`;
}

export function downloadConfig(config: SchemaScheduleConfig, filename: string) {
  const blob = new Blob([serializeScheduleConfig(config)], {
    type: "application/x-yaml;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
