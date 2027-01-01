import {
  mkdir,
  mkdtemp,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { writeSession } from '@mocks/claudeSessionFixtures';

interface Chat {
  readonly id: string;
  readonly project: string;
  readonly prompt: string;
  readonly reply: string;
}

export interface Home {
  readonly path: string;
  readonly files: Readonly<Record<string, string>>;
}

const CHATS: readonly Chat[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    project: 'shop',
    prompt: 'Add a basket to the shop',
    reply: 'The basket holds three apples now.',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    project: 'shop',
    prompt: 'Fix the checkout button',
    reply: 'The button answers the first click.',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    project: 'garden',
    prompt: 'Plan the spring beds',
    reply: 'Tulips go along the fence.',
  },
];

// A home folder with two projects and three chats in it, as Claude Code leaves them.
export const createHome = async (): Promise<Home> => {
  const temp = tmpdir();
  const path = await mkdtemp(join(temp, 'ai-manager-e2e-'));
  const files: Record<string, string> = {};

  for (const chat of CHATS) {
    const cwd = join(path, 'code', chat.project);
    const shared = {
      cwd,
      sessionId: chat.id,
      version: '2.0.0',
    };

    await mkdir(cwd, { recursive: true });

    files[chat.prompt] = await writeSession(
      join(path, '.claude'),
      cwd.replaceAll(/[^a-zA-Z0-9]/gu, '-'),
      `${chat.id}.jsonl`,
      [
        {
          ...shared,
          type: 'user',
          uuid: `${chat.id}-1`,
          timestamp: '2026-05-04T09:00:00.000Z',
          message: {
            role: 'user',
            content: chat.prompt,
          },
        },
        {
          ...shared,
          type: 'assistant',
          uuid: `${chat.id}-2`,
          parentUuid: `${chat.id}-1`,
          timestamp: '2026-05-04T09:00:05.000Z',
          message: {
            role: 'assistant',
            model: 'claude-opus-5-6',
            content: [{
              type: 'text',
              text: chat.reply,
            }],
            usage: {
              input_tokens: 1200,
              output_tokens: 300,
            },
          },
        },
      ],
    );
  }

  const home: Home = {
    path,
    files,
  };

  return home;
};
