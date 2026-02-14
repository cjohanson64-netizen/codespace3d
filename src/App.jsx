import React, { useEffect, useMemo, useState } from "react";
import TopBar from "./components/TopBar.jsx";
import GraphView from "./components/GraphView.jsx";
import SidePanel from "./components/SidePanel.jsx";
import DiffPanel from "./components/DiffPanel.jsx";
import CodePreview from "./components/CodePreview.jsx";
import DomPreview from "./components/DomPreview.jsx";
import CodeEditor from "./components/CodeEditor.jsx";

import { SAMPLES } from "./lib/samples.js";
import { analyzeCode } from "./lib/analyze.js";
import { layoutGraph } from "./lib/layout.js";
import { computePruneImpact } from "./lib/prune.js";
import { createHistory } from "./lib/history.js";
import { exportState, importStateFromText } from "./lib/stateIO.js";

function buildModelFromCode({ code, filename = "main.js" }) {
  const base = analyzeCode(code, filename);
  return layoutGraph(base);
}

export default function App() {
  const [theme, setTheme] = useState("blue");

  const [sampleKey, setSampleKey] = useState("hello");
  const [code, setCode] = useState(SAMPLES.hello.code);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [graphView, setGraphView] = useState("graph");

  const [uiNote, setUiNote] = useState("");
  const [viewMode, setViewMode] = useState("code"); // "code" | "comments" | "semantic"

  const history = useMemo(() => createHistory(), []);
  const [model, setModel] = useState(() => {
    const m = buildModelFromCode({ code });
    history.replace(m);
    return m;
  });

  const derived = useMemo(() => computePruneImpact(model), [model]);

  useEffect(() => {
    const next = SAMPLES[sampleKey];
    if (!next) return;
    setCode(next.code);
    const m = buildModelFromCode({ code: next.code, filename: next.filename });
    history.replace(m);
    setModel(m);
    setSelectedNodeId(null);
  }, [sampleKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function isTypingTarget(el) {
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        el.isContentEditable
      );
    }

    function onKeyDown(e) {
  // ---- Ignore typing contexts ----
  const el = e.target;
  const tag = el?.tagName?.toLowerCase();
  if (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    el?.isContentEditable
  ) return;

  if (e.altKey || e.isComposing) return;

  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();

  // ---- Prune / Graft (Delete keys) ----
  const isDeleteKey = e.key === "Delete" || e.key === "Backspace";
  if (isDeleteKey && selectedNodeId) {
    e.preventDefault();

    const isPruned = !!(model.pruned ?? {})[selectedNodeId];
    const nextPruned = { ...(model.pruned ?? {}) };

    if (e.shiftKey) {
      // Shift + Delete → Graft
      if (isPruned) delete nextPruned[selectedNodeId];
    } else {
      // Delete → Prune
      if (!isPruned) nextPruned[selectedNodeId] = true;
    }

    const next = { ...model, pruned: nextPruned };
    const laidOut = layoutGraph(next);
    history.push(laidOut);
    setModel(laidOut);
    setUiNote(
      e.shiftKey ? `Grafted back: ${selectedNodeId}` : `Pruned: ${selectedNodeId}`,
    );
    setTimeout(() => setUiNote(""), 4000);
    return;
  }

  // ---- Undo / Redo ----
  if (mod && key === "z") {
    e.preventDefault();
    if (e.shiftKey) onRedo();
    else onUndo();
    return;
  }

  // ---- Reset Lesson ----
  if (mod && key === "r") {
    e.preventDefault();
    onResetLesson();
    return;
  }

  // ---- Export / Import ----
  if (mod && key === "e") {
    e.preventDefault();
    onExport();
    return;
  }
  if (mod && key === "i") {
    e.preventDefault();
    onImport();
    return;
  }

  // ---- Toggle Graph / DOM view ----
  // keep plain "g" if you want it, otherwise change to (mod && key === "g")
  if (!mod && key === "g") {
    e.preventDefault();
    setGraphView((v) => (v === "graph" ? "dom" : "graph"));
    return;
  }

  // ---- Cycle Theme ----
  if (mod && key === "t") {
    e.preventDefault();
    const order = ["blue", "red", "green", "yellow"];
    setTheme((cur) => order[(order.indexOf(cur) + 1) % order.length]);
    return;
  }
}


    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedNodeId, model, history]); // ok for Beta; keeps latest model

  function rebuildFromCode() {
    const m = buildModelFromCode({ code, filename: "main.js" });
    history.push(m);
    setModel(m);
    setSelectedNodeId(null);
  }

  function onTogglePruneSelected() {
    if (!selectedNodeId) return;

    const isPruned = !!(model.pruned ?? {})[selectedNodeId];
    const nextPruned = { ...(model.pruned ?? {}) };

    if (isPruned) {
      delete nextPruned[selectedNodeId];
    } else {
      nextPruned[selectedNodeId] = true;
    }

    const next = { ...model, pruned: nextPruned };
    const laidOut = layoutGraph(next); // keeps positions for nodes that already have them
    history.push(laidOut);
    setModel(laidOut);
  }

  function onUndo() {
    const prev = history.undo();
    if (prev) {
      setModel(prev);
      setSelectedNodeId(null);
    }
  }

  function onRedo() {
    const next = history.redo();
    if (next) {
      setModel(next);
      setSelectedNodeId(null);
    }
  }

  function onResetLesson() {
    const s = SAMPLES[sampleKey];
    const m = buildModelFromCode({ code: s.code, filename: s.filename });
    history.replace(m);
    setModel(m);
    setSelectedNodeId(null);
  }

  async function onExport() {
    const text = exportState({ sampleKey, code, model });
    await navigator.clipboard.writeText(text);
    alert("Export copied to clipboard ✅");
  }

  function onImport() {
    const raw = prompt("Paste exported JSON:");
    if (!raw) return;
    try {
      const imported = importStateFromText(raw);
      if (imported.sampleKey) setSampleKey(imported.sampleKey);
      if (typeof imported.code === "string") setCode(imported.code);
      history.replace(imported.model);
      setModel(imported.model);
      setSelectedNodeId(null);
      alert("Imported ✅");
    } catch (e) {
      alert("Import failed: " + (e?.message ?? String(e)));
    }
  }

  function onUpdateNodePosition(id, position) {
    const next = {
      ...model,
      nodes: model.nodes.map((n) => (n.id === id ? { ...n, position } : n)),
    };
    history.push(next);
    setModel(next);
  }

  function onUnpruneAll() {
    const next = { ...model, pruned: {} };
    const laidOut = layoutGraph(next);
    history.push(laidOut);
    setModel(laidOut);
    setSelectedNodeId(null);
  }

  function jumpToLine(line) {
    const el = document.getElementById(`code-line-${line}`);
    if (!el) return;

    el.scrollIntoView({ behavior: "smooth", block: "center" });

    // optional: quick flash effect
    el.style.background = "color-mix(in srgb, var(--accent) 18%, transparent)";
    setTimeout(() => (el.style.background = "transparent"), 450);
  }

  function pruneSelected() {
    if (!selectedNodeId) return;

    const isPruned = !!(model.pruned ?? {})[selectedNodeId];
    if (isPruned) return; // Delete = prune only

    const nextPruned = { ...(model.pruned ?? {}), [selectedNodeId]: true };
    const next = { ...model, pruned: nextPruned };
    const laidOut = layoutGraph(next);
    history.push(laidOut);
    setModel(laidOut);
  }

  function graftSelected() {
    if (!selectedNodeId) return;

    const isPruned = !!(model.pruned ?? {})[selectedNodeId];
    if (!isPruned) return; // Shift+Delete = graft only

    const nextPruned = { ...(model.pruned ?? {}) };
    delete nextPruned[selectedNodeId];

    const next = { ...model, pruned: nextPruned };
    const laidOut = layoutGraph(next);
    history.push(laidOut);
    setModel(laidOut);
  }

  const isSelectedPruned = selectedNodeId
    ? !!(model.pruned ?? {})[selectedNodeId]
    : false;

  return (
    <div className="app" data-theme={theme}>
      <TopBar
        sampleKey={sampleKey}
        setSampleKey={setSampleKey}
        samples={SAMPLES}
        theme={theme}
        setTheme={setTheme}
        canUndo={history.canUndo()}
        canRedo={history.canRedo()}
        onUndo={onUndo}
        onRedo={onRedo}
        onPruneSelected={onTogglePruneSelected}
        pruneDisabled={!selectedNodeId}
        onResetLesson={onResetLesson}
        onExport={onExport}
        onImport={onImport}
        selectedNodeId={selectedNodeId}
        isSelectedPruned={isSelectedPruned}
        onUnpruneAll={onUnpruneAll}
        graphView={graphView}
        setGraphView={setGraphView}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
      />

      <div className="main">
        <div className="panel">
          <div className="panelHeader">Graph</div>
          <div style={{ height: "100%" }}>
            {graphView === "graph" ? (
              <GraphView
                model={model}
                derived={derived}
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                onUpdateNodePosition={onUpdateNodePosition}
              />
            ) : (
              <DomPreview
                model={model}
                derived={derived}
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                onJumpToLine={jumpToLine}
                onTogglePrune={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  const isPruned = !!(model.pruned ?? {})[nodeId];
                  const nextPruned = { ...(model.pruned ?? {}) };
                  if (isPruned) delete nextPruned[nodeId];
                  else nextPruned[nodeId] = true;

                  const next = { ...model, pruned: nextPruned };
                  const laidOut = layoutGraph(next);
                  history.push(laidOut);
                  setModel(laidOut);
                  setUiNote(
                    isPruned ? `Grafted back: ${nodeId}` : `Pruned: ${nodeId}`,
                  );
                  setTimeout(() => setUiNote(""), 4000);
                }}
              />
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panelHeader">Teacher / Beginner Panel</div>
          <div className="panelBody">
            <div className="muted">
              Beginner-safe mode: pruning is simulated and always reversible.
            </div>
            <hr />
            <div style={{ display: "grid", gap: 8 }}>
              <details>
                <label className="muted">Code (pruned lines fade)</label>
                <summary>Code Preview Panel</summary>
                <CodePreview
                  viewMode={viewMode}
                  code={code}
                  model={model}
                  derived={derived}
                />
              </details>
              <hr />
              <details>
                <summary>Code Editor Panel</summary>
                <CodeEditor
                  code={code}
                  onChange={setCode}
                  theme="vs-dark"
                  placeholder="Edit code here…"
                />
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 10,
                    alignItems: "center",
                  }}
                >
                  <button className="btn" onClick={rebuildFromCode}>
                    Rebuild Graph
                  </button>
                  <span className="badge">{derived.runState.label}</span>
                </div>
              </details>
            </div>
            <hr />
            <details>
              <summary>Learning Panel</summary>
              {!selectedNodeId && (
                <div className="muted" style={{ marginTop: 6 }}>
                  Click a node in the Graph/DOM view to inspect it, then use
                  Delete to prune or Shift+Delete to graft.
                </div>
              )}

              <SidePanel
                model={model}
                derived={derived}
                selectedNodeId={selectedNodeId}
              />
              <hr />
              <DiffPanel derived={derived} />
            </details>
            <hr />
            <details className="legendBox" open>
              <summary>Legend (Visuals + Hotkeys)</summary>
              <div className="legendBody">
                <div className="legendRow">
                  <span className="legendLabel">Visuals:</span>

                  <span className="pill">
                    <span className="pillDot pillDot--selected" />
                    Selected
                  </span>

                  <span className="pill" style={{ opacity: 0.7 }}>
                    <span className="pillDot pillDot--pruned" />
                    Pruned
                  </span>

                  <span className="pill">
                    <span className="pillDot pillDot--broken" />
                    Broken
                  </span>

                  <span className="pill">
                    Red code
                    <span className="legendLabel">
                      = depends on pruned node
                    </span>
                  </span>
                </div>

                <div className="legendRow">
                  <span className="legendLabel">Hotkeys:</span>

                  <span className="kbd">Delete</span>
                  <span className="legendLabel">Prune</span>

                  <span className="kbd">Shift</span>
                  <span className="kbdPlus">+</span>
                  <span className="kbd">Delete</span>
                  <span className="legendLabel">Graft</span>

                  <span className="kbd">G</span>
                  <span className="legendLabel">Graph/DOM</span>

                  <span className="kbd">T</span>
                  <span className="legendLabel">Theme</span>

                  <span className="kbd">Ctrl/Cmd</span>
                  <span className="kbdPlus">+</span>
                  <span className="kbd">Z</span>
                  <span className="legendLabel">Undo</span>

                  <span className="kbd">Ctrl/Cmd</span>
                  <span className="kbdPlus">+</span>
                  <span className="kbd">Shift</span>
                  <span className="kbdPlus">+</span>
                  <span className="kbd">Z</span>
                  <span className="legendLabel">Redo</span>
                </div>
              </div>
            </details>
            {uiNote && (
              <div className="muted" style={{ marginTop: 6 }}>
                {uiNote}
              </div>
            )}

            <hr />
          </div>
        </div>
      </div>
    </div>
  );
}
