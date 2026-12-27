import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  fileURLName,
  humanPreview,
  humanTitle,
} from './titleUtils';

describe('humanTitle', () => {
  test('passes plain text through trimmed', () => {
    const realQuestionHumanTitle = humanTitle('  Real question  ');
    expect(realQuestionHumanTitle).toBe('Real question');
  });

  test('yields undefined for empty, blank and missing text', () => {
    const secondHumanTitle = humanTitle('');
    expect(secondHumanTitle).toBeUndefined();
    const thirdHumanTitle = humanTitle('   ');
    expect(thirdHumanTitle).toBeUndefined();
    const fourthHumanTitle = humanTitle(null);
    expect(fourthHumanTitle).toBeUndefined();
    const fifthHumanTitle = humanTitle(undefined);
    expect(fifthHumanTitle).toBeUndefined();
  });

  test('reduces a file URL to its base name', () => {
    const fileUsersHumanTitle = humanTitle('file:///Users/dev/Reports/DNCR_Screen.png');
    expect(fileUsersHumanTitle).toBe('DNCR_Screen.png');
  });

  test('yields undefined for bare and malformed file URLs', () => {
    const fileHumanTitle = humanTitle('file://');
    expect(fileHumanTitle).toBeUndefined();
    const fileZzHumanTitle = humanTitle('file://%zz');
    expect(fileZzHumanTitle).toBeUndefined();
  });
});

describe('fileURLName', () => {
  test('reads the base name and survives junk input', () => {
    const fileAFileURLName = fileURLName('file:///a/b/c.txt');
    expect(fileAFileURLName).toBe('c.txt');
    const notAFileURLName = fileURLName('not-a-url');
    expect(notAFileURLName).toBeUndefined();
  });
});

describe('humanPreview', () => {
  test('collapses whitespace before clamping', () => {
    const aBHumanPreview = humanPreview('  a\n\nb\tc  ', 10);
    expect(aBHumanPreview).toBe('a b c');
  });

  test('truncates with an ellipsis at the limit', () => {
    const abcdefghijHumanPreview = humanPreview('abcdefghij', 4);
    expect(abcdefghijHumanPreview).toBe('abc…');
  });

  test('reduces a file URL preview to its base name', () => {
    const fileXHumanPreview = humanPreview('file:///x/report.pdf', 40);
    expect(fileXHumanPreview).toBe('report.pdf');
  });

  test('yields undefined when nothing usable remains', () => {
    const secondHumanPreview = humanPreview('', 10);
    expect(secondHumanPreview).toBeUndefined();
    const thirdHumanPreview = humanPreview('   ', 10);
    expect(thirdHumanPreview).toBeUndefined();
    const fileHumanPreview = humanPreview('file://', 10);
    expect(fileHumanPreview).toBeUndefined();
  });
});
