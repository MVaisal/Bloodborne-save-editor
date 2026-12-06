import { useEffect, useState } from "react";
import { loadSaveFile, downloadSave } from "../web/files";
import { openFile, message } from "../web/dialog";

function Nav({ setLoading, setSave, save }) {
  const [name, setName] = useState("");

  async function openPicked(picked) {
    if (!picked) return;
    if (save) setSave(null);
    setLoading(true);

    try {
      // loadSaveFile: parse via WASM + otomatis unduh backup `<nama>.bak`.
      const parsedSave = await loadSaveFile(picked);
      setLoading(false);
      setSave(parsedSave);
      setName(picked.name);
    } catch (error) {
      console.error(error);
      await message(
        "Could not parse file, make sure it is a decrypted save file",
        {
          title: "Failed to parse save",
          kind: "error",
        },
      );
      setLoading(false);
    }
  }

  async function readFile() {
    try {
      const picked = await openFile({ title: "Character data" });
      await openPicked(picked);
    } catch (error) {
      console.error(error);
      setLoading(false);
    }
  }

  async function saveChanges() {
    try {
      // Unduh bytes hasil edit lewat File System Access API
      // (showSaveFilePicker) atau fallback download blob, nama file asli.
      const saved = await downloadSave();
      await message(saved);
    } catch (error) {
      console.log(error);
    }
  }

  // Drag-and-drop: seret file save ke mana saja di jendela untuk membukanya.
  useEffect(() => {
    function onDragOver(e) {
      e.preventDefault();
    }

    async function onDrop(e) {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files
        ? e.dataTransfer.files[0]
        : null;
      if (!file) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        await openPicked({ name: file.name, bytes });
      } catch (error) {
        console.error(error);
      }
    }

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save]);

  return (
    <nav className="nav">
      <button
        id="openSave"
        onClick={readFile}
        title="Open a save file (or drag & drop a file onto the window)"
      >
        Open
      </button>
      <span>{name}</span>
      <button disabled={save == null ? true : false} onClick={saveChanges}>
        Save
      </button>
    </nav>
  );
}

export default Nav;
