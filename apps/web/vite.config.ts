import { mergeConfig } from "vite";
import { workbenchViteConfig } from "../../packages/workbench/vite";

export default mergeConfig(workbenchViteConfig(new URL("./", import.meta.url)), {
    server: {
        // 保留前端 Host，让账号服务按浏览器的 Origin 校验写请求。
        proxy: { "/api": { target: process.env.VITE_API_TARGET || "http://127.0.0.1:3001", changeOrigin: false } },
        fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/server/data/**", "**/*.assets/**"] },
    },
});
