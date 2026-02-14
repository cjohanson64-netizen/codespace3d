import React, { useRef, useState } from "react";

/**
 * Draggable wrapper for a code textarea.
 * Drag ONLY from the handle so users can still select/edit text normally.
 */
export default function DraggableCodeBlock({
  title = "Code",
  value,
  onChange,
  initialPos = { x: 0, y: 0 }
}) {
  const [pos, setPos] = useState(initialPos);
  const dragRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0
  });

  function onPointerDown(e) {
    // only left click / primary touch
    if (e.button !== undefined && e.button !== 0) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);

    dragRef.current.dragging = true;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.originX = pos.x;
    dragRef.current.originY = pos.y;
  }

  function onPointerMove(e) {
    if (!dragRef.current.dragging) return;

    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    setPos({
      x: dragRef.current.originX + dx,
      y: dragRef.current.originY + dy
    });
  }

  function onPointerUp() {
    dragRef.current.dragging = false;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: pos.x,
        top: pos.y,
        width: 340,
        borderRadius: 16,
        border: "1px solid var(--border)",
        background: "var(--panel)",
        boxShadow: "0 16px 38px rgba(0,0,0,0.12)",
        overflow: "hidden"
      }}
    >
      {/* Drag handle */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{
          cursor: "grab",
          userSelect: "none",
          padding: "10px 12px",
          background: "var(--panel-2)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontWeight: 700
        }}
        title="Drag me"
      >
        <span>{title}</span>
        <span className="badge">drag</span>
      </div>

      <div style={{ padding: 12 }}>
        <textarea value={value} onChange={onChange} />
      </div>
    </div>
  );
}
