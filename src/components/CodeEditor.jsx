import React, { useMemo } from "react";
import Editor from "@monaco-editor/react";
import { analyzeCode } from "../lib/analyze.js";

function computeMarkers(code) {
  try {
    analyzeCode(code, "main.js"); // reuse your parser
    return [];
  } catch (e) {
    // Babel parse errors often include loc: { line, column }
    const line = e?.loc?.line ?? 1;
    const column = (e?.loc?.column ?? 0) + 1;

    return [
      {
        startLineNumber: line,
        startColumn: column,
        endLineNumber: line,
        endColumn: column + 1,
        message: e?.message ?? "Parse error",
        severity: 8 // Error
      }
    ];
  }
}

export default function CodeEditor({ code, onChange, theme = "vs-dark" }) {
  const markers = useMemo(() => computeMarkers(code), [code]);

  function handleMount(editor, monaco) {
    const model = editor.getModel();
    if (!model) return;

    monaco.editor.setModelMarkers(model, "owner", markers);
  }

  // re-apply markers when code changes
  function handleChange(value, ev) {
    onChange(value ?? "");
  }

  return (
    <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--border)" }}>
      <Editor
        height="220px"
        defaultLanguage="javascript"
        value={code}
        onChange={handleChange}
        theme={theme}
        onMount={(editor, monaco) => {
          handleMount(editor, monaco);

          // update markers live
          const model = editor.getModel();
          if (!model) return;

          const apply = () => monaco.editor.setModelMarkers(model, "owner", computeMarkers(editor.getValue()));
          const sub = editor.onDidChangeModelContent(() => apply());

          // set options
          editor.updateOptions({
            minimap: { enabled: false },
            fontSize: 12,
            lineNumbers: "on",
            wordWrap: "on",
            scrollBeyondLastLine: false
          });

          // cleanup not needed for Beta
          void sub;
        }}
      />
    </div>
  );
}
