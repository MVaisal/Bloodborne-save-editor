// STUB — WASM core belum terpasang.
//
// File ini meniru keluaran `wasm-pack --target web` dari crate inti (BbSave)
// HANYA dari sisi antarmuka, supaya frontend web bisa di-build dan dijalankan
// sebelum paket asli dari Kiko tersedia. Setiap method melempar Error yang
// jelas: "WASM core belum terpasang (stub)".
//
// Saat paket asli tiba, ganti SELURUH isi direktori src/wasm-pkg/ dengan
// hasil wasm-pack Kiko (file entry WAJIB tetap bernama
// `bloodborne_wasm.js` dengan default export init() + named export BbSave).
// Kode frontend (src/web/* dan komponen) TIDAK perlu diubah.
//
// Kontrak yang diimplementasikan stub ini (harus sama persis dengan paket asli):
//   - default export init() async
//   - class BbSave:
//       constructor(bytes: Uint8Array) — throw Error string bila gagal
//       to_json(): string              — JSON SaveData (bentuk sama seperti
//                                       return make_save Tauri)
//       to_bytes(): Uint8Array
//       30 method bernama sama persis dengan command Tauri, masing-masing
//       dipanggil shim dengan SATU objek argumen berisi key snake_case yang
//       sama dengan parameter command Rust-nya; return JSON string untuk
//       command yang di Rust mengembalikan Value, dan primitif/string untuk
//       yang lain (lihat src/web/invoke.js + src/wasm-pkg/README.md):
//       edit_quantity, return_weapons, return_armors, return_items,
//       return_gem_effects, return_rune_effects, transform_item, edit_stat,
//       edit_effect, edit_shape, equip_gem, unequip_gem, export_appearance,
//       import_appearance, set_username, get_version, add_item,
//       add_armor_or_weapon, edit_slot, get_isz, fix_isz, get_playtime,
//       set_playtime, set_flag, edit_coordinates, teleport,
//       change_weapon_level, apply_mask_and, apply_mask_or, weapon_stats.
//
// Catatan khusus export_appearance / import_appearance (web, tanpa filesystem):
//   - export_appearance() di web dipanggil TANPA path. Bila paket asli
//     mengembalikan bytes face (Uint8Array), lapisan web mengunduhnya sebagai
//     `<nama>.face`; bila hanya mengembalikan string pesan, lapisan web hanya
//     menampilkan pesannya (paritas Tauri). Untuk ekspor yang bisa diunduh,
//     kembalikan bytes face dari method ini.
//   - import_appearance(bytes) di web menerima bytes file face (Uint8Array)
//     yang dipilih lewat pemilih file, bukan path.
const STUB_ERROR = "WASM core belum terpasang (stub)";

export default async function init() {
  // Stub: tidak ada modul .wasm yang perlu diinstansiasi.
  return;
}

export class BbSave {
  constructor(_bytes) {
    throw new Error(STUB_ERROR);
  }

  to_json() {
    throw new Error(STUB_ERROR);
  }

  to_bytes() {
    throw new Error(STUB_ERROR);
  }

  edit_quantity() {
    throw new Error(STUB_ERROR);
  }

  return_weapons() {
    throw new Error(STUB_ERROR);
  }

  return_armors() {
    throw new Error(STUB_ERROR);
  }

  return_items() {
    throw new Error(STUB_ERROR);
  }

  return_gem_effects() {
    throw new Error(STUB_ERROR);
  }

  return_rune_effects() {
    throw new Error(STUB_ERROR);
  }

  transform_item() {
    throw new Error(STUB_ERROR);
  }

  edit_stat() {
    throw new Error(STUB_ERROR);
  }

  edit_effect() {
    throw new Error(STUB_ERROR);
  }

  edit_shape() {
    throw new Error(STUB_ERROR);
  }

  equip_gem() {
    throw new Error(STUB_ERROR);
  }

  unequip_gem() {
    throw new Error(STUB_ERROR);
  }

  export_appearance() {
    throw new Error(STUB_ERROR);
  }

  import_appearance() {
    throw new Error(STUB_ERROR);
  }

  set_username() {
    throw new Error(STUB_ERROR);
  }

  get_version() {
    throw new Error(STUB_ERROR);
  }

  add_item() {
    throw new Error(STUB_ERROR);
  }

  add_armor_or_weapon() {
    throw new Error(STUB_ERROR);
  }

  edit_slot() {
    throw new Error(STUB_ERROR);
  }

  get_isz() {
    throw new Error(STUB_ERROR);
  }

  fix_isz() {
    throw new Error(STUB_ERROR);
  }

  get_playtime() {
    throw new Error(STUB_ERROR);
  }

  set_playtime() {
    throw new Error(STUB_ERROR);
  }

  set_flag() {
    throw new Error(STUB_ERROR);
  }

  edit_coordinates() {
    throw new Error(STUB_ERROR);
  }

  teleport() {
    throw new Error(STUB_ERROR);
  }

  change_weapon_level() {
    throw new Error(STUB_ERROR);
  }

  apply_mask_and() {
    throw new Error(STUB_ERROR);
  }

  apply_mask_or() {
    throw new Error(STUB_ERROR);
  }

  weapon_stats() {
    throw new Error(STUB_ERROR);
  }
}
