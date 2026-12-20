// Deterministic 7-char "commit hash" for a label (FNV-1a). Same label,
// same hash, every build: the graph reads like a real log.
export function hash(label: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}
