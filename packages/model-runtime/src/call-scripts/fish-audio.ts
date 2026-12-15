import type { CallScript } from "@infinite-canvas/shared/models";
import { createCallScriptSource } from "./template.js";

const formats = ["mp3", "wav", "opus", "pcm"];

export const fishAudioScripts: CallScript[] = [
    ["s2.1-pro-free", "S2.1 Pro Free"],
    ["s3-pro-free", "S3 Pro Free"],
].map(([model, name]) => ({
    id: `fish-audio-${model}`,
    name: `Fish Audio ${name}`,
    description: "POST /compat/v1/audio/speech\n使用默认声音或 Fish Audio Voice ID。语气标签写在正文中。",
    capability: "audio",
    audioOptions: { formats },
    source: createCallScriptSource("audio", String.raw`const { prompt, options, utils } = params;
const formats = ${JSON.stringify(formats)};
const voice = options.voice?.trim();
return utils.http.post("/audio/speech", {
    model: ${JSON.stringify(`fish-audio/${model}`)},
    input: prompt,
    voice: /^[a-f0-9]{32}$/i.test(voice || "") ? voice : "",
    response_format: formats.includes(options.format) ? options.format : "mp3",
    speed: Number(options.speed) || 1,
}, { responseType: "blob" });`),
}));
