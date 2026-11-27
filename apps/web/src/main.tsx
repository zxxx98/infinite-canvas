import { startBrowser } from "@infinite-canvas/workbench/startup/browser";

import { webAccountsEnabled } from "./constant/runtime-config";
import { loadWebSession } from "./services/api/auth";
import { managedChannels } from "./services/api/channels";

async function startWeb() {
    if (webAccountsEnabled) await loadWebSession();
    await startBrowser(webAccountsEnabled ? managedChannels : undefined);
    await import("./bootstrap");
}

void startWeb().catch((error) => {
    console.error("[web] startup failed", error);
    const root = document.getElementById("root")!;
    root.textContent = webAccountsEnabled ? "暂时无法打开工作台。请确认账号服务已启动，并允许浏览器保存网站数据。" : "暂时无法打开画布。请确认浏览器允许保存网站数据，然后重试。";
    const button = document.createElement("button");
    button.textContent = "重试";
    button.onclick = () => location.reload();
    root.append(button);
});
