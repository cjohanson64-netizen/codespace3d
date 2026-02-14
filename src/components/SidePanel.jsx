import React, { useMemo } from "react";

function whyItMatters(node) {
  if (!node) return "";
  if (node.kind === "file")
    return "Files group related code. Removing it removes everything inside.";
  if (node.kind === "function")
    return "Functions are behaviors. If removed, anything that calls it may break.";
  if (node.kind === "import")
    return "Imports bring in code from elsewhere. Removing it can disconnect features.";
  return "This is a code element. Removing it may change how the program runs.";
}

export default function SidePanel({ model, derived, selectedNodeId }) {
  const node = useMemo(
    () => model.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [model, selectedNodeId]
  );

  if (!node) {
    return (
      <div>
        <div className="muted">Select a node in the graph to inspect it.</div>
        <div style={{ marginTop: 8 }} className="muted">
          Tip: try pruning a helper function, then undo.
        </div>
      </div>
    );
  }

  const isPruned = !!(model.pruned ?? {})[node.id];
  const isUnreachable = derived.unreachableIds.has(node.id);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <strong>{node.label}</strong>
        <span className="badge">{node.kind}</span>
        {isPruned && <span className="badge">pruned</span>}
        {isUnreachable && <span className="badge">unreachable</span>}
      </div>

      <div className="kv">
        <div className="muted">File</div>
        <div>{node.file ?? "—"}</div>
        <div className="muted">Line</div>
        <div>{node.loc?.line ?? "—"}</div>
        <div className="muted">Why it matters</div>
        <div>{whyItMatters(node)}</div>
      </div>

      <div className="muted" style={{ marginTop: 10 }}>
        If you prune this node, the tool will show what becomes unreachable and what breaks.
      </div>
    </div>
  );
}
