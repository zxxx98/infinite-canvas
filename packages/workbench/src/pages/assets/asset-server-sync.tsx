import { useEffect, useId, useRef, useState } from "react";
import { CloudUpload, Download, LoaderCircle } from "lucide-react";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { flushAssetWrites, useAssetStore } from "@workbench/stores/use-asset-store";
import { AssetDialog } from "./asset-dialog";
import { createAssetPackage } from "./asset-transfer";

export type AssetSyncAccount = {
    username: string;
    upload: (archive: Blob, signal: AbortSignal) => Promise<void>;
    download: (signal: AbortSignal) => Promise<Blob>;
};

export function AssetServerSync({ account }: { account: AssetSyncAccount }) {
    const description = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const transfer = useRef<AbortController | null>(null);
    const [open, setOpen] = useState(false);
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
        setOpen(false);
    }

    async function sync(direction: "upload" | "download") {
        if (transfer.current) return;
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
                const archive = await createAssetPackage(assets, folders, signal);
                await account.upload(archive, signal);
                signal.throwIfAborted();
                toast.success(`已同步 ${assets.length} 个资产到 ${account.username}`, workbenchMessageOptions.success);
            } else {
                const archive = await account.download(signal);
                signal.throwIfAborted();
                saveAs(archive, "我的资产.zip");
            }
            setOpen(false);
        } catch (cause) {
            if (!signal.aborted) setError(cause instanceof Error ? cause.message : "资产传输失败，请重试");
        } finally {
            if (transfer.current === controller) {
                transfer.current = null;
                setBusy(null);
            }
        }
    }

    return <>
        <Button ref={trigger} type="button" variant="outline" className="asset-toolbar-button" onClick={() => setOpen(true)}>
            <CloudUpload aria-hidden className="size-4" />同步到服务端
        </Button>
        <AssetDialog open={open} title="同步到服务端" width={480} trigger={trigger.current} descriptionId={description} onDismiss={close}
            leadingAction={<Button type="button" variant="ghost" aria-label="下载服务端副本" className="max-sm:px-1!" disabled={!!busy} onClick={() => void sync("download")}>
                {busy === "download" ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}<span>下载<span className="max-sm:hidden">服务端</span>副本</span>
            </Button>}
            action={<Button type="button" disabled={!hydrated || !!busy} onClick={() => void sync("upload")}>
                {busy === "upload" && <LoaderCircle aria-hidden className="size-4 animate-spin" />}{busy === "upload" ? "正在同步…" : "上传资产"}
            </Button>}>
            <p id={description} className="wrap-anywhere text-sm text-muted-foreground">将当前浏览器的全部 {count} 个资产及文件夹上传到账号「{account.username}」，替换该账号上一次同步的副本。</p>
            {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        </AssetDialog>
    </>;
}
