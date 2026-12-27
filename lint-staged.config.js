// Cheapest check first. The typecheck reads the whole project and reports only the staged files.
const checkScripts = (stagedFiles) => {
  const files = stagedFiles.join(' ');
  const commands = [
    `node scripts/checkBannedPatterns.ts ${files}`,
    `eslint ${files} --fix`,
    `node scripts/typecheckStaged.ts ${files}`,
  ];

  return commands;
};

const config = {
  '*.{ts,tsx,mts,cts}': checkScripts,
  '*.css': ['stylelint --fix'],
};

export default config;
