// Web build: shim `invoke(cmd, args)` pengganti "@tauri-apps/api/core".
//
// Tanda tangan sama seperti pemanggilan invoke yang ada di frontend
// (invoke("command", { camelCaseArgs }) -> Promise<hasil>), jadi komponen UI
// tidak perlu berubah selain mengganti import-nya ke modul ini.
//
// Arsitektur:
//   - Satu instance BbSave aktif disimpan di modul ini (menggantikan
//     MutexSave di sisi Rust). `make_save` membuat instance baru dari bytes
//     file yang dipilih; `save` mengembalikan pesan sukses (bytes hasil
//     to_bytes() diambil lewat getSaveBytes() oleh lapisan file web).
//   - Argumen camelCase dari frontend dinormalisasi ke snake_case (nama
//     parameter Rust) HANYA di level atas. Isi `info` (edit_effect /
//     edit_shape) dibiarkan apa adanya karena kode Rust membaca
//     info["isStorage"], info["equipped"]["articleType"], dst. dalam
//     bentuk camelCase.
//   - Hasil method WASM bisa berupa JSON string (kontrak: "return JSON
//     string/primitif sesuai command asli") atau nilai JS langsung; helper
//     parseJsonResult() menangani keduanya.
//
// Asumsi adaptor (terdokumentasi, hanya file ini yang perlu diubah bila
// paket asli Kiko berbeda): setiap method BbSave dipanggil dengan SATU objek
// argumen berisi key snake_case yang sama dengan parameter command Rust.
// Bila method Kiko ternyata positional, ubah pemanggilan di DISPATCH di bawah
// ini saja; komponen UI tidak tersentuh.
//
// Perintah yang TIDAK ada di kontrak BbSave tapi dipakai frontend:
//   - "make_save": dibuat di sini (new BbSave(bytes) + to_json()).
//   - "save": mengembalikan string "Changes saved." (paritas Tauri);
//     pengunduhan file dilakukan lapisan web (src/web/files.js).
//   - "get_version": tidak dipanggil UI saat ini; dikembalikan dari
//     konstanta CARGO_PKG_VERSION ("0.11.1") bila belum ada instance,
//     atau dari bb.get_version() bila ada.

import { loadWasm } from "./wasm.js";

export const APP_VERSION = "0.11.1";

const STUB_HINT = "WASM core belum terpasang (stub)";

let bbSave = null;
let originalBytes = null;
let fileName = "";
let lastExportedBytes = null;

export function setActiveSave(instance, bytes, name) {
  bbSave = instance;
  originalBytes = bytes;
  fileName = name || "";
  lastExportedBytes = null;
}

export function getBbSave() {
  return bbSave;
}

export function getOriginalBytes() {
  return originalBytes;
}

export function getFileName() {
  return fileName;
}

/** Bytes save hasil edit (BbSave.to_bytes()). */
export function getSaveBytes() {
  if (!bbSave) throw new Error("No save loaded.");
  return bbSave.to_bytes();
}

/** Bytes face terakhir dari export_appearance (bila method WASM mengembalikannya). */
export function getLastExportedBytes() {
  return lastExportedBytes;
}

function toSnakeCase(key) {
  return key.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);
}

/** Normalisasi key argumen level atas camelCase -> snake_case. */
function normalizeArgs(args) {
  if (!args || typeof args !== "object") return args;
  const out = {};
  for (const [key, value] of Object.entries(args)) {
    out[toSnakeCase(key)] = value;
  }
  return out;
}

