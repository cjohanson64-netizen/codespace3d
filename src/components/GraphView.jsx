// src/components/GraphView.jsx
import React, { useEffect, useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  useNodesState,
  useEdgesState,
} from "reactflow";
import "reactflow/dist/style.css";

const norm = (v) => String(v ?? "").trim().toLowerCase();

function nodeStyle({ pruned, unreachable, broken, warn, selected }) {
  const base = {
    color: "var(--text)",
    borderRadius: 16,
    border: "1px solid var(--border)",
    padding: 12,
    width: 230,
    whiteSpace: "pre-line",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--panel) 95%, white), var(--panel))",
    boxShadow: "0 14px 30px rgba(0,0,0,0.10)",
    transition:
      "box-shadow 160ms ease, opacity 160ms ease, border-color 160ms ease, filter 160ms ease",
  };

  // PRUNED = fog (blur + translucent)
  if (pruned) {
    return {
      ...base,
      opacity: 0.32,
      filter: "blur(1px) saturate(0.85)",
      background: "color-mix(in srgb, var(--panel) 70%, transparent)",
      textDecoration: "none",
    };
  }

  if (unreachable) return { ...base, opacity: 0.65 };

  // precedence: broken > warn
  if (broken) {
    return {
      ...base,
      border: "2px solid var(--danger)",
      boxShadow: "0 0 0 4px color-mix(in srgb, var(--danger) 25%, transparent)",
    };
  }

  if (warn) {
    return {
      ...base,
      border: "2px solid var(--warn)",
      boxShadow: "0 0 0 4px color-mix(in srgb, var(--warn) 22%, transparent)",
    };
  }

  if (selected) {
    return {
      ...base,
      border: "1px solid color-mix(in srgb, var(--accent) 65%, var(--border))",
      boxShadow:
        "0 18px 40px rgba(0,0,0,0.14), 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent)",
    };
  }

  return base;
}

export default function GraphView({
  model,
  derived,
  selectedNodeId,
  onSelectNode,
  onUpdateNodePosition,
}) {
  const kindById = useMemo(() => {
    const m = new Map();
    for (const n of model.nodes) m.set(n.id, norm(n.kind));
    return m;
  }, [model.nodes]);

  // Use ONLY derived for severity (prevents “everything becomes warn” via inheritance)
  const brokenNodeIds = derived?.brokenNodeIds ?? new Set();
  const warningNodeIds = derived?.warningNodeIds ?? new Set();

  const brokenEdgeIds = derived?.brokenEdgeIds ?? new Set();
  const warningEdgeIds = derived?.warningEdgeIds ?? new Set();

  const unreachableIds = derived?.unreachableIds ?? new Set();

  const rfNodes = model.nodes.map((n) => {
    const flags = {
      pruned: !!(model.pruned ?? {})[n.id],
      unreachable: unreachableIds.has?.(n.id) ?? unreachableIds[n.id] ?? false,
      broken: brokenNodeIds.has?.(n.id) ?? brokenNodeIds[n.id] ?? false,
      warn: warningNodeIds.has?.(n.id) ?? warningNodeIds[n.id] ?? false,
      selected: selectedNodeId === n.id,
    };

    return {
      id: n.id,
      position: n.position ?? { x: 0, y: 0 },
      data: { label: `${n.label}\n(${n.kind})` },
      style: nodeStyle(flags),
      className: flags.broken ? "node--broken" : "",
    };
  });

    const rfEdges = model.edges.map((e) => {
    const edgeBroken = (derived?.brokenEdgeIds?.has?.(e.id) ?? false) || !!e.broken;
    const edgeWarn = (derived?.warningEdgeIds?.has?.(e.id) ?? false) || !!e.warn;

    return {
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.kind,
      style: edgeBroken
        ? { stroke: "var(--danger)", strokeWidth: 2.6 }
        : edgeWarn
          ? { stroke: "var(--warn)", strokeWidth: 2.2 }
          : undefined, // ✅ neutral when grafted / not impacted
    };
  });

  const [nodes, setNodes, onNodesChange] = useNodesState(rfNodes);
  const [edges, setEdges] = useEdgesState(rfEdges);

  useEffect(() => {
    setNodes(rfNodes);
    setEdges(rfEdges);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.nodes, model.edges, selectedNodeId, derived]);

  return (
    <div className="graphStage">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        fitView
        nodesDraggable
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onNodeDragStop={(_, node) =>
          onUpdateNodePosition?.(node.id, node.position)
        }
      >
        <Background gap={18} size={1} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
