export const MAX_PATH = 512;

const bare = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** "/docs/*" matches everything below /docs, and /docs itself. A trailing slash makes no difference. */
export function matches(pattern: string, path: string): boolean {
  if (!pattern.endsWith("*")) return bare(pattern) === bare(path);
  const prefix = pattern.slice(0, -1);
  return path.startsWith(prefix) || bare(path) === bare(prefix);
}
