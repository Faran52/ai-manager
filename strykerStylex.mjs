// StyleX compiles these calls away and throws on a value it cannot read, which a mutant always is.
import { declareValuePlugin, PluginKind } from '@stryker-mutator/api/plugin';

const COMPILED = /^(?:create|createTheme|defineConsts|defineMarker|defineVars|keyframes|positionTry)$/u;

const shouldIgnore = (path) => {
  if (!path.isCallExpression()) {
    return undefined;
  }

  const { callee } = path.node;
  const isStyleX = callee.type === 'MemberExpression'
    && callee.object.name === 'stylex'
    && COMPILED.test(callee.property.name);

  return isStyleX ? 'StyleX compiles it away.' : undefined;
};

export const strykerPlugins = [declareValuePlugin(PluginKind.Ignore, 'stylex', { shouldIgnore })];
