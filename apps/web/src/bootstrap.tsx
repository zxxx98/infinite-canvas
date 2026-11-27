import React from "react";
import { createRoot } from "react-dom/client";
import "@infinite-canvas/workbench/styles/app.css";
import { RouterProvider } from "react-router-dom";

import { AppProviders } from "@infinite-canvas/workbench/components/layout/app-providers";

import { initAnalytics } from "@/lib/analytics";
import { router } from "./router";

import { NavigationContext } from "@infinite-canvas/workbench/constant/navigation-tools";
import { navigationTools } from "./navigation";

import { applicationActions } from "@infinite-canvas/plugin-sdk/builtin";
import { builtinPlugin } from "@infinite-canvas/workbench/lib/plugins/registry";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { webUser } from "@/services/api/auth";

if (webUser) {
    builtinPlugin.extensions.contribute(applicationActions, {
        id: "builtin:web-account",
        value: {
            transform: ({ target, items }) => target.region === "status"
                ? [...items, { id: "builtin:web-account", type: "content", title: "我的账号", content: <UserAccountMenu /> }]
                : [...items],
        },
    });
}

initAnalytics();
document.body.style.fontFamily = '"SF Pro Display","SF Pro Text","PingFang SC","Microsoft YaHei","Helvetica Neue",sans-serif';

createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <NavigationContext.Provider value={navigationTools}>
            <AppProviders>
                <RouterProvider router={router} />
            </AppProviders>
        </NavigationContext.Provider>
    </React.StrictMode>,
);
