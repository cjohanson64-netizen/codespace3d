import React, { useMemo } from "react";

function pickRegion(name) {
  const n = name.toLowerCase();

  // Explicit UI-ish keywords
  if (/(header|nav|navbar|topbar|toolbar|menu)/.test(n)) return "Header";
  if (/(footer|bottom|legal|credits)/.test(n)) return "Footer";

  // Report/print-ish are usually output sections (Footer-ish)
  if (/(print|log|stats|summary)/.test(n)) return "Footer";

  // Entry-ish: if you want, treat as Header-ish
  if (/(main|run|app)/.test(n)) return "Main";

  return "Main";
}

function buildSnapshot(model) {
  const funcs = model.nodes
    .filter((n) => n.kind === "function")
    .map((n) => ({
      nodeId: n.id,
      title: n.label,
      pruned: !!(model.pruned ?? {})[n.id],
      line: n.loc?.startLine ?? n.loc?.line ?? null,
      region: pickRegion(n.label),
    }));

  // stable ordering: by line number when available
  funcs.sort((a, b) => (a.line ?? 99999) - (b.line ?? 99999));

  const groups = new Map();
  for (const f of funcs) {
    if (!groups.has(f.region)) groups.set(f.region, []);
    groups.get(f.region).push(f);
  }

  // enforce consistent region order
  const ordered = [];
  for (const key of ["Header", "Main", "Footer"]) {
    if (groups.has(key)) ordered.push([key, groups.get(key)]);
  }
  // any extras
  for (const [k, v] of groups.entries()) {
    if (!["Header", "Main", "Footer"].includes(k)) ordered.push([k, v]);
  }

  return ordered; // [ [region, sections[]], ... ]
}

export default function DomPreview({
  model,
  derived,
  selectedNodeId,
  onSelectNode,
  onJumpToLine,
  onTogglePrune,
}) {
  const grouped = useMemo(() => buildSnapshot(model), [model]);

  return (
    <div className="domStage">
      <div className="domHeader">
        <div className="domTitle">DOM Snapshot Preview</div>
        <div className="domSub">
          Safe preview • groups UI blocks • click to select • jump to code line
        </div>
      </div>

      <div className="domGroups">
        {grouped.map(([region, sections]) => (
          <div key={region} className="domGroup">
            <div className="domGroupTitle">{region}</div>

            <div className="domGrid">
              {sections.map((s) => {
                const isSelected = selectedNodeId === s.nodeId;
                const isBroken = derived?.brokenNodeIds?.has(s.nodeId);

                return (
                  <div
                    key={s.nodeId}
                    className={[
                      "domCard",
                      s.pruned ? "domCard--pruned" : "",
                      isBroken && !s.pruned ? "domCard--broken" : "",
                      isSelected ? "domCard--selected" : "",
                    ].join(" ")}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectNode?.(s.nodeId)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && onSelectNode?.(s.nodeId)
                    }
                    title={
                      s.pruned
                        ? "This block is pruned"
                        : "Click to select this node"
                    }
                  >
                    <div className="domCardTop">
                      <span className="domPill">
                        {s.pruned ? "PRUNED" : "ACTIVE"}
                      </span>
                      <span className="domNode">{s.title}()</span>
                    </div>

                    <div className="domCardBody">
                      {s.pruned ? (
                        <div className="domMuted">
                          Hidden because <strong>{s.title}()</strong> is pruned.
                        </div>
                      ) : (
                        <div className="domText">
                          UI block produced by <strong>{s.title}()</strong>.
                          <div className="domHint">
                            Prune it to see what breaks and where.
                          </div>
                        </div>
                      )}
                      {isBroken && !s.pruned && (
                        <div className="domError">
                          This UI block fails because it depends on a pruned
                          function.
                        </div>
                      )}
                    </div>

                    <div className="domCardFoot">
                      <span className="domMeta">line → {s.line ?? "—"}</span>

                      <button
                        type="button"
                        className="domJumpBtn"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (s.line != null) onJumpToLine?.(s.line);
                        }}
                        disabled={s.line == null}
                        title="Jump to this function in the code preview"
                      >
                        Jump to code
                      </button>
                      <button
                        type="button"
                        className="domPruneBtn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePrune?.(s.nodeId);
                        }}
                        title={
                          s.pruned
                            ? "Graft this node back in"
                            : "Prune this node"
                        }
                      >
                        {s.pruned ? "Graft" : "Prune"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
