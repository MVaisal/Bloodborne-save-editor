/* tslint:disable */
/* eslint-disable */

/**
 * Stateful WebAssembly save object. Replaces the Tauri
 * `Mutex<Option<SaveData>>` state: construct it from the bytes of a
 * decrypted character save, call the command methods, then download
 * `to_bytes()` as the edited save file.
 */
export class BbSave {
    free(): void;
    [Symbol.dispose](): void;
    add_armor_or_weapon(id: number, is_storage: boolean): string;
    add_item(id: number, quantity: number, is_storage: boolean): string;
    apply_mask_and(offset: number, mask: number): void;
    apply_mask_or(offset: number, mask: number): void;
    change_weapon_level(article_type: string, article_index: number, is_storage: boolean, level: number): string;
    edit_coordinates(x: number, y: number, z: number): void;
    /**
     * `info` is a JSON string with the same shape the Tauri command
     * receives: `{isStorage, equipped?: {articleType, articleIndex,
     * slotIndex}, upgradeType?, upgradeIndex?}`.
     */
    edit_effect(new_effect_id: number, index: number, info: string): string;
    edit_quantity(number: number, id: number, value: number, is_storage: boolean): string;
    edit_shape(new_shape: string, info: string): string;
    edit_slot(is_storage: boolean, article_type: string, article_index: number, slot_index: number, new_shape: string): string;
    edit_stat(rel_offset: number, length: number, times: number, value: number): void;
    equip_gem(upgrade_index: number, article_type: string, article_index: number, slot_index: number, is_storage: boolean): string;
    /**
     * Returns the 235 appearance bytes as a `Uint8Array` (the Tauri
     * command writes them to a path and returns a success string).
     */
    export_appearance(): Uint8Array;
    fix_isz(): string;
    get_isz(): Uint8Array;
    get_playtime(): number;
    static get_version(): string;
    import_appearance(bytes: Uint8Array | number[]): string;
    /**
     * Static alias of the constructor, named after the Tauri command.
     */
    static make_save(bytes: Uint8Array | number[]): BbSave;
    /**
     * `make_save(path)` equivalent. Throws an `Error` with the exact
     * message `"Failed to load file, make sure its a decrypted
     * character."` when the bytes cannot be parsed.
     */
    constructor(bytes: Uint8Array | number[]);
    static return_armors(): string;
    static return_gem_effects(): string;
    static return_items(): string;
    static return_rune_effects(): string;
    static return_weapons(): string;
    /**
     * Alias of `to_bytes()`, named after the Tauri command.
     */
    save(): Uint8Array;
    set_flag(offset: number, new_value: number): void;
    /**
     * `new_playtime` is the 4 little-endian bytes of the playtime in
     * milliseconds, as in the Tauri command's `[u8; 4]` argument.
     */
    set_playtime(new_playtime: Uint8Array | number[]): void;
    set_username(new_username: string): string;
    teleport(x: number, y: number, z: number, map_id: Uint8Array | number[]): void;
    /**
     * `save(path)` equivalent: current save bytes as a `Uint8Array`.
     */
    to_bytes(): Uint8Array;
    /**
     * JSON string with the same shape `make_save` returns.
     */
    to_json(): string;
    transform_item(index: number, id: number, new_id: number, article_type: string, is_storage: boolean): string;
    unequip_gem(article_type: string, article_index: number, slot_index: number, is_storage: boolean): string;
    weapon_stats(weapon_id: number, gem_effects: Uint32Array | number[]): string;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_bbsave_free: (a: number, b: number) => void;
    readonly bbsave_add_armor_or_weapon: (a: number, b: number, c: number) => [number, number, number, number];
    readonly bbsave_add_item: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly bbsave_apply_mask_and: (a: number, b: number, c: number) => void;
    readonly bbsave_apply_mask_or: (a: number, b: number, c: number) => void;
    readonly bbsave_change_weapon_level: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly bbsave_edit_coordinates: (a: number, b: number, c: number, d: number) => void;
    readonly bbsave_edit_effect: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly bbsave_edit_quantity: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly bbsave_edit_shape: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly bbsave_edit_slot: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number, number];
    readonly bbsave_edit_stat: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly bbsave_equip_gem: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly bbsave_export_appearance: (a: number) => [number, number];
    readonly bbsave_fix_isz: (a: number) => [number, number];
    readonly bbsave_get_isz: (a: number) => [number, number];
    readonly bbsave_get_playtime: (a: number) => number;
    readonly bbsave_get_version: () => [number, number];
    readonly bbsave_import_appearance: (a: number, b: number, c: number) => [number, number, number, number];
    readonly bbsave_make_save: (a: number, b: number) => [number, number, number];
    readonly bbsave_new: (a: number, b: number) => [number, number, number];
    readonly bbsave_return_armors: () => [number, number];
    readonly bbsave_return_gem_effects: () => [number, number];
    readonly bbsave_return_items: () => [number, number];
    readonly bbsave_return_rune_effects: () => [number, number];
    readonly bbsave_return_weapons: () => [number, number];
    readonly bbsave_save: (a: number) => [number, number];
    readonly bbsave_set_flag: (a: number, b: number, c: number) => void;
    readonly bbsave_set_playtime: (a: number, b: number, c: number) => [number, number];
    readonly bbsave_set_username: (a: number, b: number, c: number) => [number, number, number, number];
    readonly bbsave_teleport: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly bbsave_to_bytes: (a: number) => [number, number];
    readonly bbsave_to_json: (a: number) => [number, number, number, number];
    readonly bbsave_transform_item: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly bbsave_unequip_gem: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly bbsave_weapon_stats: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
