import { audioFormatLabel, normalizeAudioFormatValue, normalizeAudioVoiceValue } from "./audio-generation";
import { listCallScripts } from "@workbench/stores/use-call-script-store";
import { findGroupModel, type AiConfig } from "@workbench/stores/use-config-store";

export function audioModelSettings(config: AiConfig, selection = config.model || config.audioModel) {
    const selected = findGroupModel(config, selection);
    const target = selected?.model?.capability === "audio" ? selected : findGroupModel(config, config.audioModel);
    const scriptId = target?.model?.scriptId;
    const preset = scriptId ? listCallScripts().find((script) => script.id === scriptId)?.audioOptions : undefined;
    const voice = normalizeAudioVoiceValue(config.audioVoice);
    const format = normalizeAudioFormatValue(config.audioFormat);
    return {
        target,
        voices: preset?.voices,
        formats: preset?.formats?.map((value) => ({ value, label: audioFormatLabel(value) })),
        voice: preset?.voices?.includes(voice) ? voice : preset?.voices?.[0] ?? voice,
        format: preset?.formats?.includes(format) ? format : preset?.formats?.[0] ?? format,
    };
}
