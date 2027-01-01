// StyleX compiles these calls away and throws on a value it cannot read, which a mutant always is.
import { declareValuePlugin, PluginKind } from '@stryker-mutator/api/plugin';

const COMPILED = /^(?:create|createTheme|defineConsts|defineMarker|defineVars|keyframes|positionTry)$/u;

const isStyleXCall = (path) => {
  if (!path.isCallExpression()) {
    return false;
  }

  const { callee } = path.node;

  return callee.type === 'MemberExpression'
    && callee.object.name === 'stylex'
    && COMPILED.test(callee.property.name);
};

// A constant that only styles read is compiled away with them.
const isStyleConstant = (path) => {
  if (!path.isVariableDeclarator() || path.node.id.type !== 'Identifier') {
    return false;
  }

  const references = path.scope.getBinding(path.node.id.name)?.referencePaths ?? [];

  return references.length > 0 && references
    .every((reference) => {
      return reference.findParent(isStyleXCall) !== null;
    });
};

const shouldIgnore = (path) => {
  return isStyleXCall(path) || isStyleConstant(path) ? 'StyleX compiles it away.' : undefined;
};

export const strykerPlugins = [declareValuePlugin(PluginKind.Ignore, 'stylex', { shouldIgnore })];
