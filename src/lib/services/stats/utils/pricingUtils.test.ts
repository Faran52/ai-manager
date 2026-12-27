import { median, summarizePricing } from './pricingUtils';

test('prices missing costs from the median observed rate for the same model', () => {
  const summary = summarizePricing([
    {
      model: 'priced',
      inputTokens: 100,
      outputTokens: 0,
      costUsd: 1,
    },
    {
      model: 'priced',
      inputTokens: 100,
      outputTokens: 0,
      costUsd: 1,
    },
    {
      model: 'priced',
      inputTokens: 100,
      outputTokens: 0,
      costUsd: 100,
    },
    {
      model: 'priced',
      inputTokens: 50,
      outputTokens: 50,
    },
  ]);

  expect(summary.models[0]).toEqual({
    model: 'priced',
    requests: 4,
    inputTokens: 350,
    outputTokens: 50,
    costUsd: 103,
  });
});

test('keeps a model without an observed rate unpriced and omits its cost', () => {
  const summary = summarizePricing([
    {
      model: 'unknown',
      inputTokens: 20,
      outputTokens: 10,
    },
  ]);

  expect(summary.models[0]).toEqual({
    model: 'unknown',
    requests: 1,
    inputTokens: 20,
    outputTokens: 10,
  });

  expect(summary.costUsd).toBe(0);
});

test('sums the costs a transcript reported itself', () => {
  const summary = summarizePricing([
    {
      model: 'exact',
      inputTokens: 2,
      outputTokens: 3,
      costUsd: 0.5,
    },
  ]);

  expect(summary.models[0]?.costUsd).toBe(0.5);
});

test('guards invalid tokens and costs without producing invalid arithmetic', () => {
  const summary = summarizePricing([
    {
      model: 'guarded',
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 1,
    },
    {
      model: 'guarded',
      inputTokens: -1,
      outputTokens: Number.NaN,
      costUsd: -1,
    },
  ]);

  expect(summary.models[0]?.costUsd).toBeUndefined();
  const finite = Number.isFinite(summary.costUsd);
  expect(finite).toBe(true);
  expect(summary.costUsd).toBeGreaterThanOrEqual(0);
});

test('takes the midpoint for an even sample and ignores invalid values', () => {
  const secondMedian = median([
    Number.NaN,
    -1,
    2,
    4,
  ]);
  expect(secondMedian).toBe(3);

  const thirdMedian = median([]);
  expect(thirdMedian).toBeUndefined();
});

test('prices a model Claude Code billed but the transcript never costed', () => {
  const summary = summarizePricing([
    {
      model: 'claude-opus-5',
      inputTokens: 900,
      outputTokens: 100,
    },
  ], new Map([['claude-opus-5[1m]', {
    costUsd: 5,
    billedTokens: 1000,
  }]]));

  expect(summary.models[0]?.costUsd).toBeCloseTo(5);
});

test('folds context tiers of one model into a single rate', () => {
  const summary = summarizePricing([
    {
      model: 'claude-opus-5',
      inputTokens: 100,
      outputTokens: 0,
    },
  ], new Map([
    ['claude-opus-5[1m]', {
      costUsd: 30,
      billedTokens: 100,
    }],
    ['claude-opus-5', {
      costUsd: 10,
      billedTokens: 100,
    }],
  ]));

  expect(summary.models[0]?.costUsd).toBeCloseTo(20);
});

test('leaves a model unpriced when the billed record carries no cost', () => {
  const summary = summarizePricing([
    {
      model: 'nemotron-free',
      inputTokens: 100,
      outputTokens: 0,
    },
  ], new Map([['nemotron-free', {
    costUsd: 0,
    billedTokens: 100,
  }]]));

  expect(summary.models[0]?.costUsd).toBeUndefined();
});

test('prefers a cost the transcript reported over the billed record', () => {
  const summary = summarizePricing([
    {
      model: 'claude-opus-5',
      inputTokens: 100,
      outputTokens: 0,
      costUsd: 1,
    },
  ], new Map([['claude-opus-5[1m]', {
    costUsd: 999,
    billedTokens: 100,
  }]]));

  expect(summary.models[0]?.costUsd).toBeCloseTo(1);
});

test('orders models by the tokens they used, not by what they cost', () => {
  const summary = summarizePricing([
    {
      model: 'dear',
      inputTokens: 1,
      outputTokens: 1,
      costUsd: 9,
    },
    {
      model: 'busy',
      inputTokens: 50,
      outputTokens: 50,
      costUsd: 1,
    },
  ]);

  const mapped = summary.models
    .map((entry) => {
      return entry.model;
    });
  expect(mapped).toEqual(['busy', 'dear']);
});
