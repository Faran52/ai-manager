import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { TurnFrame } from './TurnFrame';

describe('TurnFrame', () => {
  test('marks an assistant turn with the agent circle', () => {
    render(<TurnFrame speaker="assistant" agent="claude">reply</TurnFrame>);

    const mark = screen.getByText('CC');

    const attribute = mark.getAttribute('data-agent');
    expect(attribute).toBe('claude');
    const replyText = screen.getByText('reply');
    expect(replyText).toBeDefined();
    const turnFrameAssistant = document.querySelector('[data-turn-frame="assistant"]');
    expect(turnFrameAssistant).not.toBeNull();
  });

  test('marks a user turn without the agent circle', () => {
    render(<TurnFrame speaker="user" agent="claude">question</TurnFrame>);

    const questionText = screen.getByText('question');
    expect(questionText).toBeDefined();
    const turnFrameUser = document.querySelector('[data-turn-frame="user"]');
    expect(turnFrameUser).not.toBeNull();
    const ccText = screen.queryByText('CC');
    expect(ccText).toBeNull();
  });

  test('drops the mark on a continued turn', () => {
    render(
      <TurnFrame
        speaker="assistant"
        agent="claude"
        continued
      >
        more
      </TurnFrame>,
    );

    const moreText = screen.getByText('more');
    expect(moreText).toBeDefined();
    const ccText = screen.queryByText('CC');
    expect(ccText).toBeNull();
  });
});
