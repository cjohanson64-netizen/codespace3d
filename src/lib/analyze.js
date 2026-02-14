// src/lib/analyze.js
import * as acorn from "acorn";

/**
 * Output:
 * {
 *   nodes: [{ id, kind, label, lineStart, lineEnd, colStart, colEnd, data }],
 *   edges: [{ id, source, target, kind, label }],
 *   refs:  [{ line, startCol, endCol, targetId, kind }],
 *   meta:  { filename, rootId }
 * }
 */

let _id = 0;
const uid = (p = "n") => `${p}${++_id}`;

function locSpan(node) {
  const lineStart = node?.loc?.start?.line ?? 1;
  const lineEnd = node?.loc?.end?.line ?? lineStart;
  const colStart = node?.loc?.start?.column ?? 0;
  const colEnd = node?.loc?.end?.column ?? colStart;
  return { lineStart, lineEnd, colStart, colEnd };
}

function declScopeKind(declKind) {
  return declKind === "var" ? "function" : "block";
}

function isWriteContext(identNode, parent) {
  if (!parent) return false;
  if (parent.type === "AssignmentExpression" && parent.left === identNode) return true;
  if (parent.type === "UpdateExpression" && parent.argument === identNode) return true;
  if (parent.type === "ForInStatement" && parent.left === identNode) return true;
  if (parent.type === "ForOfStatement" && parent.left === identNode) return true;
  return false;
}

function createScope(type, parentId = null) {
  return { id: uid("s"), type, parentId, symbols: new Map() };
}

function resolveSymbol(scopeStack, name) {
  for (let i = scopeStack.length - 1; i >= 0; i--) {
    const scope = scopeStack[i];
    const hit = scope.symbols.get(name);
    if (hit) return { declNodeId: hit, scopeId: scope.id };
  }
  return null;
}

function declareSymbol(scopeStack, name, declNodeId, declKind) {
  const wants = declScopeKind(declKind);

  if (wants === "function") {
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      const scope = scopeStack[i];
      if (scope.type === "function" || scope.type === "program") {
        scope.symbols.set(name, declNodeId);
        return scope.id;
      }
    }
  }

  const current = scopeStack[scopeStack.length - 1];
  current.symbols.set(name, declNodeId);
  return current.id;
}

// ✅ NEW: FunctionDeclaration names must be bound in the OUTER scope,
// not inside their own function scope.
function declareFunctionNameInOuterScope(scopeStack, name, declNodeId) {
  // If we already entered the function scope for this FunctionDeclaration,
  // the "outer" scope is one level up.
  const startIdx = scopeStack.length - 2 >= 0 ? scopeStack.length - 2 : scopeStack.length - 1;

  for (let i = startIdx; i >= 0; i--) {
    const scope = scopeStack[i];
    if (scope.type === "function" || scope.type === "program") {
      scope.symbols.set(name, declNodeId);
      return scope.id;
    }
  }

  // Fallback: top scope
  const top = scopeStack[0];
  top.symbols.set(name, declNodeId);
  return top.id;
}

