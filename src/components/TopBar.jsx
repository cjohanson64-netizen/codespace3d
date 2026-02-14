import React from "react";

export default function TopBar({
  sampleKey,
  setSampleKey,
  samples,
  theme,
  setTheme,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onPruneSelected,
  pruneDisabled,
  onResetLesson,
  onExport,
  onImport,
  selectedNodeId,
  isSelectedPruned,
  onUnpruneAll,
  graphView,
  setGraphView,
  viewMode,
  onChangeViewMode,
}) {
  return (
    <div className="topbar">
      <div className="brand">
        <strong>Code Space 3D</strong>
        <span className="tag">Beta • Educator Mode</span>
      </div>

      <select
        className="select"
        value={sampleKey}
        onChange={(e) => setSampleKey(e.target.value)}
      >
        {Object.entries(samples).map(([k, v]) => (
          <option key={k} value={k}>
            {v.title}
          </option>
        ))}
      </select>

      <select
        className="select"
        value={theme}
        onChange={(e) => setTheme(e.target.value)}
        title="Theme"
      >
        <option value="blue">Blue Theme</option>
        <option value="green">Green Theme</option>
        <option value="yellow">Yellow Theme</option>
        <option value="red">Red Theme</option>
      </select>

      <select
        className="select"
        value={graphView}
        onChange={(e) => setGraphView(e.target.value)}
        title="View"
      >
        <option value="graph">Graph View</option>
        <option value="dom">DOM Snapshot</option>
      </select>

      <div>
        <select 
          className="seg"
          value={viewMode}
          onChange={(e) => onChangeViewMode(e.target.value)}
        >
          <option
            value={"code"}
          >
            CODE
          </option>
          <option
            value={"comments"}
          >
            COMMENTS
          </option>
          <option
            value={"semantic"}
          >
            SEMANTIC
          </option>
        </select>
      </div>
      
      <div className="spacer" />

      <button className="btn" onClick={onResetLesson}>
        Reset Lesson
      </button>


      <button className="btn" onClick={onUndo} disabled={!canUndo}>
        Undo
      </button>
      <button className="btn" onClick={onRedo} disabled={!canRedo}>
        Redo
      </button>

      <button className="btn" onClick={onUnpruneAll}>
        Unprune All
      </button>

      <button
        className="btn btnPrimary"
        onClick={onPruneSelected}
        disabled={pruneDisabled}
        title={
          isSelectedPruned
            ? "Graft this node back in"
            : "Prune this node (simulate removal)"
        }
      >
        {isSelectedPruned ? "Graft Back" : "Prune Selected"}
      </button>

      <button className="btn" onClick={onExport}>
        Export
      </button>
      <button className="btn" onClick={onImport}>
        Import
      </button>
    </div>
  );
}