/** Parse hasil method WASM: JSON string -> objek, string biasa -> string, objek -> objek. */
function parseJsonResult(value) {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function requireSave() {
  if (!bbSave) throw new Error("No save loaded.");
  return bbSave;
}

// Perintah yang di Rust mengembalikan seluruh SaveData sebagai JSON.
const SAVE_JSON_COMMANDS = new Set([
  "edit_quantity",
  "transform_item",
  "edit_effect",
  "edit_shape",
  "edit_slot",
  "equip_gem",
  "unequip_gem",
  "add_item",
  "add_armor_or_weapon",
]);

// Perintah yang di Rust mengembalikan string pesan (bukan JSON).
const MESSAGE_COMMANDS = new Set([
  "set_username",
  "export_appearance",
  "import_appearance",
  "fix_isz",
]);

// Perintah yang di Rust tidak mengembalikan apa pun.
const VOID_COMMANDS = new Set([
  "set_flag",
  "apply_mask_and",
  "apply_mask_or",
  "edit_stat",
  "set_playtime",
  "edit_coordinates",
  "teleport",
]);

// Perintah yang di Rust mengembalikan data statis (JSON resource).
const STATIC_JSON_COMMANDS = new Set([
  "return_weapons",
  "return_armors",
  "return_items",
  "return_gem_effects",
  "return_rune_effects",
]);

async function dispatchContract(cmd, args) {
  // get_version tidak butuh save yang sedang dibuka (sama seperti di Tauri).
  if (cmd === "get_version") {
    if (bbSave && typeof bbSave.get_version === "function") {
      return bbSave.get_version();
    }
    return APP_VERSION;
  }

  const bb = requireSave();
  const a = normalizeArgs(args);

  // make_save / save ditangani di invoke() (bukan method BbSave).
  switch (cmd) {
    case "get_isz": {
      const v = bb.get_isz();
      return Array.from(v);
    }

    case "get_playtime":
      return bb.get_playtime();

    case "weapon_stats": {
      // Frontend mengirim { weaponId, gemEffects } (camelCase).
      const v = bb.weapon_stats(a);
      return parseJsonResult(v);
    }

    case "change_weapon_level": {
      const v = bb.change_weapon_level(a);
      return parseJsonResult(v); // { save, weapon }
    }

    case "export_appearance": {
      // Web tidak punya path: method WASM dipanggil tanpa path. Bila ia
      // mengembalikan bytes face (Uint8Array / { bytes }), simpan untuk
      // diunduh lapisan web; bila hanya pesan string, teruskan pesannya.
      const v = bb.export_appearance();
      if (v instanceof Uint8Array) {
        lastExportedBytes = v;
        return "Successfully exported";
      }
      if (v && typeof v === "object" && v.bytes instanceof Uint8Array) {
        lastExportedBytes = v.bytes;
        return "Successfully exported";
      }
      return v;
    }

    case "import_appearance": {
      // Web: bytes file face dioper dari pemilih file ({ bytes }).
      // Bila method Kiko menerima bytes, teruskan; bila tidak ada bytes
      // (pemanggilan lama dengan { path }), beri error yang jelas.
      if (a && a.bytes instanceof Uint8Array) {
        return bb.import_appearance(a.bytes);
      }
      if (a && typeof a.bytes === "string") {
        return bb.import_appearance(a.bytes);
      }
      throw new Error(
        "import_appearance web membutuhkan bytes file face (buka lewat pemilih file)",
      );
    }

    default: {
      if (STATIC_JSON_COMMANDS.has(cmd)) {
        return parseJsonResult(bb[cmd]());
      }
      if (SAVE_JSON_COMMANDS.has(cmd)) {
        return parseJsonResult(bb[cmd](a));
      }
      if (MESSAGE_COMMANDS.has(cmd)) {
        return bb[cmd](a);
      }
      if (VOID_COMMANDS.has(cmd)) {
        bb[cmd](a);
        return undefined;
      }
      throw new Error(`Unknown invoke command: ${cmd}`);
    }
  }
}

/**
 * Shim invoke(cmd, args) — pengganti invoke Tauri.
 *
 * - "make_save": args { bytes: Uint8Array, name?: string } (web) ->
 *   membuat instance BbSave baru, menyimpan bytes asli + nama file,
 *   mengembalikan SaveData hasil parse to_json().
 * - "save": mengembalikan "Changes saved." (paritas Tauri). Bytes hasil
 *   edit diambil lewat getSaveBytes() dan diunduh oleh src/web/files.js.
 * - 30 method kontrak BbSave: didispatch ke instance aktif.
 */
export async function invoke(cmd, args) {
  if (cmd === "make_save") {
    const bytes = args && args.bytes instanceof Uint8Array ? args.bytes : null;
    if (!bytes) {
      throw new Error(
        "make_save web membutuhkan bytes file (buka lewat pemilih file)",
      );
    }
    const mod = await loadWasm();
    let instance;
    try {
      instance = new mod.BbSave(bytes);
    } catch (e) {
      throw new Error(e && e.message ? e.message : String(e));
    }
    setActiveSave(instance, bytes, (args && args.name) || "");
    return parseJsonResult(instance.to_json());
  }

  if (cmd === "save") {
    requireSave();
    return "Changes saved.";
  }

  // Semua command lain butuh WASM ter-load + instance aktif.
  await loadWasm();
  try {
    return await dispatchContract(cmd, args);
  } catch (e) {
    // Teruskan pesan error sebagai string, seperti Tauri (Err(String)).
    if (e && e.message === STUB_HINT) throw e;
    if (e instanceof Error) throw e;
    throw new Error(String(e));
  }
}
