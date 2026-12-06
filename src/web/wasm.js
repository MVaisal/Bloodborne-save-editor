// Web build: WASM loader (init sekali).
//
// Loads the wasm-pack "--target web" module from src/wasm-pkg/. The entry
// file is `bloodborne_wasm.js` (default export `init()`, named export `BbSave`).
// When Kiko's real package replaces the stub in src/wasm-pkg/, it must keep
// this entry file name and these exports; the rest of the frontend does not
// need to change.
//
// The module is loaded lazily on first use (first save opened) and cached:
// init() is only ever called once per page load.
let wasmModule = null;
let initPromise = null;

export async function loadWasm() {
  if (!initPromise) {
    initPromise = (async () => {
      wasmModule = await import("../wasm-pkg/bloodborne_wasm.js");
      await wasmModule.default();
      return wasmModule;
    })();
  }
  return initPromise;
}

export function getWasmModule() {
  return wasmModule;
}
