# bb-wasm — Bloodborne Save Editor WebAssembly core

Web port of the Tauri backend (`src-tauri/src/lib.rs`, upstream
[Noxde/Bloodborne-save-editor](https://github.com/Noxde/Bloodborne-save-editor),
GPL-3.0, v0.11.1). The Tauri state `Mutex<Option<SaveData>>` becomes
the stateful `BbSave` object; the save-editing logic is the exact same
`data_handling` code the desktop app uses (included via `#[path]`, not
copied), with all JSON resources embedded via `include_str!`, so the
core needs no filesystem access.

Build it with `scripts/build-wasm.sh` (rustup target
`wasm32-unknown-unknown` + `wasm-pack --target web`); the generated
package lands in `src/wasm-pkg/` and is committed so integration does
not need a Rust toolchain.

```js
import init, { BbSave } from "./wasm-pkg/bb_wasm.js";

await init();
const save = new BbSave(new Uint8Array(await file.arrayBuffer())); // throws Error("Failed to load file, make sure its a decrypted character.") on bad input
const data = JSON.parse(save.to_json());
save.edit_quantity(1, 1200, 99, false);
const editedBytes = save.to_bytes(); // Uint8Array, download as the new save
```

## Tauri command → WASM mapping (32 commands)

| # | Tauri command (`src-tauri/src/lib.rs`) | WASM (`BbSave`) | Notes |
|---|---|---|---|
| 1 | `make_save(path)` → `Value` | `new BbSave(bytes: Uint8Array)` + `to_json(): string` (also static `BbSave.make_save(bytes)`) | Constructor throws `Error("Failed to load file, make sure its a decrypted character.")` on parse failure, same message as Tauri. `to_json()` returns the same JSON shape as the Tauri return value. |
| 2 | `edit_quantity(number, id, value, is_storage)` → `Value` | `edit_quantity(number, id, value, is_storage): string` | Returns save JSON string. |
| 3 | `save(path)` → `"Changes saved."` | `to_bytes(): Uint8Array` (alias `save()`) | Returns the exact bytes `FileData::save` would write. |
| 4 | `return_weapons()` → `Value` | `BbSave.return_weapons(): string` (static) | Embedded `resources/weapons.json`. |
| 5 | `return_armors()` → `Value` | `BbSave.return_armors(): string` (static) | Embedded `resources/armors.json`. |
| 6 | `return_items()` → `Value` | `BbSave.return_items(): string` (static) | Embedded `resources/items.json`. |
| 7 | `return_gem_effects()` → `Value` | `BbSave.return_gem_effects(): string` (static) | `gemEffects` of embedded `resources/upgrades.json`. |
| 8 | `return_rune_effects()` → `Value` | `BbSave.return_rune_effects(): string` (static) | `runeEffects` of embedded `resources/upgrades.json`. |
| 9 | `transform_item(index, id, new_id, article_type, is_storage)` → `Value` | `transform_item(index, id, new_id, article_type: string, is_storage): string` | `article_type` accepts serde names (`"RightHand"`) and frontend camelCase (`"rightHand"`). |
| 10 | `edit_stat(rel_offset, length, times, value)` | `edit_stat(rel_offset, length, times, value)` | Same `stats::write_stat` (incl. Health/Stamina pool handling). |
| 11 | `edit_effect(new_effect_id, index, info)` → `Value` | `edit_effect(new_effect_id, index, info: string): string` | `info` is a JSON string with the same shape as the Tauri `Value` argument. |
| 12 | `edit_shape(new_shape, info)` → `Value` | `edit_shape(new_shape, info: string): string` | Same `info` JSON string. |
| 13 | `equip_gem(upgrade_index, article_type, article_index, slot_index, is_storage)` → `Value` | `equip_gem(upgrade_index, article_type: string, article_index, slot_index, is_storage): string` | |
| 14 | `unequip_gem(article_type, article_index, slot_index, is_storage)` → `Value` | `unequip_gem(article_type: string, article_index, slot_index, is_storage): string` | |
| 15 | `export_appearance(path)` → `"Successfully exported"` | `export_appearance(): Uint8Array` | Returns the 235 appearance bytes the Tauri command writes to `path`. |
| 16 | `import_appearance(path)` → `"Successfully imported"` | `import_appearance(bytes: Uint8Array): string` | Same 235-byte check; error `"The imported file is not a face"`. |
| 17 | `set_username(new_username)` → `"Successfully changed name"` | `set_username(new_username): string` | Error `"Failed to change name"`. |
| 18 | `get_version()` → `"0.11.1"` | `BbSave.get_version(): string` (static) | Returns `"0.11.1-web"`. |
| 19 | `add_item(id, quantity, is_storage)` → `Value` | `add_item(id, quantity, is_storage): string` | |
| 20 | `add_armor_or_weapon(id, is_storage)` → `Value` | `add_armor_or_weapon(id, is_storage): string` | Error `"Failed to add the item"`. |
| 21 | `edit_slot(is_storage, article_type, article_index, slot_index, new_shape)` → `Value` | `edit_slot(is_storage, article_type: string, article_index, slot_index, new_shape: string): string` | `new_shape` is a `SlotShape` serde name (`"Radial"`, ...). |
| 22 | `get_isz()` → `[u8; 2]` | `get_isz(): Uint8Array` | 2 bytes. |
| 23 | `fix_isz()` → `String` | `fix_isz(): string` | Same messages as Tauri. |
| 24 | `get_playtime()` → `u32` | `get_playtime(): number` | Milliseconds, little-endian at 0x08. |
| 25 | `set_playtime(new_playtime: [u8; 4])` | `set_playtime(new_playtime: Uint8Array)` | Must be exactly 4 bytes; throws otherwise. |
| 26 | `set_flag(offset, new_value)` | `set_flag(offset, new_value)` | |
| 27 | `edit_coordinates(x, y, z)` | `edit_coordinates(x, y, z)` | |
| 28 | `teleport(x, y, z, map_id: Vec<u8>)` | `teleport(x, y, z, map_id: Uint8Array)` | `map_id` must be at least 2 bytes; throws otherwise. |
| 29 | `change_weapon_level(article_type, article_index, is_storage, level)` → `{"save":…, "weapon":…}` | `change_weapon_level(article_type: string, article_index, is_storage, level): string` | Returns the same `{"save":…, "weapon":…}` JSON as a string. |
| 30 | `apply_mask_and(offset, mask)` | `apply_mask_and(offset, mask)` | |
| 31 | `apply_mask_or(offset, mask)` | `apply_mask_or(offset, mask)` | |
| 32 | `weapon_stats(weapon_id, gem_effects)` → `WeaponStats` | `weapon_stats(weapon_id, gem_effects: Uint32Array): string` | Returns the `WeaponStats` JSON string. |

Deviations from the Tauri layer (behaviour-preserving where it
matters): path arguments become bytes (`make_save`, `save`,
`export_appearance`, `import_appearance`); `Value` returns become JSON
strings; upstream `unwrap()` panics on invalid user input (unknown
category, missing article/upgrade, short `map_id`/`new_playtime`)
become thrown JS `Error`s with the same message text instead of
trapping the WASM module.

License: GPL-3.0, same as upstream. Original authors: Noxde and
Valentino Amato.
