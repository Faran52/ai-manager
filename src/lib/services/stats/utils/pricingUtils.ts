import { sumBy } from 'es-toolkit';

import type { ModelCost } from '../../agents/agentsService';

export interface PricingEntry {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd?: number | undefined;
}

export interface PricedModelUsage {
  readonly model: string;
  readonly requests: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd?: number | undefined;
}

export interface PricingSummary {
  readonly models: readonly PricedModelUsage[];
  readonly costUsd: number;
}

interface ModelRate {
  readonly inputUsdPerToken: number;
  readonly outputUsdPerToken: number;
}

const safeTokens = (tokens: number): number => {
  return Number.isFinite(tokens) && tokens > 0 ? tokens : 0;
};

const safeCost = (costUsd: number | undefined): number | undefined => {
  return costUsd != null && Number.isFinite(costUsd) && costUsd >= 0 ? costUsd : undefined;
};

/*
 * Claude Code bills against a name carrying the context tier, a transcript
 * records the bare name, so folding the tier away lets the two meet. Blending
 * two tiers beats no rate. ponytail: split once a transcript records the tier.
 */
const modelKey = (model: string): string => {
  const tier = model.indexOf('[');

  return tier === -1 || !model.endsWith(']') ? model : model.slice(0, tier);
};

const billedRates = (costs: ReadonlyMap<string, ModelCost>): ReadonlyMap<string, ModelRate> => {
  const folded = new Map<string, ModelCost>();

  for (const [model, cost] of costs) {
    const key = modelKey(model);
    const running = folded.get(key);

    folded.set(key, {
      costUsd: (running?.costUsd ?? 0) + cost.costUsd,
      billedTokens: (running?.billedTokens ?? 0) + cost.billedTokens,
    });
  }

  const flattened = [...folded]
    .flatMap(([model, cost]) => {
      const rate = safeCost(cost.costUsd);

      if (rate == null || rate === 0 || safeTokens(cost.billedTokens) === 0) {
        return [];
      }

      const pair = [[model, {
        inputUsdPerToken: rate / cost.billedTokens,
        outputUsdPerToken: rate / cost.billedTokens,
      }] as const];
      return pair;
    });
  return new Map(flattened);
};

export const median = (values: readonly number[]): number | undefined => {
  const sorted = values
    .filter((value) => {
      return Number.isFinite(value) && value >= 0;
    })
    .sort((left, right) => {
      return left - right;
    });
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle];

  if (upper == null) {
    return undefined;
  }

  if (sorted.length % 2 === 1) {
    return upper;
  }

  return sorted
    .slice(middle - 1, middle + 1)
    .reduce((total, value) => {
      return total + value;
    }, 0) / 2;
};

const observedRate = (entries: readonly PricingEntry[]): ModelRate | undefined => {
  const samples = entries
    .flatMap((entry) => {
      const inputTokens = safeTokens(entry.inputTokens);
      const outputTokens = safeTokens(entry.outputTokens);
      const billedTokens = inputTokens + outputTokens;
      const costUsd = safeCost(entry.costUsd);

      const pair = costUsd == null || billedTokens === 0 ? [] : [costUsd / billedTokens];
      return pair;
    });
  const rate = median(samples);

  const modelRate: ModelRate | undefined = rate == null
    ? undefined
    : {
        inputUsdPerToken: rate,
        outputUsdPerToken: rate,
      };
  return modelRate;
};

const summarizeModel = (
  model: string,
  entries: readonly PricingEntry[],
  billed: ReadonlyMap<string, ModelRate>,
): PricedModelUsage => {
  const rate = observedRate(entries) ?? billed.get(modelKey(model));
  const inputTokens = sumBy(entries, (entry) => {
    return safeTokens(entry.inputTokens);
  });
  const outputTokens = sumBy(entries, (entry) => {
    return safeTokens(entry.outputTokens);
  });

  if (rate == null) {
    const pricedModelUsage: PricedModelUsage = {
      model,
      requests: entries.length,
      inputTokens,
      outputTokens,
    };
    return pricedModelUsage;
  }

  const costUsd = entries
    .reduce((total, entry) => {
      const entryInput = safeTokens(entry.inputTokens);
      const entryOutput = safeTokens(entry.outputTokens);
      const reportedCost = safeCost(entry.costUsd);

      if (reportedCost != null) {
        return total + reportedCost;
      }

      return total
        + entryInput * rate.inputUsdPerToken
        + entryOutput * rate.outputUsdPerToken;
    }, 0);

  const modelUsage: PricedModelUsage = {
    model,
    requests: entries.length,
    inputTokens,
    outputTokens,
    costUsd,
  };
  return modelUsage;
};

export const summarizePricing = (
  entries: readonly PricingEntry[],
  costs: ReadonlyMap<string, ModelCost> = new Map(),
): PricingSummary => {
  const billed = billedRates(costs);
  const byModel = new Map<string, PricingEntry[]>();

  for (const entry of entries) {
    const modelEntries = byModel.get(entry.model) ?? [];

    modelEntries.push(entry);
    byModel.set(entry.model, modelEntries);
  }

  const models = [...byModel.entries()]
    .map(([model, modelEntries]) => {
      return summarizeModel(model, modelEntries, billed);
    })
    .sort((left, right) => {
      return right.inputTokens + right.outputTokens - left.inputTokens - left.outputTokens;
    });

  const pricingSummary: PricingSummary = {
    models,
    costUsd: sumBy(models, (model) => {
      return (model.costUsd ?? 0);
    }),
  };
  return pricingSummary;
};
