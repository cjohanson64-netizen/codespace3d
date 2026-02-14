export function exportState({ sampleKey, code, model }) {
  return JSON.stringify({ sampleKey, code, model }, null, 2);
}

export function importStateFromText(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON");
  if (!parsed.model) throw new Error("Missing model");
  return parsed;
}
