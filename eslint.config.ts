import { linteljs } from '@linteljs/eslint-config';
import { stylex } from '@linteljs/eslint-config/stylex';

interface StyleOptions {
  readonly propLimits: object;
}

const config = await linteljs({
  root: import.meta.dirname,
  framework: 'react',
  testing: 'vitest',
  styling: 'tailwind',
  html: true,
  tailwind: { entryPoint: './src/styles/global.css' },
  ignores: [
    'dist/**',
    'coverage/**',
    '.claude/**',
    'docs/mocks/**',
  ],
  naming: {
    'src/!(*.d|*.test|*.spec).ts': 'CAMEL_CASE',
    'src/**/!(*.d|*.test|*.spec).ts': 'CAMEL_CASE',
    'src/**/*.d.ts': '@(+([a-z0-9])*(-+([a-z0-9]))|+([a-z])*([a-zA-Z0-9]))',
    'src/**/*.tsx': '!([a-z]*[A-Z]*)',
  },
  folderNaming: {
    'src/**/': String.raw`@(+([a-z0-9])*(-+([a-z0-9]))|__tests__|\[*\]|\(*\)|{*})`,
  },
});

/*
 * Placement, which the naming rules above cannot see. A component folder holds
 * components; every other module is a named bucket, so the convention stops
 * being prose that rots: constants.ts, utils/*Utils.ts, hooks/use*.ts, or a
 * *Service.ts entry point.
 */
const placement = {
  name: 'ai-manager/component-module-placement',
  files: ['src/components/**/*.ts'],
  ignores: ['src/components/**/*.test.ts'],
  rules: {
    'check-file/filename-naming-convention': [
      'error',
      { 'src/components/**/*.ts': '@(index|constants|*Utils|use*|*Service)' },
      {
        errorMessage:
          'A .ts file under components must be index.ts, constants.ts, *Utils.ts, use*.ts or *Service.ts.',
      },
    ],
    'check-file/folder-match-with-fex': [
      'error',
      {
        'use*.ts': '**/hooks/',
        '*Utils.ts': '**/utils/',
      },
      { errorMessage: 'This file belongs in {{ folderPattern }}, not "{{ targetPath }}".' },
    ],
  },
};

const VALID_STYLES = '@stylexjs/valid-styles';

// Chromium knows match-parent only by its prefixed name, which the rule's own list lacks.
const textAlign = {
  limit: [
    'start',
    'end',
    'left',
    'right',
    'center',
    'justify',
    '-webkit-match-parent',
  ],
  reason: 'Use a text-align value Chromium supports.',
};

const isStyleOptions = (value: unknown): value is StyleOptions => {
  return typeof value === 'object' && value !== null && 'propLimits' in value;
};

const styleRules = stylex()
  .map((entry) => {
    const setting = entry.rules?.[VALID_STYLES];
    const options = Array.isArray(setting) ? setting.find(isStyleOptions) : undefined;

    if (options == null) {
      return entry;
    }

    const propLimits = {
      ...options.propLimits,
      textAlign,
    };
    const extended = {
      ...options,
      propLimits,
    };
    const rules = {
      ...entry.rules,
      [VALID_STYLES]: ['error', extended],
    };
    const taught = {
      ...entry,
      rules,
    };
    return taught;
  });

const rules = [
  ...config,
  ...styleRules,
  placement,
];

export default rules;
