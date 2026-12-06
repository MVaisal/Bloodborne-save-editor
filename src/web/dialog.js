// Web build: pengganti "@tauri-apps/plugin-dialog" + "@tauri-apps/api/path".
//
// API dibuat sedekat mungkin dengan pemakaian yang ada di frontend:
//   - openFile(...)   -> { name, bytes: Uint8Array } | null (pengganti dialog.open yang
//                        mengembalikan path string; di web tidak ada path, yang ada
//                        nama + isi file).
//   - saveFile(...)   -> mengunduh bytes lewat File System Access API
//                        (showSaveFilePicker) bila tersedia, fallback ke
//                        download blob <a download> (pengganti dialog.save).
//   - message(...)    -> window.alert (pengganti message box native Tauri).
//   - basename(path)  -> nama file dari sebuah path.
//
// Catatan: dialog.open/save Tauri mengembalikan null bila pengguna batal;
// openFile/saveFile di sini melempar AbortError (atau mengembalikan null
// untuk openFile) pada pembatalan — pemanggil sudah menangani keduanya
// (try/catch atau cek null), sama seperti kode aslinya.
export function basename(path) {
  return String(path || "")
    .split(/[\\/]/)
    .pop();
}

/** Buka pemilih file browser. Kembalikan { name, bytes } atau null bila batal. */
export function openFile({ title, accept } = {}) {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    if (accept) input.accept = accept;
    if (title) input.title = title;
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        resolve({ name: file.name, bytes: new Uint8Array(buf) });
      } catch (e) {
        reject(e);
      }
    });
    input.click();
  });
}

function downloadBlob(bytes, filename, type = "application/octet-stream") {
  const blob =
    bytes instanceof Blob ? bytes : new Blob([bytes], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Simpan bytes ke file. showSaveFilePicker bila tersedia (pengguna memilih
 * lokasi + nama seperti dialog.save Tauri), fallback download blob dengan
 * nama yang diberikan. Mengembalikan nama file yang dipakai, atau melempar
 * AbortError bila pengguna membatalkan picker.
 */
export async function saveFile({ defaultName, bytes, type } = {}) {
  const filename = defaultName || "save.bin";
  if (
    typeof window !== "undefined" &&
    "showSaveFilePicker" in window &&
    typeof window.showSaveFilePicker === "function"
  ) {
    const handle = await window.showSaveFilePicker({
      suggestedName: filename,
    });
    const writable = await handle.createWritable();
    await writable.write(bytes instanceof Blob ? bytes : new Blob([bytes], { type }));
    await writable.close();
    return handle.name || filename;
  }
  downloadBlob(bytes, filename, type);
  return filename;
}

/** Message box pengganti dialog.message Tauri. */
export async function message(text, _opts) {
  window.alert(String(text == null ? "" : text));
}

export const dialog = { open: openFile, save: saveFile, message };
