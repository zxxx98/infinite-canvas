import type { ChannelSnapshot, ModelChannel } from "@infinite-canvas/shared/channels";
import { webApi, webUser } from "./auth";

export const managedChannels = {
    canEdit: () => webUser?.role === "admin",
    async load() {
        return webUser ? (await webApi<ChannelSnapshot>("/api/channels")).channels : [];
    },
    async save(channels: ModelChannel[]) {
        return (await webApi<ChannelSnapshot>("/api/admin/channels", "PUT", { channels })).channels;
    },
};
