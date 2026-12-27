import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { HealthHeader } from './HealthHeader';

test('leads with the verdict, and the counts', () => {
  render(
    <HealthHeader
      configured={7}
      total={9}
      flagged={0}
      findingCount={0}
      trust={{
        known: true,
        trusted: true,
        onboarded: true,
      }}
    />,
  );

  expect(screen.getByRole('heading', { name: 'Configured agents look healthy' })).toBeDefined();
  expect(screen.getByText('7 of 9 set up')).toBeDefined();
  expect(screen.getByText('Trusted')).toBeDefined();
  expect(screen.queryByText(/setup problem/u)).toBeNull();
});

test('turns the verdict and the findings chip over to the warning', () => {
  render(
    <HealthHeader
      configured={7}
      total={9}
      flagged={2}
      findingCount={3}
      trust={{
        known: true,
        trusted: true,
        onboarded: true,
      }}
    />,
  );

  expect(screen.getByRole('heading', { name: '2 agents need attention' })).toBeDefined();
  expect(screen.getByText('3 setup problems')).toBeDefined();
});

test('calls a known but untrusted project restricted', () => {
  render(
    <HealthHeader
      configured={1}
      total={1}
      flagged={0}
      findingCount={0}
      trust={{
        known: true,
        trusted: false,
        onboarded: true,
      }}
    />,
  );

  expect(screen.getByText('Restricted')).toBeDefined();
});

test('calls trust unknown for a project never opened', () => {
  render(
    <HealthHeader
      configured={0}
      total={4}
      flagged={0}
      findingCount={0}
      trust={{
        known: false,
        trusted: false,
        onboarded: false,
      }}
    />,
  );

  expect(screen.getByText('0 of 4 set up')).toBeDefined();
  expect(screen.getByText('Unknown')).toBeDefined();
});