export function analyzeCode(code, filename = "main.js") {
  _id = 0;

  const nodes = [];
  const edges = [];
  const refs = [];

  const addNode = (n) => {
    const node = { id: uid("n"), ...n };
    nodes.push(node);
    return node.id;
  };

  const addEdge = (e) => {
    const edge = { id: uid("e"), ...e };
    edges.push(edge);
    return edge.id;
  };

  let ast;
  try {
    ast = acorn.parse(code, {
      ecmaVersion: "latest",
      sourceType: "module",
      locations: true,
      allowHashBang: true,
    });
  } catch (err) {
    const brokenId = addNode({
      kind: "parse_error",
      label: `Parse Error:\n${String(err.message || err)}`,
      ...{ lineStart: 1, lineEnd: 1, colStart: 0, colEnd: 0 },
      data: { filename },
    });
    return {
      nodes,
      edges,
      refs,
      meta: { filename, broken: true, rootId: brokenId },
    };
  }

  const rootId = addNode({
    kind: "file",
    label: filename,
    ...locSpan(ast),
    data: { filename },
  });

  const scopeStack = [createScope("program", null)];
  const parentStack = [];
  const functionIdStack = []; // track current function node id for call edges

  function maybeEnterScope(node) {
    if (node.type === "Program") return;

    if (
      node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression"
    ) {
      scopeStack.push(createScope("function", scopeStack[scopeStack.length - 1].id));
      return;
    }

    if (node.type === "BlockStatement" || node.type === "CatchClause") {
      scopeStack.push(createScope("block", scopeStack[scopeStack.length - 1].id));
      return;
    }
  }

  function maybeExitScope(node) {
    if (
      node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression" ||
      node.type === "BlockStatement" ||
      node.type === "CatchClause"
    ) {
      if (scopeStack.length > 1) scopeStack.pop();
    }
  }

  function declareFunctionParams(fnNode, fnLabelId) {
    for (const p of fnNode.params || []) {
      if (p.type !== "Identifier") continue;

      const declId = addNode({
        kind: "var_decl",
        label: `param ${p.name}`,
        ...locSpan(p),
        data: {
          name: p.name,
          declKind: "param",
          scopeId: scopeStack[scopeStack.length - 1].id,
        },
      });

      declareSymbol(scopeStack, p.name, declId, "var");

      addEdge({
        source: declId,
        target: fnLabelId,
        kind: "binds_to",
        label: "parameter",
      });
    }
  }

  (function visit(node) {
    if (!node) return;

    const parent = parentStack[parentStack.length - 1] || null;

    // ENTER scope first (keeps your existing behavior)
    maybeEnterScope(node);
    parentStack.push(node);

    // Function declaration
    if (node.type === "FunctionDeclaration" && node.id?.type === "Identifier") {
      const fnName = node.id.name;

      const fnId = addNode({
        kind: "function",
        label: `function ${fnName}()`,
        ...locSpan(node), // whole function incl body
        data: { name: fnName },
      });

      functionIdStack.push(fnId);

      addEdge({
        source: rootId,
        target: fnId,
        kind: "declares",
        label: "declares",
      });

      // ✅ IMPORTANT FIX: bind the function name in the OUTER scope
      declareFunctionNameInOuterScope(scopeStack, fnName, fnId);

      // params live in the function scope (current scope), so this is correct
      declareFunctionParams(node, fnId);
    }

    // Variable declarations
    if (node.type === "VariableDeclaration") {
      const declKind = node.kind;

      for (const d of node.declarations) {
        if (d.id?.type !== "Identifier") continue;
        const name = d.id.name;

        const declNodeId = addNode({
          kind: "var_decl",
          label: `${declKind} ${name}`,
          ...locSpan(d), // whole declarator incl initializer
          data: { name, declKind, scopeId: null },
        });

        const storedScopeId = declareSymbol(scopeStack, name, declNodeId, declKind);
        const declNode = nodes.find((n) => n.id === declNodeId);
        if (declNode) declNode.data.scopeId = storedScopeId;

        addEdge({
          source: rootId,
          target: declNodeId,
          kind: "declares",
          label: "declares",
        });

        if (d.init) {
          const initId = addNode({
            kind: "expr",
            label: `init ${name}`,
            ...locSpan(d.init),
            data: { target: name },
          });

          addEdge({
            source: initId,
            target: declNodeId,
            kind: "assigns",
            label: "initializes",
          });

          parentStack.push(d);
          visit(d.init);
          parentStack.pop();
        }
      }
    }

    // Calls: CallExpression(callee Identifier) -> calls edge + ref span
    if (node.type === "CallExpression" && node.callee?.type === "Identifier") {
      const calleeIdent = node.callee;
      const name = calleeIdent.name;
      const resolved = resolveSymbol(scopeStack, name);

      if (resolved?.declNodeId) {
        const caller = functionIdStack[functionIdStack.length - 1] ?? rootId;

        addEdge({
          source: caller,
          target: resolved.declNodeId,
          kind: "calls",
          label: "calls",
        });

        const span = locSpan(calleeIdent);
        refs.push({
          line: span.lineStart,
          startCol: span.colStart,
          endCol: span.colEnd,
          targetId: resolved.declNodeId,
          kind: "calls",
        });
      }
    }

    // Identifier reads/writes (refs for CodePreview)
    if (node.type === "Identifier") {
      const p = parent;

      const isDeclId =
        (p?.type === "VariableDeclarator" && p.id === node) ||
        (p?.type === "FunctionDeclaration" && p.id === node) ||
        (p?.type === "FunctionExpression" && p.id === node) ||
        (p?.type === "ClassDeclaration" && p.id === node) ||
        (p?.type === "ClassExpression" && p.id === node) ||
        (p?.type === "MemberExpression" && p.property === node && !p.computed) ||
        (p?.type === "Property" && p.key === node && !p.computed) ||
        p?.type === "LabeledStatement";

      if (!isDeclId) {
        const name = node.name;
        const resolved = resolveSymbol(scopeStack, name);

        const write = isWriteContext(node, p);

        if (resolved?.declNodeId) {
          const span = locSpan(node);
          refs.push({
            line: span.lineStart,
            startCol: span.colStart,
            endCol: span.colEnd,
            targetId: resolved.declNodeId,
            kind: write ? "writes" : "reads",
          });
        }
      }
    }

    // Recurse
    for (const key of Object.keys(node)) {
      if (key === "loc" || key === "range") continue;
      const val = node[key];
      if (!val) continue;

      if (Array.isArray(val)) {
        for (const child of val) {
          if (child && typeof child.type === "string") visit(child);
        }
      } else if (val && typeof val.type === "string") {
        visit(val);
      }
    }

    // Leave
    parentStack.pop();

    if (node.type === "FunctionDeclaration" && node.id?.type === "Identifier") {
      functionIdStack.pop();
    }

    maybeExitScope(node);
  })(ast);

  return {
    nodes,
    edges,
    refs,
    meta: { filename, rootId },
    filename,
    entry: rootId,
  };
}
