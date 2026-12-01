import type { Asset, AssetKind } from "@workbench/stores/use-asset-store";

export const assetPageSize = 10;
export const sortLabels = { newest: "最新添加", oldest: "最早上传", name: "名称排序" } as const;
export type AssetFilter = { keyword: string; kind: AssetKind | "all" | "folder"; sort: keyof typeof sortLabels };

export function filterAssets(assets: Asset[], { keyword, kind, sort }: AssetFilter) {
    const query = keyword.trim().toLowerCase();
    return assets
        .filter((asset) => kind === "all" || asset.kind === kind)
        .filter((asset) => !query || [asset.title, asset.source, asset.note, asset.kind === "text" ? asset.data.content : asset.data.mimeType].join(" ").toLowerCase().includes(query))
        .sort((a, b) => sort === "name" ? a.title.localeCompare(b.title, "zh-CN")
            : sort === "oldest" ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
                : Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
