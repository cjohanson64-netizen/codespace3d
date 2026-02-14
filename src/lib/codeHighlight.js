// src/lib/codeHighlight.js
export function computeMutedLines(model) {
  const muted = new Set();

  for (const node of model.nodes) {
    if (!(model.pruned ?? {})[node.id]) continue;

    // ✅ NEW analyzer uses lineStart/lineEnd
    const start = node.lineStart ?? node.loc?.startLine ?? node.loc?.line ?? null;
    const end = node.lineEnd ?? node.loc?.endLine ?? start;

    if (!start) continue;

    for (let ln = start; ln <= end; ln++) muted.add(ln);
  }

  return muted;
}
