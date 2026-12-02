import type { CallScript } from "@infinite-canvas/shared/models";
import { createCallScriptSource } from "./template.js";

const voices = ["mimo_default", "冰糖", "茉莉", "苏打", "白桦", "Mia", "Chloe", "Milo", "Dean"];

export const mimoScripts: CallScript[] = [{
    id: "mimo-v2.5-tts",
    name: "MiMo-V2.5-TTS 语音合成",
    description: "POST /v1/chat/completions\n使用预置音色，文案与声音指令分开提交，返回 WAV。",
    capability: "audio",
    audioOptions: { voices, formats: ["wav"] },
    source: createCallScriptSource("audio", String.raw`const { model, prompt, options, utils } = params;
const voices = ${JSON.stringify(voices)};
const voice = voices.includes(options.voice) ? options.voice : "mimo_default";
const speed = Number(options.speed);
const style = [
    options.instructions?.trim(),
    Number.isFinite(speed) && speed > 0 && speed !== 1 ? "请以正常语速的 " + speed + " 倍朗读。" : "",
].filter(Boolean).join("\n");
const messages = [];
if (style) {
    messages.push({ role: "user", content: style });
}
messages.push({ role: "assistant", content: prompt });

const response = await utils.http.post("/chat/completions", {
    model,
    messages,
    audio: {
        format: "wav",
        voice,
    },
    stream: false,
});
const data = response.choices?.[0]?.message?.audio?.data;
if (typeof data !== "string" || !data) {
    throw new Error("SCRIPT_AUDIO_RESULT_MISSING");
}
return "data:audio/wav;base64," + data;`),
}];
