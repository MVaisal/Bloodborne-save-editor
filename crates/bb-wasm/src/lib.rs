//! Bloodborne Save Editor — WebAssembly core.
//!
//! Web port of the Tauri backend in `src-tauri/src/lib.rs` (upstream
//! Noxde, GPL-3.0, v0.11.1). The Tauri state `Mutex<Option<SaveData>>`
//! becomes the stateful [`BbSave`] object: `make_save(path)` becomes
//! the constructor from bytes, `save(path)` becomes `to_bytes()`, and
//! every other Tauri command becomes a method with the same name and
//! behaviour. See `crates/bb-wasm/README.md` for the full 32-command
//! mapping table.
//!
//! The save-editing logic itself is *not* duplicated: this crate
//! includes the exact same `data_handling` modules the Tauri app uses
//! (via `#[path]`), so byte-level behaviour — offsets, ISZ handling,
//! stat pooling, gem/rune edits — is identical by construction. All
//! JSON resources are already embedded in that code with
//! `include_str!`, so the core needs no filesystem access.

#[path = "../../../src-tauri/src/data_handling/mod.rs"]
pub mod data_handling;

use data_handling::{
    appearance,
    article::Article,
    enums::{ArticleType, Location, SlotShape, UpgradeType},
    save::SaveData,
    stats,
    upgrades::Upgrade,
    weapon_stats,
};
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

/// Exact error string `make_save` returns when a file cannot be loaded.
pub const LOAD_ERROR: &str = "Failed to load file, make sure its a decrypted character.";

/// Web version string returned by `get_version` (Tauri returns the
/// crate version `0.11.1`).
pub const WEB_VERSION: &str = concat!(env!("CARGO_PKG_VERSION"), "-web");

fn save_json(save: &SaveData) -> Result<String, String> {
    serde_json::to_string(save).map_err(|e| e.to_string())
}

/// Parses an `ArticleType` from a JSON-compatible string. Accepts both
/// the serde variant names the Tauri commands receive (`"RightHand"`,
/// `"Consumable"`, ...) and the camelCase names the frontend uses
/// (`"rightHand"`, `"consumable"`, ...). Unlike the upstream
/// `From<&str>` impl this never panics.
fn parse_article_type(s: &str) -> Result<ArticleType, String> {
    if let Ok(v) = serde_json::from_value::<ArticleType>(Value::String(s.to_string())) {
        return Ok(v);
    }
    match s {
        "consumable" => Ok(ArticleType::Consumable),
        "material" => Ok(ArticleType::Material),
        "key" => Ok(ArticleType::Key),
        "chalice" => Ok(ArticleType::Chalice),
        "rightHand" => Ok(ArticleType::RightHand),
        "leftHand" => Ok(ArticleType::LeftHand),
        "armor" => Ok(ArticleType::Armor),
        _ => Err("ERROR: Invalid category.".to_string()),
    }
}

fn parse_slot_shape(s: &str) -> Result<SlotShape, String> {
    serde_json::from_value::<SlotShape>(Value::String(s.to_string()))
        .map_err(|_| "ERROR: Invalid shape.".to_string())
}

/// Native (non-wasm) core behind [`BbSave`]. Every method mirrors one
/// Tauri command in `src-tauri/src/lib.rs`, with `Result<_, String>`
/// errors carrying the same messages. The wasm-bindgen layer below is
/// a thin wrapper that turns those strings into JS `Error`s, which
/// also makes the whole command surface testable with `cargo test`.
pub struct BbSaveCore {
    save: SaveData,
}

impl BbSaveCore {
    /// `make_save(path)` equivalent: parse a decrypted character save
    /// from raw bytes. Any parse failure yields [`LOAD_ERROR`], exactly
    /// like the Tauri command.
    pub fn new(bytes: &[u8]) -> Result<BbSaveCore, String> {
        match SaveData::build_from_bytes(bytes) {
            Ok(save) => Ok(BbSaveCore { save }),
            Err(_) => Err(LOAD_ERROR.to_string()),
        }
    }

    /// JSON shape identical to the value `make_save` returns
    /// (`serde_json::to_value(&SaveData)`), as a string.
    pub fn to_json(&self) -> Result<String, String> {
        save_json(&self.save)
    }

