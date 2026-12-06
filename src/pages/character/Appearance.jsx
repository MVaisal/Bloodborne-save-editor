import { exportAppearanceFile, importAppearanceFile } from "../../web/files";
import { openFile, message } from "../../web/dialog";

function Appearance() {
  return (
    <div
      style={{
        fontSize: "25px",
        marginTop: "5px",
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <button
        className="buttonBg"
        style={{
          padding: "0 15px",
          fontSize: "inherit",
          backgroundSize: "100% 100%",
        }}
        onClick={async () => {
          try {
            // Unduh file face (<nama>.face) bila WASM mengembalikan bytes-nya.
            const success = await exportAppearanceFile();
            await message(success);
          } catch (error) {
            console.error(error);
          }
        }}
      >
        Export face
      </button>
      <button
        className="buttonBg"
        style={{
          padding: "0 15px",
          fontSize: "inherit",
          backgroundSize: "100% 100%",
        }}
        onClick={async () => {
          try {
            const picked = await openFile({ title: "Select a face file" });
            if (picked) {
              const success = await importAppearanceFile(picked);
              await message(success);
            }
          } catch (error) {
            console.error(error);
            await message(error, {
              type: "error",
            });
          }
        }}
      >
        Import face
      </button>
    </div>
  );
}

export default Appearance;
