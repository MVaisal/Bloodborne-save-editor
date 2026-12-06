// Web shim for `@tauri-apps/api/core` (`invoke`).
//
// Replaces the Tauri IPC bridge in the web build: every Tauri command
// from `src-tauri/src/lib.rs` is routed to the stateful `BbSave`
// WebAssembly object in `../wasm-pkg/` (see `crates/bb-wasm/README.md`
// for the 32-command mapping this file follows). The Tauri state
// `Mutex<Option<SaveData>>` becomes the singleton `activeSave` below;
// `make_save(path)` becomes "construct BbSave from the picked file's
// bytes" and `save(path)` becomes "download `to_bytes()`".
//
// Error messages thrown by the WASM core are rethrown untouched so the
// frontend shows exactly the same text as the desktop app.

import init, { initSync, BbSave } from "../wasm-pkg/bb_wasm.js";

let wasmReady = false;
let initPromise = null;
let activeSave = null;
let originalBytes = null; // backup of the bytes as opened
let activeFileName = "save";

/** Last bytes handed to the download path (used by the Node smoke test). */
export const __lastDownload = { bytes: null, name: null };

/** Test hook: initialise the WASM module synchronously from raw bytes. */
export function __initWasmSync(bytes) {
  if (!wasmReady) {
    initSync({ module: bytes });
    wasmReady = true;
  }
}

async function ensureWasm() {
  if (wasmReady) return;
  if (!initPromise) {
    initPromise = init().then(() => {
      wasmReady = true;
    });
  }
  await initPromise;
}

function requireSave() {
  if (!activeSave) throw new Error("No save loaded");
  return activeSave;
}

async function readBytes(path) {
  if (path instanceof Uint8Array) return path;
  if (Array.isArray(path)) return Uint8Array.from(path);
  if (path && typeof path.arrayBuffer === "function") {
    // File / Blob picked through the dialog shim or drag & drop.
    return new Uint8Array(await path.arrayBuffer());
  }
  throw new Error("No file selected");
}

function fileNameOf(path, fallback) {
  if (path && typeof path.name === "string" && path.name) return path.name;
  if (typeof path === "string" && path) {
    const parts = path.split(/[\\/]/);
    return parts[parts.length - 1] || fallback;
  }
  return fallback;
}

