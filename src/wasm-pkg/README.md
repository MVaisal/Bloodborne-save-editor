# src/wasm-pkg/ — STUB (WASM core belum terpasang)

Direktori ini berisi **stub** antarmuka WASM `BbSave`, supaya frontend web
bisa di-build dan dijalankan sebelum paket asli dari Kiko tersedia. Semua
method stub melempar Error: `WASM core belum terpasang (stub)`.

## Yang ada di sini

- `bloodborne_wasm.js` — modul ESM stub: default export `init()` async dan
  named export class `BbSave` dengan 30 method kontrak + `to_json()` /
  `to_bytes()`.
- `bloodborne_wasm_bg.wasm` — placeholder modul WASM kosong (8 byte, header
  `\0asm` saja). Bukan modul asli; hanya supaya direktori ini berbentuk
  seperti keluaran wasm-pack. Stub `init()` tidak memuat file ini.

## Kontrak paket asli (yang harus dipenuhi saat integrasi)

Ganti **seluruh isi direktori ini** dengan hasil `wasm-pack --target web`
dari crate inti Kiko. Yang wajib sama:

- File entry tetap `bloodborne_wasm.js` (loader `src/web/wasm.js` mengimpor
  file ini). Bila nama crate Kiko menghasilkan nama file lain, sesuaikan
  import di `src/web/wasm.js` — itu satu-satunya tempat yang perlu diubah.
- Default export `init()` async (instansiasi modul WASM).
- Named export class `BbSave`:
  - `constructor(bytes: Uint8Array)` — throw Error (string) bila bytes bukan
    save Bloodborne yang valid / gagal parse.
  - `to_json(): string` — JSON SaveData, bentuk sama seperti return
    `make_save` Tauri.
  - `to_bytes(): Uint8Array` — bytes save hasil edit (untuk `save`).
  - 30 method bernama sama persis dengan command Tauri, dipanggil shim
    (`src/web/invoke.js`) dengan **satu objek argumen** berisi key
    **snake_case** yang sama dengan parameter command Rust-nya:
    `edit_quantity`, `return_weapons`, `return_armors`, `return_items`,
    `return_gem_effects`, `return_rune_effects`, `transform_item`,
    `edit_stat`, `edit_effect`, `edit_shape`, `equip_gem`, `unequip_gem`,
    `export_appearance`, `import_appearance`, `set_username`, `get_version`,
    `add_item`, `add_armor_or_weapon`, `edit_slot`, `get_isz`, `fix_isz`,
    `get_playtime`, `set_playtime`, `set_flag`, `edit_coordinates`,
    `teleport`, `change_weapon_level`, `apply_mask_and`, `apply_mask_or`,
    `weapon_stats`.
  - Return: JSON string untuk command yang di Rust mengembalikan `Value`
    (SaveData penuh / data statis / `{ save, weapon }` / WeaponStats);
    primitif/string untuk yang lain (`get_isz` -> array 2 byte,
    `get_playtime` -> u32, `get_version` -> string versi, `set_username` /
    `export_appearance` / `import_appearance` / `fix_isz` -> string pesan,
    `set_flag` / `apply_mask_*` / `edit_stat` / `set_playtime` /
    `edit_coordinates` / `teleport` -> void). Shim menerima JSON string
    maupun nilai JS langsung.

## Catatan khusus web (tanpa filesystem)

- `export_appearance()` dipanggil shim **tanpa path**. Agar hasil ekspor
  bisa diunduh di browser, kembalikan **bytes face (Uint8Array)** dari
  method ini; lapisan web akan mengunduhnya sebagai `<nama>.face`. Bila
  method hanya mengembalikan string pesan, lapisan web hanya menampilkan
  pesannya (paritas Tauri) tanpa unduhan.
- `import_appearance(bytes)` dipanggil shim dengan **bytes file face
  (Uint8Array)** yang dipilih lewat pemilih file, bukan path.
- `return_weapons` / `return_armors` / `return_items` /
  `return_gem_effects` / `return_rune_effects` mengembalikan data statis
  (JSON resource `src-tauri/resources/`) — di paket asli sebaiknya
  dibundel ke dalam modul WASM (mis. `include_str!`), seperti di Tauri.
