// Web build: alur file save di browser.
//
// - loadSaveFile({ name, bytes }): baca save lewat WASM (new BbSave(bytes)),
//   simpan bytes asli + nama file di memori selama sesi, dan OTOMATIS mengunduh
//   salinan backup `<nama>.bak` dari bytes asli — meniru perilaku aplikasi
//   asli (FileData::build di src-tauri membuat `<path>.bak` saat file dibuka).
//   Mengembalikan SaveData hasil parse to_json().
// - downloadSave(): ambil bytes hasil edit (BbSave.to_bytes()) dan simpan
//   lewat File System Access API / fallback download blob, dengan nama file
//   asli. Mengembalikan "Changes saved." (paritas pesan Tauri).
// - downloadBackup(): unduh ulang salinan backup bytes asli.
// - exportAppearanceFile(): panggil invoke("export_appearance"); bila method
//   WASM mengembalikan bytes face, unduh sebagai `<nama>.face`.
// - importAppearanceFile({ name, bytes }): teruskan bytes ke
//   invoke("import_appearance", { bytes }).
//
// Bytes asli tetap disimpan di memori selama sesi (modul invoke.js),
// sehingga backup selalu bisa diunduh ulang tanpa membaca ulang file.
import { invoke, getSaveBytes, getOriginalBytes, getFileName, getLastExportedBytes } from "./invoke.js";
import { saveFile } from "./dialog.js";

function downloadBlob(bytes, filename, type = "application/octet-stream") {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function stemOf(name) {
  const base = String(name || "save").split(/[\\/]/).pop();
  const i = base.lastIndexOf(".");
  return i > 0 ? base.slice(0, i) : base;
}

export async function loadSaveFile(picked) {
  const { name, bytes } = picked || {};
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    throw new Error("File save kosong atau tidak terbaca.");
  }
  const parsedSave = await invoke("make_save", { bytes, name });
  // Auto-backup: salinan bytes asli, seperti `<path>.bak` di aplikasi asli.
  downloadBlob(bytes, `${name}.bak`);
  return parsedSave;
}

export async function downloadSave() {
  const bytes = getSaveBytes();
  const name = getFileName() || "save.bin";
  await saveFile({ defaultName: name, bytes });
  return "Changes saved.";
}

export function downloadBackup() {
  const bytes = getOriginalBytes();
  if (!bytes) throw new Error("No save loaded.");
  downloadBlob(bytes, `${getFileName()}.bak`);
}

export async function exportAppearanceFile() {
  const msg = await invoke("export_appearance");
  const bytes = getLastExportedBytes();
  if (bytes) {
    const name = `${stemOf(getFileName() || "appearance")}.face`;
    await saveFile({ defaultName: name, bytes });
  }
  return msg;
}

export async function importAppearanceFile(picked) {
  const { bytes } = picked || {};
  if (!(bytes instanceof Uint8Array)) {
    throw new Error("File face tidak terbaca.");
  }
  return invoke("import_appearance", { bytes });
}
