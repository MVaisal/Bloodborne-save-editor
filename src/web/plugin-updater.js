// Web shim for `@tauri-apps/plugin-updater`.
//
// There is no self-updater on the web; `check()` resolves `null` so
// `UpdateModal` renders nothing, exactly as when no update is found.

export async function check() {
  return null;
}