async function downloadBytes(bytes, name, target) {
  __lastDownload.bytes = bytes;
  __lastDownload.name = name;

  // File System Access handle coming from the dialog shim's save().
  if (target && typeof target.createWritable === "function") {
    const writable = await target.createWritable();
    await writable.write(bytes);
    await writable.close();
    return;
  }

  if (typeof document === "undefined") return; // Node harness: bytes captured above.

  const blob = new Blob([bytes], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download the untouched bytes of the currently opened save (auto-backup). */
export async function downloadBackup() {
  if (!originalBytes) throw new Error("No save loaded");
  await downloadBytes(originalBytes, `${activeFileName}.bak`, null);
}

function parse(json) {
  return JSON.parse(json);
}

export async function invoke(cmd, args = {}) {
  await ensureWasm();
  try {
    return await dispatch(cmd, args);
  } catch (e) {
    // The WASM core throws raw strings; normalise to Error objects so
    // frontend catch blocks see `.message` with the original text.
    throw e instanceof Error ? e : new Error(String(e));
  }
}

async function dispatch(cmd, args) {
  switch (cmd) {
    case "make_save": {
      const bytes = await readBytes(args.path);
      // Throws Error("Failed to load file, make sure its a decrypted
      // character.") on bad input, exactly like the Tauri command.
      activeSave = new BbSave(bytes);
      originalBytes = Uint8Array.from(bytes);
      activeFileName = fileNameOf(args.path, "save");
      return parse(activeSave.to_json());
    }

    case "save": {
      // The Tauri command ignores the extra `save` JSON argument the
      // frontend sends; the backend state is authoritative, and so is
      // the BbSave instance here.
      if (args.path === null || args.path === undefined) {
        throw new Error("Save cancelled");
      }
      const bytes = requireSave().to_bytes();
      await downloadBytes(bytes, fileNameOf(args.path, activeFileName), args.path);
      return "Changes saved.";
    }

    case "export_appearance": {
      const bytes = requireSave().export_appearance();
      await downloadBytes(bytes, fileNameOf(args.path, "appearance"), args.path);
      return "Successfully exported";
    }

    case "import_appearance": {
      const bytes = await readBytes(args.path);
      return requireSave().import_appearance(bytes);
    }

    // Static resource commands (no save needs to be loaded).
    case "return_weapons":
      return parse(BbSave.return_weapons());
    case "return_armors":
      return parse(BbSave.return_armors());
    case "return_items":
      return parse(BbSave.return_items());
    case "return_gem_effects":
      return parse(BbSave.return_gem_effects());
    case "return_rune_effects":
      return parse(BbSave.return_rune_effects());
    case "get_version":
      return BbSave.get_version();

    // Commands returning the edited save as a Value.
    case "edit_quantity":
      return parse(
        requireSave().edit_quantity(args.number, args.id, args.value, args.isStorage),
      );
    case "transform_item":
      return parse(
        requireSave().transform_item(
          args.index,
          args.id,
          args.newId,
          args.articleType,
          args.isStorage,
        ),
      );
    case "edit_effect":
      return parse(
        requireSave().edit_effect(
          args.newEffectId,
          args.index,
          typeof args.info === "string" ? args.info : JSON.stringify(args.info),
        ),
      );
    case "edit_shape":
      return parse(
        requireSave().edit_shape(
          args.newShape,
          typeof args.info === "string" ? args.info : JSON.stringify(args.info),
        ),
      );
    case "equip_gem":
      return parse(
        requireSave().equip_gem(
          args.upgradeIndex,
          args.articleType,
          args.articleIndex,
          args.slotIndex,
          args.isStorage,
        ),
      );
    case "unequip_gem":
      return parse(
        requireSave().unequip_gem(
          args.articleType,
          args.articleIndex,
          args.slotIndex,
          args.isStorage,
        ),
      );
    case "add_item":
      return parse(requireSave().add_item(args.id, args.quantity, args.isStorage));
    case "add_armor_or_weapon":
      return parse(requireSave().add_armor_or_weapon(args.id, args.isStorage));
    case "edit_slot":
      return parse(
        requireSave().edit_slot(
          args.isStorage,
          args.articleType,
          args.articleIndex,
          args.slotIndex,
          args.newShape,
        ),
      );
    case "change_weapon_level":
      return parse(
        requireSave().change_weapon_level(
          args.articleType,
          args.articleIndex,
          args.isStorage,
          args.level,
        ),
      );
    case "weapon_stats":
      return parse(
        requireSave().weapon_stats(args.weaponId, Uint32Array.from(args.gemEffects)),
      );

    // Commands returning primitives / strings.
    case "set_username":
      return requireSave().set_username(args.newUsername);
    case "fix_isz":
      return requireSave().fix_isz();
    case "get_isz":
      return Array.from(requireSave().get_isz());
    case "get_playtime":
      return requireSave().get_playtime();

    // Void commands (frontend only awaits completion).
    case "edit_stat":
      requireSave().edit_stat(args.relOffset, args.length, args.times, args.value);
      return undefined;
    case "set_playtime":
      requireSave().set_playtime(Uint8Array.from(args.newPlaytime));
      return undefined;
    case "set_flag":
      requireSave().set_flag(args.offset, args.newValue);
      return undefined;
    case "apply_mask_and":
      requireSave().apply_mask_and(args.offset, args.mask);
      return undefined;
    case "apply_mask_or":
      requireSave().apply_mask_or(args.offset, args.mask);
      return undefined;
    case "edit_coordinates":
      requireSave().edit_coordinates(args.x, args.y, args.z);
      return undefined;
    case "teleport":
      requireSave().teleport(args.x, args.y, args.z, Uint8Array.from(args.mapId));
      return undefined;

    default:
      throw new Error(`Unknown command: ${cmd}`);
  }
}
