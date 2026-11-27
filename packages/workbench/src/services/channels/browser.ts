import { appDatabase } from "@workbench/utils/indexed-db";
import { channelRequestUrl } from "@workbench/services/api/channel-transport";
import localforage from "localforage";
import { fetchChannelModels } from "@infinite-canvas/model-runtime/channels";

import type { ChannelAccess, ChannelAdapter } from "./runtime";
import type { ModelChannel } from "@infinite-canvas/shared/channels";

export function createBrowserChannels(access?: ChannelAccess): ChannelAdapter {
    const listModels: ChannelAdapter["listModels"] = (channel, group, format, signal) =>
        fetchChannelModels(channel.baseUrl, group.apiKey, format, (url) => channelRequestUrl(channel, url), signal);
    if (access) return { ...access, listModels };

    const store = localforage.createInstance({ name: appDatabase, storeName: "channels", driver: localforage.INDEXEDDB });
    return {
        load: () => store.getItem<ModelChannel[]>("channels"),
        async save(channels) {
            await store.setItem("channels", channels);
            return channels;
        },
        listModels,
    };
}
