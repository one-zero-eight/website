import { expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cases } from "./scenarios.ts";
import { buildHandlers, buildAccountUser } from "./mocks/handlers/index.ts";
import { getPersona } from "./personas.ts";
import { captureFullHeight, waitForReady } from "./support/capture.ts";
import {
  FIXED_TIME,
  initialStorage,
  pageInitScript,
  stabilizeCss,
} from "./support/environment.ts";
import { enableNetwork, trackInflight } from "./support/network.ts";
import { getVariant, matchesVariant } from "./variants.ts";
import type { CaseMeta } from "./support/meta.ts";
import { outputDir, strict } from "./support/options.ts";

for (const item of cases) {
  test(item.id, async ({ context, page }, testInfo) => {
    const variant = getVariant(testInfo.project.name);
    test.skip(!matchesVariant(item.variants, variant), "Not in this variant");

    const persona = getPersona(item.persona);
    const network = await enableNetwork(context, buildHandlers(persona));
    await context.clock.setFixedTime(FIXED_TIME);
    await context.addInitScript(pageInitScript, {
      storage: {
        ...initialStorage(persona, variant, buildAccountUser(persona)),
        ...item.storage,
      },
      css: stabilizeCss,
    });

    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });

    const inflight = trackInflight(page);
    await page.goto(item.url);
    const problems = await waitForReady(page, inflight);
    if (item.interact) {
      await item.interact(page);
      problems.push(...(await waitForReady(page, inflight)));
    }

    const file = path.join(outputDir, "shots", item.id, `${variant.id}.png`);
    mkdirSync(path.dirname(file), { recursive: true });
    const { stable } = await captureFullHeight(
      page,
      inflight,
      file,
      item.mask?.(page) ?? [],
    );
    if (!stable)
      problems.push("The page kept changing: consecutive screenshots differ");

    const meta: CaseMeta = {
      id: item.id,
      page: item.page,
      route: item.route,
      url: item.url,
      persona: item.persona,
      state: item.state,
      variant: variant.id,
      problems,
      unmocked: [...new Set(network.unmocked)],
      pageErrors,
      consoleErrors,
    };
    const metaFile = path.join(
      outputDir,
      "meta",
      item.id,
      `${variant.id}.json`,
    );
    mkdirSync(path.dirname(metaFile), { recursive: true });
    writeFileSync(metaFile, JSON.stringify(meta, null, 2));

    if (strict) {
      expect(meta.unmocked, "Requests without a mock").toEqual([]);
      expect(meta.pageErrors, "Uncaught errors on the page").toEqual([]);
      expect(meta.problems, "The page did not settle").toEqual([]);
    }
  });
}
