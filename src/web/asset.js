// Web build: asset URL helper.
//
// Images and other files under public/ were referenced in the Tauri app with
// absolute paths such as "/assets/itemImages/x.png". Under GitHub Pages the
// app is served from a subpath (save.fubukirea.my.id/bloodborne/), so absolute
// paths would 404. This helper prefixes the Vite base (import.meta.env.BASE_URL,
// "./" for the web build) so every reference stays relative to the app root.
//
// Usage: asset("assets/gems/gem_bg.png") -> "./assets/gems/gem_bg.png"
export function asset(path) {
  const base = import.meta.env.BASE_URL || "./";
  const clean = String(path).replace(/^\/+/, "");
  return `${base}${clean}`;
}
