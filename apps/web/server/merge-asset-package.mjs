import { openAsBlob } from "node:fs";
import { open } from "node:fs/promises";
import { Writable } from "node:stream";
import { BlobReader, TextReader, TextWriter, ZipReader, ZipWriter } from "@zip.js/zip.js/lib/zip-core-custom.js";
import { assetPackageSchema, validAssetFolders } from "@infinite-canvas/shared/asset-package";

export class AssetPackageError extends Error {}

function check(valid) {
    if (!valid) throw new AssetPackageError("资产包内容无效，请检查素材和文件夹后重试");
}

export function resourceId(asset) {
    if (asset.kind === "text") return null;
    if (asset.data.storageKey) return (asset.kind === "image" ? "images:" : "media:") + asset.data.storageKey;
    const url = asset.kind === "image" ? asset.data.dataUrl : asset.data.url;
    check(url && !url.startsWith("blob:"));
    return null;
}

export async function readPackage(path, signal) {
    const source = await openAsBlob(path);
    const reader = new ZipReader(new BlobReader(source), { useWebWorkers: false, checkOverlappingEntry: true, checkCrc32: true, signal });
    try {
        const entries = await reader.getEntries();
        const byPath = new Map(entries.map(entry => [entry.filename, entry]));
        // 工作台生成 STORE 格式的资产包，原件在合并时逐个流式复制。
        check(byPath.size === entries.length && entries.every(entry => !entry.directory && !entry.encrypted && entry.compressionMethod === 0 &&
            entry.compressedSize === entry.uncompressedSize && entry.compressedSize <= source.size));
        const manifest = byPath.get("assets.json");
        check(manifest);
        const data = JSON.parse(await manifest.getData(new TextWriter()));
        check(assetPackageSchema.safeParse(data).success);
        const folders = data.folders ?? [];
        check(validAssetFolders(folders) && new Set(data.assets.map(asset => asset.id)).size === data.assets.length);
        const required = new Set(data.assets.map(resourceId).filter(Boolean));
        check(entries.length === data.files.length + 1);
        const files = new Map();
        for (const [index, file] of data.files.entries()) {
            const entry = byPath.get(file.path);
            const id = file.collection + ":" + file.storageKey;
            check(required.delete(id) && file.path === "files/" + index && entry?.uncompressedSize === file.bytes);
            files.set(id, { entry, file });
        }
        check(!required.size);
        return { assets: data.assets, folders, files };
    } catch (error) {
        signal.throwIfAborted();
        throw new AssetPackageError("无法读取资产包，请检查文件后重试", { cause: error });
    }
}

export async function mergeAssetPackage(previous, incoming, destination, signal) {
    const addition = await readPackage(incoming, signal);
    check(addition.assets.length);
    const packages = previous ? [await readPackage(previous, signal), addition] : [addition];
    const assets = new Map();
    const folders = new Map();
    for (const part of packages) {
        for (const asset of part.assets) assets.set(asset.id, { asset, source: part.files.get(resourceId(asset)) });
        for (const folder of part.folders) folders.set(folder.id, folder);
    }
    const mergedFolders = [...folders.values()];
    check(validAssetFolders(mergedFolders));

    const files = new Map();
    for (const { asset, source } of assets.values()) {
        if (!source) continue;
        const id = resourceId(asset);
        const existing = files.get(id);
        check(!existing || existing.entry.crc32 === source.entry.crc32 && existing.file.bytes === source.file.bytes);
        files.set(id, source);
    }
    const handle = await open(destination, "wx", 0o600);
    const output = handle.createWriteStream();
    try {
        const writer = new ZipWriter(Writable.toWeb(output), { level: 0, useWebWorkers: false, signal });
        const manifestFiles = [];
        for (const { file, entry } of files.values()) {
            const path = "files/" + manifestFiles.length;
            const stream = new TransformStream();
            await Promise.all([entry.getData(stream.writable, { signal }), writer.add(path, stream.readable, { signal })]);
            manifestFiles.push({ ...file, path });
        }
        const manifest = { app: "infinite-canvas", version: 2, exportedAt: new Date().toISOString(),
            assets: Array.from(assets.values(), ({ asset }) => asset), folders: mergedFolders, files: manifestFiles };
        await writer.add("assets.json", new TextReader(JSON.stringify(manifest)));
        await writer.close();
    } finally {
        output.destroy();
        await handle.close();
    }
}
