export function createHistory(limit = 50) {
  let stack = [];
  let idx = -1;

  function trim() {
    if (stack.length > limit) {
      const extra = stack.length - limit;
      stack = stack.slice(extra);
      idx = Math.max(-1, idx - extra);
    }
  }

  return {
    replace(model) {
      stack = [structuredClone(model)];
      idx = 0;
    },
    push(model) {
      stack = stack.slice(0, idx + 1);
      stack.push(structuredClone(model));
      idx = stack.length - 1;
      trim();
    },
    undo() {
      if (idx <= 0) return null;
      idx -= 1;
      return structuredClone(stack[idx]);
    },
    redo() {
      if (idx >= stack.length - 1) return null;
      idx += 1;
      return structuredClone(stack[idx]);
    },
    canUndo() {
      return idx > 0;
    },
    canRedo() {
      return idx >= 0 && idx < stack.length - 1;
    }
  };
}
