import ts from "typescript";

function getScriptKind(fileName: string): ts.ScriptKind {
  if (fileName.endsWith(".tsx")) {
    return ts.ScriptKind.TSX;
  }
  if (fileName.endsWith(".ts") || fileName.endsWith(".mts") || fileName.endsWith(".cts")) {
    return ts.ScriptKind.TS;
  }
  if (fileName.endsWith(".jsx")) {
    return ts.ScriptKind.JSX;
  }

  return ts.ScriptKind.JS;
}

function isMockCall(node: ts.CallExpression): boolean {
  const { expression } = node;

  if (ts.isPropertyAccessExpression(expression)) {
    const methodName = expression.name.text;
    if (methodName !== "mock" && methodName !== "doMock" && methodName !== "unmock") {
      return false;
    }

    return ts.isIdentifier(expression.expression) && expression.expression.text === "vi";
  }

  return false;
}

function readStringLiteral(node: ts.Node | undefined): string | null {
  if (!node) {
    return null;
  }

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }

  return null;
}

export function extractImports(sourceText: string, fileName: string): string[] {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(fileName),
  );
  const specifiers = new Set<string>();

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      const specifier = readStringLiteral(node.moduleSpecifier);
      if (specifier) {
        specifiers.add(specifier);
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const specifier = readStringLiteral(node.moduleSpecifier);
      if (specifier) {
        specifiers.add(specifier);
      }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const specifier = readStringLiteral(node.argument.literal);
      if (specifier) {
        specifiers.add(specifier);
      }
    } else if (ts.isCallExpression(node)) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      if (isDynamicImport || isMockCall(node)) {
        const specifier = readStringLiteral(node.arguments[0]);
        if (specifier) {
          specifiers.add(specifier);
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return [...specifiers];
}