    /// `save(path)` equivalent: the current save bytes, exactly as
    /// `FileData::save` would write them.
    pub fn to_bytes(&self) -> Vec<u8> {
        self.save.to_bytes()
    }

    pub fn edit_quantity(
        &mut self,
        number: u8,
        id: u32,
        value: u32,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let result = if !is_storage {
            save.inventory
                .edit_item(&mut save.file, number, id, value, is_storage)
        } else {
            save.storage
                .edit_item(&mut save.file, number, id, value, is_storage)
        };
        match result {
            Ok(_) => save_json(save),
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn return_weapons() -> String {
        let weapons_str = include_str!("../../../src-tauri/resources/weapons.json");
        let weapons: Value = serde_json::from_str(weapons_str).unwrap();
        weapons.to_string()
    }

    pub fn return_armors() -> String {
        let armors_str = include_str!("../../../src-tauri/resources/armors.json");
        let armors: Value = serde_json::from_str(armors_str).unwrap();
        armors.to_string()
    }

    pub fn return_items() -> String {
        let items_str = include_str!("../../../src-tauri/resources/items.json");
        let items: Value = serde_json::from_str(items_str).unwrap();
        items.to_string()
    }

    pub fn return_gem_effects() -> String {
        let upgrades_str = include_str!("../../../src-tauri/resources/upgrades.json");
        let upgrade_json: Value = serde_json::from_str(upgrades_str).unwrap();
        upgrade_json["gemEffects"].to_string()
    }

    pub fn return_rune_effects() -> String {
        let upgrades_str = include_str!("../../../src-tauri/resources/upgrades.json");
        let upgrade_json: Value = serde_json::from_str(upgrades_str).unwrap();
        upgrade_json["runeEffects"].to_string()
    }

    pub fn transform_item(
        &mut self,
        index: usize,
        id: u32,
        new_id: u32,
        article_type: ArticleType,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let category = {
            if !is_storage {
                save.inventory
                    .articles
                    .get_mut(&article_type)
                    .ok_or_else(|| "ERROR: The Article was not found in the inventory.".to_string())?
            } else {
                save.storage
                    .articles
                    .get_mut(&article_type)
                    .ok_or_else(|| "ERROR: The Article was not found in the inventory.".to_string())?
            }
        };
        let item = category
            .iter_mut()
            .find(|x| x.id == id && x.index == index)
            .ok_or_else(|| "ERROR: The Article was not found in the inventory.".to_string())?;

        let old_type = item.article_type;

        match item.transform(&mut save.file, new_id, is_storage) {
            Ok(_) => {
                // Check if the article type has changed (same logic as Tauri)
                if item.article_type != old_type {
                    let moved_item = item.clone();

                    // Remove the item from the old category
                    if let Some(old_category) = save.inventory.articles.get_mut(&old_type) {
                        old_category.retain(|x| x.index != index);
                    }

                    // Find or create the new category using item.article_type
                    let new_category = save
                        .inventory
                        .articles
                        .entry(moved_item.article_type)
                        .or_insert_with(Vec::new);

                    // Add the item to the new category
                    new_category.push(moved_item);
                }

                save_json(save)
            }
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn edit_stat(&mut self, rel_offset: isize, length: usize, times: usize, value: u32) {
        stats::write_stat(&mut self.save.file, rel_offset, length, times, value);
    }

    pub fn weapon_stats(
        &self,
        weapon_id: u32,
        gem_effects: Vec<u32>,
    ) -> Result<String, String> {
        let attributes =
            weapon_stats::Attributes::from_file(&self.save.file).map_err(|e| e.to_string())?;
        let result = weapon_stats::compute(weapon_id, &gem_effects, attributes)
            .map_err(|e| e.to_string())?;
        serde_json::to_string(&result).map_err(|e| e.to_string())
    }

    fn upgrade_from_info(
        save: &mut SaveData,
        info: &Value,
    ) -> Result<*mut Upgrade, String> {
        let location: Location = {
            let is_storage: bool = serde_json::from_value(info["isStorage"].clone())
                .map_err(|e| e.to_string())?;
            if is_storage {
                Location::Storage
            } else {
                Location::Inventory
            }
        };

        let upgrade = if let Some(equipped) = info.get("equipped") {
            let article_type: ArticleType =
                serde_json::from_value(equipped["articleType"].clone())
                    .map_err(|e| e.to_string())?;
            let article_index: usize =
                serde_json::from_value(equipped["articleIndex"].clone())
                    .map_err(|e| e.to_string())?;
            let slot_index: usize = serde_json::from_value(equipped["slotIndex"].clone())
                .map_err(|e| e.to_string())?;

            save.get_equipped_upgrade_mut(location, article_type, article_index, slot_index)
                .map(|u| u as *mut _)
        } else {
            let upgrade_type: UpgradeType =
                serde_json::from_value(info["upgradeType"].clone())
                    .map_err(|e| e.to_string())?;
            let upgrade_index: usize =
                serde_json::from_value(info["upgradeIndex"].clone())
                    .map_err(|e| e.to_string())?;

            save.get_upgrade_mut(location, upgrade_type, upgrade_index)
                .map(|u| u as *mut _)
        };
        upgrade.ok_or_else(|| "ERROR: The upgrade was not found.".to_string())
    }

    pub fn edit_effect(
        &mut self,
        new_effect_id: u32,
        index: usize,
        info: &Value,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let upgrade = Self::upgrade_from_info(save, info)?;
        unsafe {
            match (*upgrade).change_effect(&mut save.file, new_effect_id, index) {
                Ok(_) => save_json(save),
                Err(_) => Err("Failed to edit the upgrade's effect".to_string()),
            }
        }
    }

    pub fn edit_shape(&mut self, new_shape: String, info: &Value) -> Result<String, String> {
        let save = &mut self.save;
        let upgrade = Self::upgrade_from_info(save, info)?;
        unsafe {
            match (*upgrade).change_shape(&mut save.file, new_shape) {
                Ok(_) => save_json(save),
                Err(_) => Err("Failed to edit the upgrade's shape".to_string()),
            }
        }
    }

    pub fn edit_slot(
        &mut self,
        is_storage: bool,
        article_type: ArticleType,
        article_index: usize,
        slot_index: usize,
        new_shape: SlotShape,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let location = if is_storage {
            Location::Storage
        } else {
            Location::Inventory
        };
        let article: Option<*mut Article> = save
            .get_article_mut(location, article_type, article_index)
            .map(|u| u as *mut _);
        let article =
            article.ok_or_else(|| "ERROR: The Article was not found in the inventory.".to_string())?;

        unsafe {
            match (*article).change_slot_shape(&mut save.file, slot_index, new_shape) {
                Ok(_) => save_json(save),
                Err(e) => Err(e.to_string()),
            }
        }
    }

    pub fn equip_gem(
        &mut self,
        upgrade_index: usize,
        article_type: ArticleType,
        article_index: usize,
        slot_index: usize,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let result = if is_storage {
            save.storage.equip_gem(
                &mut save.file,
                upgrade_index,
                article_type,
                article_index,
                slot_index,
                is_storage,
            )
        } else {
            save.inventory.equip_gem(
                &mut save.file,
                upgrade_index,
                article_type,
                article_index,
                slot_index,
                is_storage,
            )
        };
        match result {
            Ok(_) => save_json(save),
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn unequip_gem(
        &mut self,
        article_type: ArticleType,
        article_index: usize,
        slot_index: usize,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let result = if is_storage {
            save.storage.unequip_gem(
                &mut save.file,
                article_type,
                article_index,
                slot_index,
                is_storage,
            )
        } else {
            save.inventory.unequip_gem(
                &mut save.file,
                article_type,
                article_index,
                slot_index,
                is_storage,
            )
        };
        match result {
            Ok(_) => save_json(save),
            Err(e) => Err(e.to_string()),
        }
    }

    /// `export_appearance(path)` equivalent: returns the 235 appearance
    /// bytes the Tauri command writes to `path`.
    pub fn export_appearance(&self) -> Vec<u8> {
        appearance::export_bytes(&self.save.file)
    }

    /// `import_appearance(path)` equivalent: imports appearance bytes
    /// (235 bytes) instead of reading them from `path`.
    pub fn import_appearance(&mut self, bytes: &[u8]) -> Result<String, String> {
        match appearance::import_bytes(&mut self.save.file, bytes) {
            Ok(_) => Ok("Successfully imported".to_string()),
            Err(_) => Err("The imported file is not a face".to_string()),
        }
    }

    pub fn set_username(&mut self, new_username: String) -> Result<String, String> {
        let save = &mut self.save;
        match save.username.set(&mut save.file, new_username) {
            Ok(_) => Ok("Successfully changed name".to_string()),
            Err(_) => Err("Failed to change name".to_string()),
        }
    }

    pub fn get_version() -> String {
        WEB_VERSION.to_string()
    }

    pub fn add_item(
        &mut self,
        id: u32,
        quantity: u32,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let result = if !is_storage {
            save.inventory
                .add_item(&mut save.file, id, quantity, is_storage)
                .map(|_| ())
        } else {
            save.storage
                .add_item(&mut save.file, id, quantity, is_storage)
                .map(|_| ())
        };
        match result {
            Ok(_) => save_json(save),
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn add_armor_or_weapon(
        &mut self,
        id: u32,
        is_storage: bool,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let result = if !is_storage {
            save.inventory
                .add_armor_or_weapon(&mut save.file, id, is_storage)
                .map(|_| ())
        } else {
            save.storage
                .add_armor_or_weapon(&mut save.file, id, is_storage)
                .map(|_| ())
        };
        match result {
            Ok(_) => save_json(save),
            Err(_) => Err("Failed to add the item".to_string()),
        }
    }

    pub fn get_isz(&self) -> [u8; 2] {
        self.save.file.get_isz()
    }

    pub fn fix_isz(&mut self) -> String {
        self.save.file.fix_isz()
    }

    pub fn get_playtime(&self) -> u32 {
        self.save.file.get_playtime()
    }

    pub fn set_playtime(&mut self, new_playtime: [u8; 4]) {
        self.save.file.set_playtime(new_playtime);
    }

    pub fn set_flag(&mut self, offset: usize, new_value: u8) {
        self.save.file.set_flag(offset, new_value);
    }

    pub fn edit_coordinates(&mut self, x: f32, y: f32, z: f32) {
        let save = &mut self.save;
        save.position.coordinates.edit(&mut save.file, x, y, z);
    }

    pub fn teleport(&mut self, x: f32, y: f32, z: f32, map_id: Vec<u8>) {
        let save = &mut self.save;
        let le_map = [00, 00, map_id[1], map_id[0]];

        for (i, j) in (0x04..0x08).enumerate() {
            save.file.bytes[j] = le_map[i];
        }

        save.position.coordinates.edit(&mut save.file, x, y, z);
    }

    pub fn change_weapon_level(
        &mut self,
        article_type: ArticleType,
        article_index: usize,
        is_storage: bool,
        level: u8,
    ) -> Result<String, String> {
        let save = &mut self.save;
        let inventory = if is_storage {
            &mut save.storage
        } else {
            &mut save.inventory
        };
        let result = inventory.change_weapon_level(
            &mut save.file,
            article_type,
            article_index,
            is_storage,
            level,
        );
        match result {
            Ok(weapon) => {
                let value = json!({
                    "save": serde_json::to_value(&save).map_err(|e| e.to_string())?,
                    "weapon": weapon
                });
                Ok(value.to_string())
            }
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn apply_mask_and(&mut self, offset: usize, mask: u8) {
        self.save.file.apply_mask_and(offset, mask);
    }

    pub fn apply_mask_or(&mut self, offset: usize, mask: u8) {
        self.save.file.apply_mask_or(offset, mask);
    }
}

/// Stateful WebAssembly save object. Replaces the Tauri
/// `Mutex<Option<SaveData>>` state: construct it from the bytes of a
/// decrypted character save, call the command methods, then download
/// `to_bytes()` as the edited save file.
#[wasm_bindgen]
pub struct BbSave {
    core: BbSaveCore,
}

fn js_err(e: String) -> JsValue {
    JsValue::from_str(&e)
}

#[wasm_bindgen]
impl BbSave {
    /// `make_save(path)` equivalent. Throws an `Error` with the exact
    /// message `"Failed to load file, make sure its a decrypted
    /// character."` when the bytes cannot be parsed.
    #[wasm_bindgen(constructor)]
    pub fn new(bytes: Vec<u8>) -> Result<BbSave, JsValue> {
        BbSaveCore::new(&bytes)
            .map(|core| BbSave { core })
            .map_err(js_err)
    }

    /// Static alias of the constructor, named after the Tauri command.
    pub fn make_save(bytes: Vec<u8>) -> Result<BbSave, JsValue> {
        Self::new(bytes)
    }

    /// JSON string with the same shape `make_save` returns.
    pub fn to_json(&self) -> Result<String, JsValue> {
        self.core.to_json().map_err(js_err)
    }

    /// `save(path)` equivalent: current save bytes as a `Uint8Array`.
    pub fn to_bytes(&self) -> Vec<u8> {
        self.core.to_bytes()
    }

    /// Alias of `to_bytes()`, named after the Tauri command.
    pub fn save(&self) -> Vec<u8> {
        self.core.to_bytes()
    }

    pub fn edit_quantity(
        &mut self,
        number: u8,
        id: u32,
        value: u32,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        self.core
            .edit_quantity(number, id, value, is_storage)
            .map_err(js_err)
    }

    pub fn return_weapons() -> String {
        BbSaveCore::return_weapons()
    }

    pub fn return_armors() -> String {
        BbSaveCore::return_armors()
    }

    pub fn return_items() -> String {
        BbSaveCore::return_items()
    }

    pub fn return_gem_effects() -> String {
        BbSaveCore::return_gem_effects()
    }

    pub fn return_rune_effects() -> String {
        BbSaveCore::return_rune_effects()
    }

    pub fn transform_item(
        &mut self,
        index: u32,
        id: u32,
        new_id: u32,
        article_type: String,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        let article_type = parse_article_type(&article_type).map_err(js_err)?;
        self.core
            .transform_item(index as usize, id, new_id, article_type, is_storage)
            .map_err(js_err)
    }

    pub fn edit_stat(&mut self, rel_offset: i32, length: u32, times: u32, value: u32) {
        self.core
            .edit_stat(rel_offset as isize, length as usize, times as usize, value);
    }

    pub fn weapon_stats(
        &self,
        weapon_id: u32,
        gem_effects: Vec<u32>,
    ) -> Result<String, JsValue> {
        self.core.weapon_stats(weapon_id, gem_effects).map_err(js_err)
    }

    /// `info` is a JSON string with the same shape the Tauri command
    /// receives: `{isStorage, equipped?: {articleType, articleIndex,
    /// slotIndex}, upgradeType?, upgradeIndex?}`.
    pub fn edit_effect(
        &mut self,
        new_effect_id: u32,
        index: u32,
        info: String,
    ) -> Result<String, JsValue> {
        let info: Value = serde_json::from_str(&info).map_err(|e| js_err(e.to_string()))?;
        self.core
            .edit_effect(new_effect_id, index as usize, &info)
            .map_err(js_err)
    }

    pub fn edit_shape(&mut self, new_shape: String, info: String) -> Result<String, JsValue> {
        let info: Value = serde_json::from_str(&info).map_err(|e| js_err(e.to_string()))?;
        self.core.edit_shape(new_shape, &info).map_err(js_err)
    }

    pub fn edit_slot(
        &mut self,
        is_storage: bool,
        article_type: String,
        article_index: u32,
        slot_index: u32,
        new_shape: String,
    ) -> Result<String, JsValue> {
        let article_type = parse_article_type(&article_type).map_err(js_err)?;
        let new_shape = parse_slot_shape(&new_shape).map_err(js_err)?;
        self.core
            .edit_slot(
                is_storage,
                article_type,
                article_index as usize,
                slot_index as usize,
                new_shape,
            )
            .map_err(js_err)
    }

    pub fn equip_gem(
        &mut self,
        upgrade_index: u32,
        article_type: String,
        article_index: u32,
        slot_index: u32,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        let article_type = parse_article_type(&article_type).map_err(js_err)?;
        self.core
            .equip_gem(
                upgrade_index as usize,
                article_type,
                article_index as usize,
                slot_index as usize,
                is_storage,
            )
            .map_err(js_err)
    }

    pub fn unequip_gem(
        &mut self,
        article_type: String,
        article_index: u32,
        slot_index: u32,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        let article_type = parse_article_type(&article_type).map_err(js_err)?;
        self.core
            .unequip_gem(
                article_type,
                article_index as usize,
                slot_index as usize,
                is_storage,
            )
            .map_err(js_err)
    }

    /// Returns the 235 appearance bytes as a `Uint8Array` (the Tauri
    /// command writes them to a path and returns a success string).
    pub fn export_appearance(&self) -> Vec<u8> {
        self.core.export_appearance()
    }

    pub fn import_appearance(&mut self, bytes: Vec<u8>) -> Result<String, JsValue> {
        self.core.import_appearance(&bytes).map_err(js_err)
    }

    pub fn set_username(&mut self, new_username: String) -> Result<String, JsValue> {
        self.core.set_username(new_username).map_err(js_err)
    }

    pub fn get_version() -> String {
        BbSaveCore::get_version()
    }

    pub fn add_item(
        &mut self,
        id: u32,
        quantity: u32,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        self.core.add_item(id, quantity, is_storage).map_err(js_err)
    }

    pub fn add_armor_or_weapon(
        &mut self,
        id: u32,
        is_storage: bool,
    ) -> Result<String, JsValue> {
        self.core
            .add_armor_or_weapon(id, is_storage)
            .map_err(js_err)
    }

    pub fn get_isz(&self) -> Vec<u8> {
        self.core.get_isz().to_vec()
    }

    pub fn fix_isz(&mut self) -> String {
        self.core.fix_isz()
    }

    pub fn get_playtime(&self) -> u32 {
        self.core.get_playtime()
    }

    /// `new_playtime` is the 4 little-endian bytes of the playtime in
    /// milliseconds, as in the Tauri command's `[u8; 4]` argument.
    pub fn set_playtime(&mut self, new_playtime: Vec<u8>) -> Result<(), JsValue> {
        let bytes: [u8; 4] = new_playtime
            .try_into()
            .map_err(|_| js_err("ERROR: new_playtime must be 4 bytes.".to_string()))?;
        self.core.set_playtime(bytes);
        Ok(())
    }

    pub fn set_flag(&mut self, offset: u32, new_value: u8) {
        self.core.set_flag(offset as usize, new_value);
    }

    pub fn edit_coordinates(&mut self, x: f32, y: f32, z: f32) {
        self.core.edit_coordinates(x, y, z);
    }

    pub fn teleport(&mut self, x: f32, y: f32, z: f32, map_id: Vec<u8>) -> Result<(), JsValue> {
        if map_id.len() < 2 {
            return Err(js_err("ERROR: map_id must be at least 2 bytes.".to_string()));
        }
        self.core.teleport(x, y, z, map_id);
        Ok(())
    }

    pub fn change_weapon_level(
        &mut self,
        article_type: String,
        article_index: u32,
        is_storage: bool,
        level: u8,
    ) -> Result<String, JsValue> {
        let article_type = parse_article_type(&article_type).map_err(js_err)?;
        self.core
            .change_weapon_level(article_type, article_index as usize, is_storage, level)
            .map_err(js_err)
    }

    pub fn apply_mask_and(&mut self, offset: u32, mask: u8) {
        self.core.apply_mask_and(offset as usize, mask);
    }

    pub fn apply_mask_or(&mut self, offset: u32, mask: u8) {
        self.core.apply_mask_or(offset as usize, mask);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TESTSAVE0: &[u8] = include_bytes!("../../../src-tauri/saves/testsave0");
    const TESTSAVE5: &[u8] = include_bytes!("../../../src-tauri/saves/testsave5");

    #[test]
    fn test_constructor_error_message() {
        // Empty, tiny, and garbage input all yield the exact make_save
        // message instead of panicking.
        assert_eq!(BbSaveCore::new(&[]).err().unwrap(), LOAD_ERROR);
        assert_eq!(BbSaveCore::new(&[1u8, 2, 3]).err().unwrap(), LOAD_ERROR);
        assert_eq!(BbSaveCore::new(&[0u8; 64]).err().unwrap(), LOAD_ERROR);
        assert_eq!(
            BbSaveCore::new(&vec![0xABu8; 100_000]).err().unwrap(),
            LOAD_ERROR
        );
    }

    #[test]
    fn test_roundtrip_byte_identical() {
        // Load -> to_bytes with no edits must be byte-identical.
        let core = BbSaveCore::new(TESTSAVE0).unwrap();
        assert_eq!(core.to_bytes(), TESTSAVE0);
        let core5 = BbSaveCore::new(TESTSAVE5).unwrap();
        assert_eq!(core5.to_bytes(), TESTSAVE5);
    }

    #[test]
    fn test_to_json_shape() {
        let core = BbSaveCore::new(TESTSAVE0).unwrap();
        let value: Value = serde_json::from_str(&core.to_json().unwrap()).unwrap();
        for key in [
            "stats",
            "inventory",
            "storage",
            "username",
            "death_count",
            "bosses",
            "playtime",
            "position",
        ] {
            assert!(value.get(key).is_some(), "missing key {key}");
        }
        // `file` is skip_serializing upstream, so it must not appear.
        assert!(value.get("file").is_none());
    }

    #[test]
    fn test_edit_stat_echoes_reload() {
        // Echoes: rel_offset -19, length 4, times 1 (resources/offsets.json).
        let mut core = BbSaveCore::new(TESTSAVE0).unwrap();
        let username_offset = core.save.file.offsets.username;
        core.edit_stat(-19, 4, 1, 123456);
        let edited = core.to_bytes();
        assert_ne!(edited, TESTSAVE0);

        // Only the 4 Echoes bytes may change.
        let start = (username_offset as isize - 19) as usize;
        let diffs: Vec<usize> = edited
            .iter()
            .zip(TESTSAVE0.iter())
            .enumerate()
            .filter(|(_, (a, b))| a != b)
            .map(|(i, _)| i)
            .collect();
        assert!(!diffs.is_empty());
        assert!(
            diffs.iter().all(|i| (start..start + 4).contains(i)),
            "diffs outside Echoes window: {diffs:?} (window {start}..{})",
            start + 4
        );

        // Reloading the edited bytes parses and shows the new value.
        let reloaded = BbSaveCore::new(&edited).unwrap();
        let value: Value = serde_json::from_str(&reloaded.to_json().unwrap()).unwrap();
        let echoes = value["stats"]
            .as_array()
            .unwrap()
            .iter()
            .find(|s| s["name"] == "Echoes")
            .unwrap();
        assert_eq!(echoes["value"], 123456);
    }

    #[test]
    fn test_edit_quantity_reload() {
        let mut core = BbSaveCore::new(TESTSAVE0).unwrap();
        // Find a non-key item article in the inventory to edit.
        let (number, id) = core
            .save
            .inventory
            .articles
            .iter()
            .filter(|(t, _)| **t != ArticleType::Key)
            .flat_map(|(_, v)| v.iter())
            .find(|a| a.type_family == data_handling::enums::TypeFamily::Item)
            .map(|a| (a.number, a.id))
            .expect("testsave0 should contain an editable item");
        core.edit_quantity(number, id, 99, false).unwrap();
        let edited = core.to_bytes();
        assert_ne!(edited, TESTSAVE0);

        let reloaded = BbSaveCore::new(&edited).unwrap();
        let amount = reloaded
            .save
            .inventory
            .articles
            .values()
            .flat_map(|v| v.iter())
            .find(|a| a.id == id && a.number == number)
            .map(|a| a.amount);
        assert_eq!(amount, Some(99));
    }

    #[test]
    fn test_appearance_bytes_roundtrip() {
        let core0 = BbSaveCore::new(TESTSAVE0).unwrap();
        let face = core0.export_appearance();
        assert_eq!(face.len(), 0xEB);

        let mut core5 = BbSaveCore::new(TESTSAVE5).unwrap();
        assert_eq!(
            core5.import_appearance(&face).unwrap(),
            "Successfully imported"
        );
        assert_eq!(core5.export_appearance(), face);

        // Wrong size keeps the Tauri error message.
        assert_eq!(
            core5.import_appearance(&[0u8; 10]).err().unwrap(),
            "The imported file is not a face"
        );
    }

    #[test]
    fn test_static_resources_and_version() {
        assert_eq!(BbSaveCore::get_version(), "0.11.1-web");
        for json_str in [
            BbSaveCore::return_weapons(),
            BbSaveCore::return_armors(),
            BbSaveCore::return_items(),
            BbSaveCore::return_gem_effects(),
            BbSaveCore::return_rune_effects(),
        ] {
            let _: Value = serde_json::from_str(&json_str).unwrap();
        }
    }

    #[test]
    fn test_parse_article_type_both_spellings() {
        assert_eq!(
            parse_article_type("RightHand").unwrap(),
            ArticleType::RightHand
        );
        assert_eq!(
            parse_article_type("rightHand").unwrap(),
            ArticleType::RightHand
        );
        assert!(parse_article_type("nope").is_err());
    }
}
