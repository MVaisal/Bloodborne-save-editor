// Web shim for `@tauri-apps/plugin-shell` (`open` -> `window.open`).

export async function open(url) {
  if (typeof window !== "undefined") window.open(url, "_blank", "noopener");
}
