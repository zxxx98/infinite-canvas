export type UserRole = "admin" | "user";

export type AuthUser = {
    id: string;
    username: string;
    displayName: string;
    role: UserRole;
    disabled: boolean;
};

export async function webApi<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
    const response = await fetch(path, {
        method,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
        redirect: "error",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        throw new WebApiError(response.status, data?.message || "无法连接账号服务，请稍后重试");
    }
    return data;
}

class WebApiError extends Error {
    constructor(readonly status: number, message: string) {
        super(message);
    }
}

export let webUser: AuthUser | null = null;

export async function loadWebSession() {
    try {
        webUser = (await webApi<{ user: AuthUser }>("/api/auth/me")).user;
    } catch (error) {
        if (!(error instanceof WebApiError) || error.status !== 401) throw error;
        webUser = null;
    }
}
