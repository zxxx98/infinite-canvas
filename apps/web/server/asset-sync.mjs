import { randomUUID } from "node:crypto";
import { existsSync, renameSync, rmSync } from "node:fs";
import { mkdir, open, rm } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

import { AssetPackageError, mergeAssetPackage } from "./merge-asset-package.mjs";

export function accountAssetPackages(directory) {
    const pending = new Map();
    const pathFor = (user) => join(directory, user.id + ".zip");

    return {
        remove(user) {
            rmSync(pathFor(user), { force: true });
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
