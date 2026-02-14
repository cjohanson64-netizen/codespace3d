// src/components/CodePreview.jsx
import React, { useMemo } from "react";
import { computeMutedLines } from "../lib/codeHighlight.js";
import {
  codeToCommentsOnly,
  modelToSemanticOutline,
} from "../lib/renderLens.js";

const norm = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

// danger > warn > none
function severityRank(className) {
  if (className === "codeToken--danger") return 2;
  if (className === "codeToken--warn") return 1;
  return 0;
}

/**
 * Normalize highlights on a single line:
 * - remove invalid spans
 * - if multiple highlights share the same span, keep the highest severity
 * - if spans overlap, keep the one with higher severity (danger wins)
 *
 * This is the key fix for: CallExpression pushes "calls" AND Identifier pushes "reads"
 * on the same token span. We must ensure "calls" (danger) wins.
 */
function normalizeHighlights(line, highlights) {
  const valid = (highlights ?? [])
    .filter(
      (h) =>
        Number.isInteger(h.startCol) &&
        Number.isInteger(h.endCol) &&
        h.startCol >= 0 &&
        h.endCol > h.startCol &&
        h.endCol <= line.length,
    )
    .map((h) => ({
      startCol: h.startCol,
      endCol: h.endCol,
      className: h.className || "",
    }));

  if (!valid.length) return [];

  // 1) collapse identical spans by max severity
  const bySpan = new Map(); // "s:e" -> highlight
  for (const h of valid) {
    const key = `${h.startCol}:${h.endCol}`;
    const prev = bySpan.get(key);
    if (!prev || severityRank(h.className) > severityRank(prev.className)) {
      bySpan.set(key, h);
    }
  }

  const spans = [...bySpan.values()].sort((a, b) => {
    if (a.startCol !== b.startCol) return a.startCol - b.startCol;
    // for same start, prefer longer span first so we can resolve overlaps cleanly
    return b.endCol - a.endCol;
  });

  // 2) resolve overlaps: keep the higher-severity span when overlap occurs
  const out = [];
  for (const h of spans) {
    const last = out[out.length - 1];
    if (!last) {
      out.push(h);
      continue;
    }

    const overlaps = h.startCol < last.endCol;
    if (!overlaps) {
      out.push(h);
      continue;
    }

    // overlap: keep higher severity; if equal, keep the earlier (last)
    if (severityRank(h.className) > severityRank(last.className)) {
      // replace last with current if current is stronger
      out[out.length - 1] = h;
    }
    // else ignore h
  }

  // final sort by start
  out.sort((a, b) => a.startCol - b.startCol);
  return out;
}

function sliceLineWithHighlights(line, highlights) {
  const safe = normalizeHighlights(line, highlights);
  if (!safe.length) return [{ text: line, className: "" }];

  const out = [];
  let cursor = 0;

  for (const h of safe) {
    if (h.startCol > cursor) {
      out.push({ text: line.slice(cursor, h.startCol), className: "" });
    }
    out.push({
      text: line.slice(h.startCol, h.endCol),
      className: h.className,
    });
    cursor = h.endCol;
  }

  if (cursor < line.length)
    out.push({ text: line.slice(cursor), className: "" });
  return out;
}

export default function CodePreview({ viewMode, code, model, derived }) {
  const text = useMemo(() => {
    if (viewMode === "comments") return codeToCommentsOnly(code);
    if (viewMode === "semantic") return modelToSemanticOutline(model);
    return code;
  }, [viewMode, code, model]);

  const mutedLines = useMemo(() => computeMutedLines(model), [model]);

  const prunedIds = useMemo(() => {
    const p = model?.pruned ?? {};
    return new Set(Object.keys(p).filter((id) => p[id]));
  }, [model]);

  // Optional target severity sets (if you added them)
  const dangerTargets = derived?.dangerTargetIds;
  const warnTargets = derived?.warnTargetIds;

  // Highlights for refs that point to PRUNED targets
  const highlightsByLine = useMemo(() => {
    const map = new Map();
    const refs = model?.refs ?? [];

    for (const r of refs) {
      const targetId = r.targetId ?? r.target ?? r.to ?? r.targetNodeId;
      if (!targetId) continue;
      if (!prunedIds.has(targetId)) continue; // direct: pruned decl/function id

      const line = r.line ?? r.lineNo ?? r.row ?? r.startLine ?? r.loc?.line;
      const startCol = r.startCol ?? r.colStart ?? r.start ?? r.loc?.startCol;
      const endCol = r.endCol ?? r.colEnd ?? r.end ?? r.loc?.endCol;

      if (
        !Number.isInteger(line) ||
        !Number.isInteger(startCol) ||
        !Number.isInteger(endCol)
      ) {
        continue;
      }

      const refKind = norm(r.kind ?? r.edgeKind ?? r.type);

      // ✅ bulletproof severity:
      // - calls => danger ALWAYS (this is the exact greet("World") case)
      // - else use derived sets if present, otherwise warn
      const isDanger =
        refKind === "calls" ||
        refKind === "call" ||
        (dangerTargets?.has?.(targetId) ?? false);

      const isWarn =
        !isDanger && ((warnTargets?.has?.(targetId) ?? false));

      const className = isDanger
        ? "codeToken--danger"
        : isWarn
          ? "codeToken--warn"
          : "";

      if (!map.has(line)) map.set(line, []);
      map.get(line).push({ startCol, endCol, className });
    }

    return map;
  }, [model, prunedIds, dangerTargets, warnTargets]);

  if (viewMode !== "code") {
    return (
      <div className={`codePreview ${viewMode}`}>
        <pre>{text}</pre>
      </div>
    );
  }

  const lines = code.split("\n");
  return (
    <div className={`codePreview ${viewMode}`}>
      <pre className="codeLines" aria-label="Code preview">
        {lines.map((line, idx) => {
          const lineNo = idx + 1;
          const isMuted =
            mutedLines?.has?.(lineNo) || mutedLines?.[lineNo] === true;
          const parts = sliceLineWithHighlights(
            line,
            highlightsByLine.get(lineNo),
          );

          return (
            <div
              key={lineNo}
              id={`code-line-${lineNo}`}
              className={`codeLine${isMuted ? " codeLine--muted" : ""}`}
              data-line={lineNo}
            >
              <span className="codeLine__no">{lineNo}</span>
              <span className="codeLine__text">
                {parts.map((p, i) => (
                  <span key={i} className={p.className}>
                    {p.text.length ? p.text : "\u00A0"}
                  </span>
                ))}
                {line.length === 0 ? "\u00A0" : null}
              </span>
            </div>
          );
        })}
      </pre>
    </div>
  );
}
