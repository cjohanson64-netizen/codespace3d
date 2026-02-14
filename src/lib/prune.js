// src/lib/prune.js
function buildAdj(edges) {
  const out = new Map();
  for (const e of edges) {
    if (!out.has(e.source)) out.set(e.source, []);
    out.get(e.source).push(e.target);
  }
  return { out };
}

export function computePruneImpact(model) {
  const prunedIds = new Set(
    Object.keys(model.pruned ?? {}).filter((k) => (model.pruned ?? {})[k])
  );

  const { out } = buildAdj(model.edges);

  const reachable = new Set();
  const start = model.entry;

  const brokenNodeIds = new Set();   // sources that become broken
  const brokenEdgeIds = new Set();

  const warningNodeIds = new Set();  // sources that get minor warning (optional)
  const warningEdgeIds = new Set();

  // ✅ NEW: severity of the PRUNED TARGETS (what CodePreview needs)
  const dangerTargetIds = new Set();
  const warnTargetIds = new Set();

  // kind lookup for selective contains warnings
  const kindById = new Map(model.nodes.map((n) => [n.id, n.kind]));

  // Severity pass: only edges whose TARGET is pruned matter
  for (const edge of model.edges) {
    const targetPruned = model.pruned?.[edge.target];
    if (!targetPruned) continue;

    const targetKind = kindById.get(edge.target);
    const sourceKind = kindById.get(edge.source);

    if (edge.kind === "calls") {
      // critical: something calls a pruned function
      brokenEdgeIds.add(edge.id);
      brokenNodeIds.add(edge.source);
      dangerTargetIds.add(edge.target); // ✅ target is critical
      continue;
    }

    if (edge.kind === "refers_to" || edge.kind === "binds_to" || edge.kind === "assigns") {
      // minor: something refers/binds/assigns to a pruned thing
      warningEdgeIds.add(edge.id);
      warnTargetIds.add(edge.target); // ✅ target is minor
      // we do NOT auto-warn the source node for these by default
      continue;
    }

    if (edge.kind === "contains") {
      // structural relationship: only warn when the thing being contained is a function
      if (targetKind === "function") {
        warningEdgeIds.add(edge.id);

        // ✅ IMPORTANT: stop “App.init becomes warn for everything”
        // Only mark the container node as warn if the container is a FILE.
        // (So "file contains pruned function" is a gentle warning, but function containers don't all glow.)
        if (sourceKind === "file") warningNodeIds.add(edge.source);

        // if you ALSO want the pruned function itself to be treated as a minor target, keep this:
        warnTargetIds.add(edge.target);
      }
      continue;
    }
  }

  // Reachability (unchanged)
  if (start && !prunedIds.has(start)) {
    const stack = [start];
    while (stack.length) {
      const cur = stack.pop();
      if (reachable.has(cur)) continue;
      if (prunedIds.has(cur)) continue;
      reachable.add(cur);
      for (const nxt of out.get(cur) ?? []) {
        if (!reachable.has(nxt) && !prunedIds.has(nxt)) stack.push(nxt);
      }
    }
  }

  const unreachableIds = new Set();
  for (const n of model.nodes) {
    if (n.kind === "file") continue;
    if (prunedIds.has(n.id)) continue;
    if (start && !reachable.has(n.id) && n.id !== start) unreachableIds.add(n.id);
  }

  const broken = [];
  for (const e of model.edges) {
    if (e.kind !== "calls") continue;
    if (prunedIds.has(e.target)) broken.push(`${e.source} -> ${e.target}`);
  }

  let runState = {
    label: "✅ App still runs",
    explain:
      "Your entry point still exists and the required pieces are still reachable.",
  };

  if (!model.entry) {
    runState = {
      label: "⚠️ No entry detected",
      explain:
        "No obvious main/run/App entry was detected. “Runs” is unknown, but pruning is still safe.",
    };
  } else if (prunedIds.has(model.entry)) {
    runState = {
      label: "❌ App cannot run",
      explain: "The entry function was pruned, so nothing starts the program.",
    };
  } else if (broken.length) {
    runState = {
      label: "⚠️ App runs but breaks",
      explain:
        "Something still starts, but at least one call points to a pruned function.",
    };
  }

  const idToLabel = new Map(model.nodes.map((n) => [n.id, n.label]));

  const diff = {
    pruned: [...prunedIds].map((id) => idToLabel.get(id) ?? id),
    unreachable: [...unreachableIds].map((id) => idToLabel.get(id) ?? id),
    broken: broken.map((s) =>
      s.replaceAll("fn:", "").replaceAll(model.filename + ":", "")
    ),
  };

  return {
    unreachableIds,
    diff,
    runState,
    brokenNodeIds,
    brokenEdgeIds,
    warningNodeIds,
    warningEdgeIds,

    // ✅ NEW exports for CodePreview token severity
    dangerTargetIds,
    warnTargetIds,
  };
}
