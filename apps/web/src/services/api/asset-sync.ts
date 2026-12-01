import type { StoredAsset, StoredAssetFolder } from "@infinite-canvas/shared/asset-package";
import { webApi, webUser } from "./auth";

export function currentAssetSyncAccount() {
    if (!webUser) return undefined;
    const libraryUrl = `/api/users/${encodeURIComponent(webUser.id)}/assets`;

    async function request(signal: AbortSignal, archive?: Blob, selection = false) {
        const response = await fetch(`${libraryUrl}/package`, {
            method: archive ? (selection ? "PATCH" : "PUT") : "GET",
            body: archive,
            signal,
            redirect: "error",
        }).catch(() => {
            signal.throwIfAborted();
            throw new Error("无法连接服务端，请检查网络后重试");
        });
        if (!response.ok) {
            const data = await response.json().catch(() => null);
            throw new Error(data?.message || "服务端未能完成资产传输");
        }
        return response;
    }

    return {
        id: webUser.id,
        username: webUser.username,
        list(signal: AbortSignal) {
            return webApi<{ assets: StoredAsset[]; folders: StoredAssetFolder[] }>(libraryUrl, "GET", undefined, signal);
        },
        async upload(archive: Blob, signal: AbortSignal, selection: boolean) {
            const response = await request(signal, archive, selection);
            const receipt = await response.json().catch(() => null);
            if (receipt?.ok !== true) throw new Error("未收到服务端的保存回执");
        },
        async download(signal: AbortSignal) {
            const response = await request(signal);
            if (response.headers.get("content-type") !== "application/zip") throw new Error("未收到服务端资产包");
            return response.blob();
        },
    };
}
