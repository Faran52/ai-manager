import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { isJsonObject, parseJsonContainer } from '@utils/jsonUtils';

import type { JsonObject } from '@utils/jsonUtils';

export interface ModelUsage {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cacheReadTokens: number;
  readonly cacheCreationTokens: number;
  readonly costUsd: number;
}

export interface ModelCost {
  readonly costUsd: number;
  readonly billedTokens: number;
}

export interface ProjectTrust {
  readonly trusted: boolean;
  readonly onboarded: boolean;
  readonly known: boolean;
}

const numberAt = (record: JsonObject, key: string): number => {
  const value = record[key];

  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
};

const modelsFrom = (entry: JsonObject): readonly ModelUsage[] => {
  const usage = entry.lastModelUsage;

  if (!isJsonObject(usage)) {
    return [];
  }

  return Object.entries(usage).flatMap(([model, value]) => {
    if (!isJsonObject(value)) {
      return [];
    }

    return [{
      model,
      inputTokens: numberAt(value, 'inputTokens'),
      outputTokens: numberAt(value, 'outputTokens'),
      cacheReadTokens: numberAt(value, 'cacheReadInputTokens'),
      cacheCreationTokens: numberAt(value, 'cacheCreationInputTokens'),
      costUsd: numberAt(value, 'costUSD'),
    }];
  });
};

const projects = async (home: string): Promise<JsonObject | undefined> => {
  try {
    const parsed = parseJsonContainer(await readFile(join(home, '.claude.json'), 'utf8'));
    const known = isJsonObject(parsed) ? parsed.projects : undefined;

    return isJsonObject(known) ? known : undefined;
  }
  catch {
    return undefined;
  }
};

const projectEntry = async (projectPath: string, home: string): Promise<JsonObject | undefined> => {
  const entry = (await projects(home))?.[projectPath];

  return isJsonObject(entry) ? entry : undefined;
};

/*
 * Only the ratio is wanted: lastModelUsage holds one session's running total, so a
 * cost per token divides the scale out. Model keys carry the tier: opus-5[1m].
 */
export const readModelCosts = async (
  home = homedir(),
): Promise<ReadonlyMap<string, ModelCost>> => {
  const costs = new Map<string, ModelCost>();

  for (const entry of Object.values((await projects(home)) ?? {})) {
    if (!isJsonObject(entry)) {
      continue;
    }

    for (const model of modelsFrom(entry)) {
      const running = costs.get(model.model);

      costs.set(model.model, {
        costUsd: (running?.costUsd ?? 0) + model.costUsd,
        billedTokens: (running?.billedTokens ?? 0)
          + model.inputTokens
          + model.outputTokens
          + model.cacheReadTokens
          + model.cacheCreationTokens,
      });
    }
  }

  return costs;
};

// Whether Claude Code has seen this project, and whether it was ever trusted.
export const readProjectTrust = async (
  projectPath: string,
  home = homedir(),
): Promise<ProjectTrust> => {
  const entry = await projectEntry(projectPath, home);

  return {
    known: entry != null,
    trusted: entry?.hasTrustDialogAccepted === true,
    onboarded: entry?.hasCompletedProjectOnboarding === true,
  };
};
