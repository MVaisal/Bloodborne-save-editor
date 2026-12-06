//! Verification helper for the web port (native only, not shipped in
//! the WASM package): loads a fixture save from bytes, writes the
//! `to_bytes()` roundtrip and an `edit_stat` (Echoes = 123456) variant
//! to the given output paths, and prints the reloaded Echoes value.
//!
//! Usage: roundtrip <fixture> <roundtrip-out> <edited-out>

use bb_wasm::BbSaveCore;
use std::env;
use std::fs;

fn main() {
    let args: Vec<String> = env::args().collect();
    let fixture = fs::read(&args[1]).expect("read fixture");

    // Roundtrip without edits.
    let core = BbSaveCore::new(&fixture).expect("parse fixture");
    fs::write(&args[2], core.to_bytes()).expect("write roundtrip");

    // One real edit: Echoes (rel_offset -19, length 4, times 1) = 123456.
    let mut edited = BbSaveCore::new(&fixture).expect("parse fixture");
    edited.edit_stat(-19, 4, 1, 123456);
    let edited_bytes = edited.to_bytes();
    fs::write(&args[3], &edited_bytes).expect("write edited");

    // Reload the edited bytes and read Echoes back.
    let reloaded = BbSaveCore::new(&edited_bytes).expect("reload edited");
    let json: serde_json::Value =
        serde_json::from_str(&reloaded.to_json().expect("to_json")).expect("parse json");
    let echoes = json["stats"]
        .as_array()
        .unwrap()
        .iter()
        .find(|s| s["name"] == "Echoes")
        .unwrap();
    println!("reloaded Echoes value: {}", echoes["value"]);
}
