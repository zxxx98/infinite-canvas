import { useEffect, useId, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, LoaderCircle } from "lucide-react";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { flushAssetWrites, useAssetStore, type Asset, type AssetFolder } from "@workbench/stores/use-asset-store";
import { foldersForAssets } from "@workbench/lib/asset-folders";
import { AssetDialog } from "./asset-dialog";
import { createAssetPackage } from "./asset-transfer";

export type AssetSyncAccount = {
    id: string;
    username: string;
    list: (signal: AbortSignal) => Promise<{ assets: Asset[]; folders: AssetFolder[] }>;
    upload: (archive: Blob, signal: AbortSignal, selection: boolean) => Promise<void>;
    download: (signal: AbortSignal) => Promise<Blob>;
};

export const accountAssetsKey = (account: AssetSyncAccount) => ["account-assets", account.id] as const;

export type AssetSyncRequest = { ids: Set<string> | null; trigger: HTMLElement | null };

export function AssetServerSync({ account, request, onClose, onSelectAssets }: { account: AssetSyncAccount; request: AssetSyncRequest | null; onClose: () => void; onSelectAssets: () => void }) {
    const description = useId();
    const queryClient = useQueryClient();
    const transfer = useRef<AbortController | null>(null);
    const [busy, setBusy] = useState<"upload" | "download" | null>(null);
    const [error, setError] = useState("");
    const hydrated = useAssetStore((state) => state.hydrated);
    const count = useAssetStore((state) => state.assets.length);
    useEffect(() => () => transfer.current?.abort(), []);

    function close() {
        transfer.current?.abort();
        transfer.current = null;
        setBusy(null);
        setError("");
        onClose();
    }

    async function sync(direction: "upload" | "download") {
        if (transfer.current || !request) return;
        const controller = new AbortController();
        const { signal } = controller;
        transfer.current = controller;
        setBusy(direction);
        setError("");
        try {
            if (direction === "upload") {
                await flushAssetWrites();
                const { assets, folders, hydrated } = useAssetStore.getState();
                if (!hydrated) throw new Error("资产库尚未加载完成");
                const ids = request.ids;
                const items = ids ? assets.filter((asset) => ids.has(asset.id)) : assets;
                if (ids && (!items.length || items.length !== ids.size)) throw new Error("所选素材已发生变化，请重新选择");
                const archive = await createAssetPackage(items, ids ? foldersForAssets(folders, items) : folders, signal);
                await account.upload(archive, signal, !!ids);
                void queryClient.invalidateQueries({ queryKey: accountAssetsKey(account) });
                signal.throwIfAborted();
                toast.success(`已同步 ${items.length} 个资产到 ${account.username}`, workbenchMessageOptions.success);
            } else {
                const archive = await account.download(signal);
                signal.throwIfAborted();
                saveAs(archive, "我的资产.zip");
            }
            onClose();
        } catch (cause) {
            if (!signal.aborted) setError(cause instanceof Error ? cause.message : "资产传输失败，请重试");
        } finally {
            if (transfer.current === controller) {
                transfer.current = null;
                setBusy(null);
            }
        }
    }

    return <AssetDialog open={!!request} title="同步到服务端" width={480} trigger={request?.trigger} descriptionId={description} onDismiss={close}
        leadingAction={!request?.ids && <Button type="button" variant="ghost" aria-label="下载服务端副本" className="max-sm:px-1!" disabled={!!busy} onClick={() => void sync("download")}>
            {busy === "download" ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}<span>下载<span className="max-sm:hidden">服务端</span>副本</span>
        </Button>}
        action={<Button type="button" disabled={!hydrated || !!busy} onClick={() => void sync("upload")}>
            {busy === "upload" && <LoaderCircle aria-hidden className="size-4 animate-spin" />}{busy === "upload" ? "正在同步…" : request?.ids ? "上传所选素材" : "上传全部资产"}
        </Button>}>
        <p id={description} className="wrap-anywhere text-sm text-muted-foreground">
            {request?.ids
                ? `将选中的 ${request.ids.size} 个素材上传到账号「${account.username}」。已上传的同一素材会更新，其他素材会保留。`
                : `将当前浏览器的全部 ${count} 个资产及文件夹上传到账号「${account.username}」，替换该账号上一次同步的副本。`}
        </p>
        {request && !request.ids && <Button type="button" variant="link" disabled={!!busy} className="px-0!" onClick={() => { close(); onSelectAssets(); }}>
            选择部分素材
        </Button>}
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </AssetDialog>;
}
