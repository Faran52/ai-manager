import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SetupGroup } from './SetupGroup';

test('labels its values', () => {
  render(
    <dl>
      <SetupGroup label="MCP servers">
        <span>filesystem</span>
      </SetupGroup>
    </dl>,
  );

  expect(screen.getByText('MCP servers').tagName).toBe('DT');
  expect(screen.getByText('filesystem').closest('dd')).not.toBeNull();
});
