import type { ModelChannel } from "@infinite-canvas/shared/channels";
import { channels } from "@workbench/services/channels/runtime";
import { network } from "@workbench/services/network/runtime";
import { findModelGroup, useConfigStore } from "@workbench/stores/use-config-store";

export function channelRequestUrl(channel: ModelChannel | undefined, url: string, media = false) {
    if (!channels.canEdit || network.kind !== "browser" || !channel) return network.url(url);
    switch (channel.requestMode) {
        case "direct": return url;
        case "local": return network.url(url, "force");
        case "server": {
            if (!/^https?:\/\//i.test(url)) return url;
            const target = new URL(url);
            const proxyPath = `/api/proxy/${encodeURIComponent(channel.id)}/`;
            if (target.origin === location.origin && target.pathname.startsWith(proxyPath)) return target.href;
            const base = new URL(channel.baseUrl);
            const basePath = base.pathname.replace(/\/+$/, "");
            if (target.origin !== base.origin || !target.pathname.startsWith(`${basePath}/`) || target.username || target.password) {
                if (media) return network.url(url);
                throw new Error("请求地址不属于当前渠道的服务地址");
            }
            return `${location.origin}${proxyPath}${encodeURIComponent(target.origin)}${target.pathname}${target.search}`;
        }
        default: return network.url(url);
    }
}

export function modelRequestUrl(groupId: string | undefined, url: string, media = false) {
    const channel = groupId ? findModelGroup(useConfigStore.getState().config.channels, groupId)?.channel : undefined;
    return channelRequestUrl(channel, url, media);
}
