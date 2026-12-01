import { PluginPageView } from "@infinite-canvas/workbench/components/plugins/plugin-contributions";
import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router-dom";

import { AnalyticsTracker } from "@/components/layout/analytics-tracker";
import UserLayout from "@infinite-canvas/workbench/layouts/user-layout";
import AssetsPage from "@infinite-canvas/workbench/pages/assets";
import CanvasPage from "@infinite-canvas/workbench/pages/canvas";
import CanvasProjectPage from "@infinite-canvas/workbench/pages/canvas/project";
import CreatePage from "@infinite-canvas/workbench/pages/create";
import CreateHistoryPage from "@infinite-canvas/workbench/pages/create/history";
import HomePage from "@infinite-canvas/workbench/pages/home";
import NotFound from "@infinite-canvas/workbench/pages/not-found";
import PromptsPage from "@infinite-canvas/workbench/pages/prompts";

import { webAccountsEnabled } from "@/constant/runtime-config";
import { currentAssetSyncAccount } from "@/services/api/asset-sync";
import { webUser } from "@/services/api/auth";
import LoginPage from "@/pages/login";
import AdminUsersPage from "@/pages/admin/users";

function WebLayout() {
    const location = useLocation();
    if (webAccountsEnabled && !webUser) {
        const redirect = location.pathname + location.search + location.hash;
        return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
    }
    return <UserLayout>
        <AnalyticsTracker />
        <Outlet />
    </UserLayout>;
}

export const router = createBrowserRouter([
    ...(webAccountsEnabled ? [{ path: "/login", element: <LoginPage /> }] : []),
    {
        element: <WebLayout />,
        children: [
            ...(webAccountsEnabled ? [{ path: "/admin/users", element: <AdminUsersPage /> }] : []),
            { path: "/extensions/:pageId", element: <PluginPageView /> },
            { path: "/", element: <HomePage /> },
            { path: "/create/history", element: <CreateHistoryPage /> },
            { path: "/create", element: <CreatePage /> },
            { path: "/assets", element: <AssetsPage syncAccount={currentAssetSyncAccount()} /> },
            { path: "/prompts", element: <PromptsPage /> },
            { path: "/canvas", element: <CanvasPage /> },
            { path: "/canvas/:id", element: <CanvasProjectPage /> },
            { path: "*", element: <NotFound /> },
        ],
    },
]);
