const path = require("path");
const { rcedit } = require("rcedit");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const iconPath = path.join(__dirname, "..", "build", "icon.ico");
  await rcedit(exePath, {
    icon: iconPath,
    "version-string": {
      ProductName: "PedeMuleke",
      FileDescription: "PedeMuleke — Painel & Impressão Térmica",
      CompanyName: "PedeMuleke",
    },
  });
  console.log("[afterPack] Ícone embutido com sucesso em:", exePath);
};
