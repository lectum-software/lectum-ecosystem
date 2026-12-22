import assert from "node:assert/strict";
import ts from "typescript";

export function favoriteProps(source) {
  const tree = ts.createSourceFile(
    "source.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const buttons = [];
  const visit = (node) => {
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(tree) === "FeedFavoriteButton"
    ) {
      buttons.push(
        Object.fromEntries(
          node.attributes.properties.flatMap((attribute) =>
            ts.isJsxAttribute(attribute) &&
            attribute.initializer &&
            ts.isJsxExpression(attribute.initializer)
              ? [[attribute.name.getText(tree), attribute.initializer.expression?.getText(tree)]]
              : [],
          ),
        ),
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return buttons;
}

export function assertFavoriteBindings(source, author, exposureId, count) {
  const buttons = favoriteProps(source);
  assert.equal(buttons.length, count);
  for (const props of buttons) {
    assert.equal(props.author, author);
    assert.equal(props.distributionExposureId, exposureId);
  }
  return buttons;
}
