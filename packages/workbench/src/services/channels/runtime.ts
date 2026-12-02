import type { ChannelModelDirectoryEntry, ModelChannel, ModelGroup, ModelListFormat } from "@infinite-canvas/shared/channels";

export interface ChannelAdapter {
    canEdit?: () => boolean;
    load(): Promise<ModelChannel[] | null>;
    save(channels: ModelChannel[]): Promise<ModelChannel[]>;
    listModels(channel: ModelChannel, group: ModelGroup, format: ModelListFormat, signal?: AbortSignal): Promise<ChannelModelDirectoryEntry[]>;
}

export type ChannelAccess = Pick<ChannelAdapter, "canEdit" | "load" | "save">;

export let channels: ChannelAdapter;

export function canEditChannels() {
    return channels.canEdit?.() ?? true;
}

export function initializeChannels(adapter: ChannelAdapter) {
    if (channels) throw new Error("CHANNELS_ALREADY_INITIALIZED");
    channels = adapter;
}
