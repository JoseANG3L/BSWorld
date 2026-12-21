const excludedParents = new Set(['select', 'option', 'optgroup', 'datalist', 'textarea', 'title', 'script', 'style', 'svg', 'math', 'pre', 'code']);
const liveAttributes = new Set(['aria-label', 'title', 'placeholder', 'alt']);

export default function translationSafeJsx({ types: t }) {
  function wrapChildren(path, state) {
    const children = path.node.children;

    path.node.children = children.map(child => {
      const text = t.isJSXText(child) && child.value.trim();
      const expression = t.isJSXExpressionContainer(child) && !t.isJSXEmptyExpression(child.expression) &&
        !t.isJSXElement(child.expression) && !t.isJSXFragment(child.expression);
      if (!text && !expression) return child;
      state.translationTextUsed = true;
      const tag = t.jsxIdentifier(state.translationTextImport.name);
      return t.jsxElement(t.jsxOpeningElement(tag, []), t.jsxClosingElement(tag), [child]);
    });
  }

  function markAttributes(path, state) {
    path.node.openingElement.attributes = path.node.openingElement.attributes.map(attribute => {
      if (!t.isJSXAttribute(attribute) || !liveAttributes.has(attribute.name.name) ||
        !t.isJSXExpressionContainer(attribute.value) || t.isJSXEmptyExpression(attribute.value.expression)) return attribute;
      state.translationAttributeUsed = true;
      return t.jsxSpreadAttribute(t.callExpression(state.translationAttributeImport, [
        t.stringLiteral(attribute.name.name), attribute.value.expression,
      ]));
    });
  }

  return {
    name: 'translation-safe-text',
    visitor: {
      Program: {
        enter(path, state) {
          state.translationTextImport = path.scope.generateUidIdentifier('TranslationSafeText');
          state.translationAttributeImport = path.scope.generateUidIdentifier('translationAttribute');
          state.translationTextUsed = false;
          state.translationAttributeUsed = false;
        },
        exit(path, state) {
          if (state.translationTextUsed) path.unshiftContainer('body', t.importDeclaration(
            [t.importDefaultSpecifier(state.translationTextImport)], t.stringLiteral('/src/components/TranslationSafeText.jsx')
          ));
          if (state.translationAttributeUsed) path.unshiftContainer('body', t.importDeclaration(
            [t.importSpecifier(state.translationAttributeImport, t.identifier('translationAttribute'))], t.stringLiteral('/src/services/liveTranslation.js')
          ));
        }
      },
      JSXElement(path, state) {
        const name = path.node.openingElement.name;
        if (!t.isJSXIdentifier(name) || !/^[a-z]/.test(name.name)) return;
        if (path.findParent(parent => parent.isJSXElement() && excludedParents.has(parent.node.openingElement.name.name))) return;
        markAttributes(path, state);
        if (!excludedParents.has(name.name)) wrapChildren(path, state);
      },
      JSXFragment(path, state) {
        if (path.findParent(parent => parent.isJSXElement() && excludedParents.has(parent.node.openingElement.name.name))) return;
        wrapChildren(path, state);
      }
    }
  };
}
