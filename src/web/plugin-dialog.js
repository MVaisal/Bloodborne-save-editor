// Web shim for `@tauri-apps/plugin-dialog`.
//
// `open` resolves the picked `File` (the core shim reads its bytes),
// `save` resolves a `FileSystemFileHandle` when the File System Access
// API is available and otherwise the suggested file name (the core
// shim then downloads through an anchor), and `message` maps to
// `window.alert`. Cancel resolves `null`, like the Tauri plugin.

import { downloadBackup } from "./tauri-core.js";

export { downloadBackup };

export async function open(options = {}) {
  if (typeof document === "undefined") return null;
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = Boolean(options.multiple);
    input.style.display = "none";
    input.addEventListener("change", () => {
      const files = Array.from(input.files ?? []);
      input.remove();
      if (files.length === 0) resolve(null);
      else resolve(options.multiple ? files : files[0]);
    });
    input.addEventListener("cancel", () => {
      input.remove();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}

export async function save(options = {}) {
  const suggestedName = options.defaultPath ?? "save";
  if (typeof window !== "undefined" && "showSaveFilePicker" in window) {
    try {
      return await window.showSaveFilePicker({ suggestedName });
    } catch {
      return null; // user cancelled
    }
  }
  return suggestedName;
}

export async function message(msg) {
  const text = msg?.message ?? String(msg);
  if (typeof window !== "undefined") window.alert(text);
  else console.log(text);
}

export async function ask(msg) {
  const text = msg?.message ?? String(msg);
  if (typeof window !== "undefined") return window.confirm(text);
  return false;
}

export const confirm = ask;
