import { randomUUID } from "node:crypto";
import { existsSync, renameSync, rmSync } from "node:fs";
import { mkdir, open, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { AssetPackageError, mergeAssetPackage, readPackage, resourceId } from "./merge-asset-package.mjs";

// 清单只传展示字段。浏览器打开素材后，再按账号和资产 ID 取原件。
function accountAsset(asset, userId) {
    const { id, kind, title, folderId, createdAt, updatedAt } = asset;
    const base = { id, kind, title, folderId, createdAt, updatedAt, coverUrl: "" };
    if (kind === "text") return { ...base, data: { content: asset.data.content } };
    const field = kind === "image" ? "dataUrl" : "url";
    const original = asset.data[field];
    const url = asset.data.storageKey || original?.startsWith("data:")
        ? `/api/users/${encodeURIComponent(userId)}/assets/original?id=${encodeURIComponent(id)}`
        : /^https?:\/\//i.test(original) ? original : undefined;
    const { width, height, bytes, mimeType } = asset.data;
    return { ...base, data: { width, height, bytes, mimeType, [field]: url } };
}

export function accountAssetPackages(directory) {
    const pending = new Map();
    const pathFor = (user) => join(directory, user.id + ".zip");

    return {
        remove(user) {
            rmSync(pathFor(user), { force: true });
        },
        async browse(res, user, id, sendJson) {
            const path = pathFor(user);
            const controller = new AbortController();
            const cancel = () => controller.abort();
            res.once("close", cancel);
            try {
                if (!existsSync(path)) {
                    if (id === null) return sendJson(res, 200, { assets: [], folders: [] });
                    return sendJson(res, 404, { message: "账号中没有这个素材" });
                }
                const { assets, folders, files } = await readPackage(path, controller.signal);
                if (id === null) {
                    return sendJson(res, 200, { assets: assets.map(asset => accountAsset(asset, user.id)), folders });
                }
                const asset = assets.find(item => item.id === id);
                if (!asset || asset.kind === "text") return sendJson(res, 404, { message: "账号中没有这个素材原件" });
                const file = files.get(resourceId(asset));
                const inline = asset.kind === "image" ? asset.data.dataUrl : asset.data.url;
                if (!file && !inline?.startsWith("data:")) return sendJson(res, 404, { message: "账号中没有这个素材原件" });
                const mime = file?.file.mimeType || asset.data.mimeType;
                res.setHeader("content-type", /^(image|audio|video)\/[a-z0-9.+-]+$/i.test(mime) ? mime : "application/octet-stream");
                res.setHeader("content-disposition", "attachment");
                res.setHeader("content-security-policy", "sandbox; default-src 'none'");
                res.setHeader("x-content-type-options", "nosniff");
                res.setHeader("cache-control", "no-store");
                if (file) {
                    res.setHeader("content-length", file.file.bytes);
                    await file.entry.getData(Writable.toWeb(res), { signal: controller.signal });
                } else {
                    const response = await fetch(inline, { signal: controller.signal });
                    await pipeline(Readable.fromWeb(response.body), res, { signal: controller.signal });
                }
            } catch {
                if (res.destroyed) return;
                if (res.headersSent) return res.destroy();
                res.removeHeader("content-length");
                res.removeHeader("content-disposition");
                return sendJson(res, 500, { message: "暂时无法读取账号资产，请刷新后重试" });
            } finally {
                res.off("close", cancel);
            }
        },
        async transfer(req, res, user, requireUser, sendJson) {
            const path = pathFor(user);
            try {
                if (req.method === "GET") {
                    const file = await open(path, "r");
                    try {
                        const { size } = await file.stat();
                        res.writeHead(200, {
                            "content-type": "application/zip",
                            "content-length": size,
                            "content-disposition": 'attachment; filename="assets.zip"',
                            "cache-control": "no-store",
                            "x-content-type-options": "nosniff",
                        });
                        await pipeline(file.createReadStream(), res);
                    } finally {
                        await file.close();
                    }
                    return;
                }
                if (req.method !== "PUT" && req.method !== "PATCH") return sendJson(res, 405, { message: "资产同步只支持上传和下载" });
                if (req.headers["content-type"] !== "application/zip") return sendJson(res, 415, { message: "请上传资产压缩包" });

                await mkdir(directory, { recursive: true, mode: 0o700 });
                const temporary = join(directory, randomUUID() + ".tmp");
                const merged = temporary + ".merged";
                const controller = new AbortController();
                const cancel = () => controller.abort();
                res.once("close", cancel);
                try {
                    const file = await open(temporary, "wx", 0o600);
                    const output = file.createWriteStream();
                    await pipeline(req, output);
                    if (!output.bytesWritten) return sendJson(res, 400, { message: "资产包为空" });

                    // 同一账号的选传读取上一次提交的结果；整库替换也按此顺序提交。
                    const save = (pending.get(path) ?? Promise.resolve()).catch(() => {}).then(async () => {
                        controller.signal.throwIfAborted();
                        const partial = req.method === "PATCH";
                        if (partial) await mergeAssetPackage(existsSync(path) ? path : null, temporary, merged, controller.signal);
                        controller.signal.throwIfAborted();
                        if (!requireUser(req, res)) return;
                        renameSync(partial ? merged : temporary, path);
                        sendJson(res, 200, { ok: true });
                    });
                    pending.set(path, save);
                    try { await save; }
                    finally { if (pending.get(path) === save) pending.delete(path); }
                } finally {
                    controller.abort();
                    res.off("close", cancel);
                    await Promise.all([rm(temporary, { force: true }), rm(merged, { force: true })]);
                }
            } catch (error) {
                if (res.destroyed || res.headersSent) return;
                if (error instanceof AssetPackageError) return sendJson(res, 400, { message: error.message });
                if (req.method === "GET" && error.code === "ENOENT") return sendJson(res, 404, { message: "当前账号还没有同步过资产" });
                return sendJson(res, 500, { message: "服务端未能完成资产传输，请重试" });
            }
        },
    };
}
