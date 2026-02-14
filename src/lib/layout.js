import dagre from "dagre";

export function layoutGraph(model) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 60 });

  for (const n of model.nodes) {
    g.setNode(n.id, { width: 230, height: 70 });
  }
  for (const e of model.edges) {
    g.setEdge(e.source, e.target);
  }

  dagre.layout(g);

  const nodes = model.nodes.map((n) => {
    // ✅ preserve user-dragged positions
    if (n.position && typeof n.position.x === "number" && typeof n.position.y === "number") {
      return n;
    }

    const p = g.node(n.id);
    return {
      ...n,
      position: p ? { x: p.x, y: p.y } : { x: 0, y: 0 }
    };
  });

  return { ...model, nodes };
}
