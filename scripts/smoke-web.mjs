// Smoke test for the web shim layer (src/web/tauri-core.js) using the
// real BbSave WebAssembly package — no stubs. Run with:
//   node scripts/smoke-web.mjs
// Exits non-zero on the first failed assertion.

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { invoke, __initWasmSync, __lastDownload, downloadBackup } from "../src/web/tauri-core.js";

const sha = (b) => createHash("sha256").update(b).digest("hex");
let failures = 0;
function check(label, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
}

__initWasmSync(
  readFileSync(new URL("../src/wasm-pkg/bb_wasm_bg.wasm", import.meta.url)),
);

const fixture = readFileSync(new URL("../src-tauri/saves/testsave0", import.meta.url));
const fixtureSha = sha(fixture);
console.log("fixture sha256:", fixtureSha);

// get_version + static resource command through the shim.
check("get_version", (await invoke("get_version")) === "0.11.1-web");
const weapons = await invoke("return_weapons");
check("return_weapons returns object", weapons && typeof weapons === "object");

// Bad input must throw the exact make_save message.
try {
  await invoke("make_save", { path: new Uint8Array([1, 2, 3]) });
  check("bad input throws", false, "did not throw");
} catch (e) {
  check(
    "bad input error message",
    e.message === "Failed to load file, make sure its a decrypted character.",
    e.message,
  );
}

// Open the fixture exactly like Nav.jsx does.
const parsed = await invoke("make_save", { path: new Uint8Array(fixture) });
check("make_save parses fixture", parsed?.username?.string !== undefined, `user=${parsed?.username?.string}`);

// Roundtrip without edits must be byte-identical.
const savedMsg = await invoke("save", { save: "ignored", path: "testsave0" });
check("save returns message", savedMsg === "Changes saved.");
check(
  "roundtrip byte-identical",
  Buffer.from(__lastDownload.bytes).equals(fixture),
  `sha256=${sha(__lastDownload.bytes)}`,
);

// Auto-backup holds the untouched bytes.
await downloadBackup();
check(
  "backup equals original fixture",
  Buffer.from(__lastDownload.bytes).equals(fixture),
  `name=${__lastDownload.name}`,
);

// Real edit: Echoes -> 123456, using the same argument shape as
// Character.jsx ({ relOffset, length, times, value } from the stat).
const echoesStat = parsed.stats.find((s) => s.name === "Echoes");
await invoke("edit_stat", {
  relOffset: echoesStat.rel_offset,
  length: echoesStat.length,
  times: echoesStat.times,
  value: 123456,
});
await invoke("save", { save: "ignored", path: "testsave0" });
const edited = Buffer.from(__lastDownload.bytes);
const diffs = [];
for (let i = 0; i < fixture.length; i++) {
  if (fixture[i] !== edited[i]) diffs.push("0x" + i.toString(16));
}
console.log("edited sha256:", sha(edited), "| diff offsets:", diffs.join(","));
check(
  "edit changes only 0x8764-0x8766",
  diffs.join(",") === "0x8764,0x8765,0x8766",
  diffs.join(","),
);

// Reload the downloaded bytes and prove the edit is readable.
const reloaded = await invoke("make_save", { path: new Uint8Array(edited) });
const echoesAfter = reloaded.stats.find((s) => s.name === "Echoes");
check("reloaded Echoes == 123456", Number(echoesAfter.value) === 123456, `value=${echoesAfter.value}`);

// Appearance export/import roundtrip through the shim.
await invoke("export_appearance", { path: "face" });
const face = __lastDownload.bytes;
check("export_appearance is 235 bytes", face.length === 235, `len=${face.length}`);
const importMsg = await invoke("import_appearance", { path: new Uint8Array(face) });
check("import_appearance message", importMsg === "Successfully imported", importMsg);

// get_isz returns a plain array like Tauri's [u8; 2].
const isz = await invoke("get_isz");
check("get_isz returns array", Array.isArray(isz), JSON.stringify(isz));

console.log(failures === 0 ? "\nALL SMOKE CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
