import { z } from "zod";

const text = z.string();
const number = z.number();
const key = text.min(1).optional();
export const assetMediaSchema = z.object({ storageKey: key, width: number, height: number, bytes: number, mimeType: text });
export const defaultAssetFolderId = "default";
const asset = z.object({
    id: text.min(1), title: text, coverUrl: text, createdAt: text, updatedAt: text,
    folderId: text.min(1).optional(),
    source: text.optional(), note: text.optional(),
    metadata: z.custom<Record<string, unknown>>((v) => typeof v === "object" && v !== null && !Array.isArray(v)).optional(),
});
export const assetFolderSchema = z.object({
    id: text.min(1), name: text.min(1), parentId: text.min(1).nullable(), createdAt: text, updatedAt: text,
}).strict();
export type StoredAssetFolder = z.infer<typeof assetFolderSchema>;
export const assetSchema = z.discriminatedUnion("kind", [
    asset.extend({ kind: z.literal("text"), data: z.object({ content: text }) }),
    asset.extend({ kind: z.literal("image"), data: assetMediaSchema.extend({ dataUrl: text.optional() }) }),
    asset.extend({ kind: z.literal("video"), data: assetMediaSchema.extend({ url: text.optional() }) }),
    asset.extend({ kind: z.literal("audio"), data: assetMediaSchema.extend({ url: text.optional() }) }),
]);

export type StoredAsset = z.infer<typeof assetSchema>;
export type StoredMediaAsset = Exclude<StoredAsset, { kind: "text" }>;

export const assetPackageSchema = z.object({
    app: z.literal("infinite-canvas"), version: z.literal(2), exportedAt: z.string(),
    assets: z.array(assetSchema),
    folders: z.array(assetFolderSchema).optional(),
    files: z.array(z.object({
        collection: z.enum(["images", "media"]), storageKey: z.string().min(1), path: z.string(), mimeType: z.string(), bytes: z.number().int().nonnegative(),
    }).strict()),
}).strict();

export type AssetPackage = z.infer<typeof assetPackageSchema>;

/** 默认文件夹由客户端固定展示，不写入库记录。 */
export function validAssetFolders(folders: StoredAssetFolder[]) {
    const byId = new Map(folders.map((folder) => [folder.id, folder]));
    if (byId.size !== folders.length || byId.has(defaultAssetFolderId)) return false;
    const checked = new Set([defaultAssetFolderId]);
    for (const folder of folders) {
        const path = new Set<string>();
        let id: string | null = folder.id;
        while (id !== null && !checked.has(id)) {
            const current: StoredAssetFolder | undefined = byId.get(id);
            if (!current || path.has(id)) return false;
            path.add(id);
            id = current.parentId;
        }
        for (const id of path) checked.add(id);
    }
    return true;
}
