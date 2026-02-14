import React from "react";

export default function DiffPanel({ derived }) {
  const { diff, runState } = derived;

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <strong>What changed?</strong>
        <span className="badge">{runState.label}</span>
      </div>

      <div className="muted" style={{ marginTop: 6 }}>
        {runState.explain}
      </div>

      <hr />

      <div>
        <strong>Pruned</strong>
        <div className="muted">
          {diff.pruned.length ? diff.pruned.join(", ") : "—"}
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        <strong>Now unreachable</strong>
        <div className="muted">
          {diff.unreachable.length ? diff.unreachable.join(", ") : "—"}
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        <strong>Broken references</strong>
        <div className="muted">
          {diff.broken.length ? diff.broken.join(", ") : "—"}
        </div>
      </div>
    </div>
  );
}
