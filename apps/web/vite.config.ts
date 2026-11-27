import { mergeConfig } from "vite";
import { workbenchViteConfig } from "../../packages/workbench/vite";

export default mergeConfig(workbenchViteConfig(new URL("./", import.meta.url)), {
    server: { proxy: { "/api": process.env.VITE_API_TARGET || "http://127.0.0.1:3001" } },
});
