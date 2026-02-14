// src/lib/renderLens.js
export function codeToCommentsOnly(code) {
  // Keeps // lines and /* */ blocks (line-preserving-ish, simple + stable)
  const lines = code.split("\n");
  const out = [];
  let inBlock = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (!inBlock && trimmed.startsWith("/*")) inBlock = true;

    if (inBlock) {
      out.push(line);
      if (trimmed.includes("*/")) inBlock = false;
      continue;
    }

    if (trimmed.startsWith("//")) out.push(line);
  }

  return out.join("\n").trim() || "// (no comments found)";
}

export function modelToSemanticOutline(model) {
  // Super-light first pass: group node labels by kind
  // model.nodes expected from analyzeCode/layoutGraph pipeline
  const byKind = new Map();
  for (const n of model?.nodes || []) {
    const k = n.kind || "unknown";
    if (!byKind.has(k)) byKind.set(k, []);
    byKind.get(k).push(n);
  }

  const order = ["file", "var_decl", "function", "var_read", "var_write", "expr", "parse_error"];
  const kinds = [...new Set([...order, ...byKind.keys()])];

  const lines = [];
  lines.push("SEMANTIC OUTLINE");
  lines.push("");

  for (const kind of kinds) {
    const list = byKind.get(kind);
    if (!list || list.length === 0) continue;

    lines.push(`# ${kind}`);
    for (const n of list) {
      const l1 = n.lineStart ?? "?";
      const l2 = n.lineEnd ?? l1;
      lines.push(`- ${n.label ?? n.id} (L${l1}${l2 !== l1 ? `–L${l2}` : ""})`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
