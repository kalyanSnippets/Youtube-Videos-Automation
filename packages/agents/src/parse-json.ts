/**
 * Extracts a JSON object/array from a model response, tolerating markdown code fences -
 * including an unclosed opening fence (a response cut off before the closing ``` still has
 * a shot at parsing once the fence marker itself is stripped, rather than failing outright
 * on the literal backtick).
 */
export function parseJsonLoose(text: string): unknown {
  const t = text.trim();
  // Plain JSON first: its strings may hold ``` code blocks (guides, scripts), so never cut at an inner fence.
  try {
    return JSON.parse(t);
  } catch {
    /* try the wrapped forms below */
  }
  // Wrapped in a ```json fence: take everything up to the LAST fence.
  const open = t.match(/^```(?:json)?\s*/i);
  if (open) {
    const inner = t.slice(open[0].length);
    const end = inner.lastIndexOf("```");
    return JSON.parse((end >= 0 ? inner.slice(0, end) : inner).trim());
  }
  // Text around the JSON: the outermost { … } or [ … ].
  const first = t.search(/[{[]/);
  const last = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (first >= 0 && last > first) return JSON.parse(t.slice(first, last + 1));
  return JSON.parse(t);
}
