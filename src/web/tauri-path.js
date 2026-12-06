// Web shim for `@tauri-apps/api/path` (only `basename` is used).

export async function basename(path) {
  if (path && typeof path.name === "string") return path.name; // File / Blob
  if (typeof path !== "string") return "";
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] ?? "";
}
