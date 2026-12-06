# Lapisan web (`src/web/`)

Pengganti seluruh pemakaian Tauri di frontend agar aplikasi berjalan sebagai
web murni (GitHub Pages, base `./`, HashRouter).

## File

- `wasm.js` — loader WASM: `loadWasm()` (dynamic import
  `../wasm-pkg/bloodborne_wasm.js`, init sekali, hasil di-cache).
- `invoke.js` — shim `invoke(cmd, args)` dengan tanda tangan sama seperti
  `@tauri-apps/api/core`. Menyimpan satu instance `BbSave` aktif + bytes asli
  + nama file selama sesi. Dispatch mencakup 30 method kontrak `BbSave`
  (lihat tabel di bawah) + `make_save` (new BbSave + to_json) + `save`
  (pesan "Changes saved.", bytes diambil via `getSaveBytes()`).
- `dialog.js` — pengganti `@tauri-apps/plugin-dialog`: `openFile()` (pemilih
  file -> `{ name, bytes }`), `saveFile()` (showSaveFilePicker bila ada,
  fallback download blob), `message()` (window.alert), `basename()`.
- `files.js` — alur file: `loadSaveFile()` (buka + auto-backup `.bak`),
  `downloadSave()`, `downloadBackup()`, `exportAppearanceFile()`,
  `importAppearanceFile()`.
- `asset.js` — `asset("assets/...")` -> path relatif terhadap Vite base,
  untuk semua gambar di `public/assets/` (agar tidak 404 di subpath Pages).

## Tabel dispatch shim (35 callsite invoke di frontend -> handler)

| Command | Handler | Return ke frontend |
| --- | --- | --- |
| make_save | new BbSave(bytes) + to_json() | SaveData (objek) |
| save | pesan sukses (tanpa unduh; unduh di files.js) | "Changes saved." |
| edit_quantity, transform_item, edit_effect, edit_shape, edit_slot, equip_gem, unequip_gem, add_item, add_armor_or_weapon | BbSave method + parse JSON string | SaveData (objek) |
| change_weapon_level | BbSave method + parse JSON string | { save, weapon } |
| weapon_stats | BbSave method + parse JSON string | WeaponStats (objek) |
| return_weapons, return_armors, return_items, return_gem_effects, return_rune_effects | BbSave method + parse JSON string | data statis (objek) |
| get_isz | BbSave method | [u8, u8] (Array) |
| get_playtime | BbSave method | u32 |
| get_version | BbSave method / konstanta "0.11.1" | string |
| set_username, export_appearance, import_appearance, fix_isz | BbSave method | string pesan |
| set_flag, apply_mask_and, apply_mask_or, edit_stat, set_playtime, edit_coordinates, teleport | BbSave method | undefined |

Total: 35 callsite invoke di 19 file -> 35 dispatch (30 command berbeda:
28 method kontrak + make_save + save). Method kontrak yang belum dipakai
UI saat ini tapi sudah didispatch: `get_version`, `get_playtime`.

## Konvensi argumen

Frontend mengirim argumen camelCase (seperti ke Tauri). Shim menormalisasi
key level atas ke snake_case (nama parameter Rust). Isi objek `info`
(edit_effect/edit_shape) TIDAK dinormalisasi karena kode Rust membacanya
dalam camelCase (`info["isStorage"]`, `info["equipped"]["articleType"]`).

Method BbSave dipanggil dengan satu objek argumen. Bila paket asli Kiko
memakai argumen positional, ubah hanya pemanggilan di `invoke.js`.

## Auto-backup

Aplikasi asli membuat `<path>.bak` saat file dibuka (FileData::build).
Di web, `loadSaveFile()` otomatis mengunduh `<nama>.bak` dari bytes asli
saat load berhasil; bytes asli juga disimpan di memori selama sesi.

## Yang dihapus / diganti

- `@tauri-apps/api/core` invoke -> `src/web/invoke.js` (semua import diganti).
- `@tauri-apps/plugin-dialog` -> `src/web/dialog.js` (open/save/message).
- `@tauri-apps/plugin-shell` -> tidak dipakai di UI (import di App.jsx
  memang tidak terpakai); `shell.open` setara web: `window.open(url,
  "_blank", "noopener")` bila dibutuhkan.
- `@tauri-apps/plugin-updater` -> dihapus; `UpdateModal` (src/Update.jsx)
  render null di web.
- `@tauri-apps/api/path` basename -> nama file dari File/pemilih file.
- `BrowserRouter` -> `HashRouter` (App.jsx); `vite.config` base `'./'`.
- Dependensi `@tauri-apps/*` dihapus dari package.json (build web tidak
  lagi menginstalnya); script `build:web` = `vite build`.
