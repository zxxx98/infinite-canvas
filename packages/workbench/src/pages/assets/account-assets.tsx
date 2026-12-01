import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, ImageIcon, Music, RefreshCw, Video } from "lucide-react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { assetKindLabels } from "@workbench/constant/labels";
import { folderPath, defaultAssetFolder } from "@workbench/lib/asset-folders";
import type { Asset } from "@workbench/stores/use-asset-store";
import { assetPageSize, filterAssets, type AssetFilter } from "./asset-list";
import { accountAssetsKey, type AssetSyncAccount } from "./asset-server-sync";

const icons = { text: FileText, image: ImageIcon, audio: Music, video: Video };

export function AccountAssets({ account, filter, onPreview }: { account: AssetSyncAccount; filter: AssetFilter; onPreview: (asset: Asset) => void }) {
    const library = useQuery({
        queryKey: accountAssetsKey(account),
        queryFn: ({ signal }) => account.list(signal),
        refetchOnMount: "always",
        refetchOnWindowFocus: "always",
    });
    const [visible, setVisible] = useState(assetPageSize);
    const { keyword, kind, sort } = filter;
    const items = useMemo(() => filterAssets(library.data?.assets ?? [], { keyword, kind, sort }), [library.data, keyword, kind, sort]);
    const paths = useMemo(() => {
        const folders = library.data?.folders ?? [];
        return new Map([...new Set(items.map(asset => asset.folderId))].map(id => [
            id, id && folderPath(folders, id).map(folder => folder.name).join(" / ") || defaultAssetFolder.name,
        ]));
    }, [library.data, items]);

    return <section aria-label="账号资产" data-account-assets className="mt-5">
        <div className="mb-2 flex items-center gap-2">
            <h2 className="m-0 text-base font-semibold">账号资产</h2>
            <span className="truncate text-sm text-muted-foreground">{account.username}</span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="刷新账号资产" title="刷新账号资产" disabled={library.isFetching} onClick={() => void library.refetch()}>
                <RefreshCw aria-hidden className={library.isFetching ? "size-4 animate-spin" : "size-4"} />
            </Button>
        </div>
        {library.isError ? <p role="alert" className="text-sm text-destructive">{library.error.message}</p>
            : library.isPending ? <p role="status" className="text-sm text-muted-foreground">正在读取账号资产…</p>
            : items.length ? <>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {items.slice(0, visible).map(asset => {
                        const Icon = icons[asset.kind];
                        return <button type="button" key={asset.id} className="asset-card flex min-w-0 items-center gap-3 p-3 text-left focus-visible:outline-ring" onClick={() => onPreview(asset)}>
                            <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                            <span className="min-w-0">
                                <span className="block truncate font-medium">{asset.title}</span>
                                <span className="block truncate text-xs text-muted-foreground">{assetKindLabels[asset.kind]} · {paths.get(asset.folderId)}</span>
                            </span>
                        </button>;
                    })}
                </div>
                {visible < items.length && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setVisible(count => count + assetPageSize)}>显示更多账号资产</Button>}
            </> : <p className="text-sm text-muted-foreground">{library.data?.assets.length ? "没有匹配的账号素材" : "当前账号还没有上传素材"}</p>}
    </section>;
}
