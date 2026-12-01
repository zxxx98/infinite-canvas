import { randomUUID } from "node:crypto";
import { renameSync, rmSync } from "node:fs";
import { mkdir, open, rm } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

export function accountAssetPackages(directory) {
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
                if (req.method !== "PUT") return sendJson(res, 405, { message: "资产同步只支持上传和下载" });
                if (req.headers["content-type"] !== "application/zip") return sendJson(res, 415, { message: "请上传资产压缩包" });

                await mkdir(directory, { recursive: true, mode: 0o700 });
                const temporary = join(directory, randomUUID() + ".tmp");
                const file = await open(temporary, "wx", 0o600);
                try {
                    const output = file.createWriteStream();
                    await pipeline(req, output);
                    if (!output.bytesWritten) return sendJson(res, 400, { message: "资产包为空" });
                    // 上传期间账号可能被禁用或删除，提交前再核对会话。
                    if (!requireUser(req, res)) return;
                    renameSync(temporary, path);
                    return sendJson(res, 200, { ok: true });
                } finally {
                    await file.close();
                    await rm(temporary, { force: true });
                }
            } catch (error) {
                if (res.destroyed || res.headersSent) return;
                if (req.method === "GET" && error.code === "ENOENT") return sendJson(res, 404, { message: "当前账号还没有同步过资产" });
                return sendJson(res, 500, { message: "服务端未能完成资产传输，请重试" });
            }
        },
    };
}
