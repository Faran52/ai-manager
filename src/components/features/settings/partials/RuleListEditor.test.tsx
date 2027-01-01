import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { RuleListEditor } from './RuleListEditor';

const renderEditor = (rules: readonly string[], onChange = vi.fn()) => {
  render(
    <RuleListEditor
      label="Allowed"
      hint="Tools that run without a prompt."
      placeholder="Bash(git status:*)"
      rules={rules}
      onChange={onChange}
    />,
  );

  return onChange;
};

test('lists the rules it was given with their heading', () => {
  renderEditor(['Bash(ls:*)']);

  const allowedText = screen.getByText('Allowed');
  expect(allowedText).toBeDefined();
  const bashLsText = screen.getByText('Bash(ls:*)');
  expect(bashLsText).toBeDefined();
});

test('keeps the field behind Add and closes it again on cancel', async () => {
  renderEditor([]);

  const addARuleControl = screen.queryByLabelText('Add a rule to Allowed');
  expect(addARuleControl).toBeNull();

  await userEvent.click(screen.getByTitle('Add a rule to Allowed'));
  const addAAddARuleControl = screen.getByLabelText('Add a rule to Allowed');
  expect(addAAddARuleControl).toBeDefined();

  await userEvent.click(screen.getByText('Cancel'));
  const secondAddARuleControl = screen.queryByLabelText('Add a rule to Allowed');
  expect(secondAddARuleControl).toBeNull();
});

test('adds a trimmed rule on Enter and closes the field', async () => {
  const onChange = renderEditor([]);

  await userEvent.click(screen.getByTitle('Add a rule to Allowed'));
  await userEvent.type(screen.getByLabelText('Add a rule to Allowed'), '  Bash(ls:*)  {Enter}');

  expect(onChange).toHaveBeenCalledWith(['Bash(ls:*)']);
  const addARuleControl = screen.queryByLabelText('Add a rule to Allowed');
  expect(addARuleControl).toBeNull();
});

test('refuses a blank and a duplicate rule', async () => {
  const onChange = renderEditor(['Bash(ls:*)']);

  await userEvent.click(screen.getByTitle('Add a rule to Allowed'));
  const field = screen.getByLabelText('Add a rule to Allowed');

  const addButton = screen.queryByText('Add');
  expect(addButton).toBeNull();

  await userEvent.type(field, 'Bash(ls:*)');
  const addButtonAfterDuplicate = screen.queryByText('Add');
  expect(addButtonAfterDuplicate).toBeNull();

  await userEvent.type(field, '{Enter}');
  expect(onChange).not.toHaveBeenCalled();
});

test('removes the rule it is asked to', async () => {
  const onChange = renderEditor(['Bash(ls:*)', 'Bash(rm:*)']);

  await userEvent.click(screen.getByLabelText('Remove Bash(rm:*)'));

  expect(onChange).toHaveBeenCalledWith(['Bash(ls:*)']);
});

test('a cut rule reads left to right and keeps its full text in a title', () => {
  const rule = `Bash(${'long-'.repeat(40)})`;
  renderEditor([rule]);

  const { dir } = screen.getByTitle(rule);
  expect(dir).toBe('ltr');
});
