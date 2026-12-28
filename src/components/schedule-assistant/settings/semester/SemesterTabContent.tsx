import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $scheduleAssistant } from "@/api/schedule-assistant";
import type { SchemaScheduleConfig } from "@/api/schedule-assistant/types.ts";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import type { ConfigLoadResult } from "@/components/schedule-assistant/settings/ConfigLoadModal.tsx";
import {
  useConfig,
  useUploadScheduleConfigYamlMutation,
} from "@/components/schedule-assistant/config/useConfig.tsx";
import { ConfigLoadModal } from "@/components/schedule-assistant/settings/ConfigLoadModal.tsx";
import { SemesterDetails } from "@/components/schedule-assistant/settings/SettingsSidebarDetails.tsx";
import { TermsManager } from "@/components/schedule-assistant/terms/TermsManager.tsx";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { stringify } from "yaml";

function downloadConfig(config: SchemaScheduleConfig, filename: string) {
  const blob = new Blob([stringify(config)], {
    type: "application/x-yaml;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SemesterTabContent() {
  const queryClient = useQueryClient();
  const termId = useTermId();
  const { config } = useConfig();
  const { mutateAsync: uploadConfigYaml, isPending: isUploading } =
    useUploadScheduleConfigYamlMutation();
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);

  async function loadConfigFiles(
    configFile: File | null,
  ): Promise<ConfigLoadResult> {
    if (!configFile) {
      return { ok: false, message: "Выберите файл config.yaml." };
    }
    const params = { path: { term_id: termId } };
    try {
      const currentConfig = await queryClient.fetchQuery({
        ...$scheduleAssistant.queryOptions(
          "get",
          "/terms/{term_id}/schedule-config/",
          { params },
        ),
        staleTime: 0,
      });
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      downloadConfig(currentConfig, `config-${termId}-${timestamp}.yaml`);
    } catch (e: unknown) {
      return {
        ok: false,
        message: `Не удалось создать резервную копию. Загрузка отменена: ${formatApiErrorMessage(e)}`,
      };
    }

    try {
      await uploadConfigYaml({ params, body: await configFile.text() });
      return { ok: true };
    } catch (e: unknown) {
      return {
        ok: false,
        message: `Ошибка загрузки YAML: ${formatApiErrorMessage(e)}`,
      };
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-1 pt-0.5 pb-2">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base-content text-base font-semibold">
            Семестр и общие параметры
          </h3>
          <TermsManager />
        </div>
        <div className="border-base-300 bg-base-100 rounded-box border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isUploading}
              onClick={() => setIsLoadModalOpen(true)}
            >
              Загрузить конфигурацию
            </button>
            <button
              type="button"
              className="btn btn-outline btn-secondary btn-sm"
              disabled={!config}
              onClick={() => config && downloadConfig(config, "config.yaml")}
            >
              Выгрузить конфигурацию
            </button>
          </div>
        </div>
        <ConfigLoadModal
          open={isLoadModalOpen}
          onOpenChange={setIsLoadModalOpen}
          onLoad={loadConfigFiles}
        />
        <SemesterDetails />
      </section>
    </div>
  );
}
