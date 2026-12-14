import { openAdminSettingsModal } from "./settings.js";
export async function renderSettingsHome(initialTab = "server") {
  const area = document.getElementById("content-area");
  await openAdminSettingsModal(initialTab || "server", area);
}
