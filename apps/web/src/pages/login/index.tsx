import { useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";

import { webApi, webUser } from "@/services/api/auth";

export default function LoginPage() {
    const [params] = useSearchParams();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const requested = params.get("redirect");
    const target = requested?.startsWith("/") && URL.canParse(requested, location.origin)
        ? new URL(requested, location.origin)
        : null;
    const redirect = target?.origin === location.origin && !target.pathname.startsWith("//") && !/^\/login\/?$/i.test(target.pathname)
        ? target.pathname + target.search + target.hash
        : "/";
    if (webUser) return <Navigate to={redirect} replace />;

    async function login(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setError("");
        setPending(true);
        try {
            await webApi("/api/auth/login", "POST", { username: String(data.get("username")).trim(), password: data.get("password") });
            location.replace(redirect);
        } catch (error) {
            setError(error instanceof Error ? error.message : "登录失败");
            setPending(false);
        }
    }

    return <main className="grid min-h-dvh place-items-center overflow-y-auto bg-background px-5 py-12 text-foreground">
        <section className="w-full max-w-sm rounded-2xl border border-border bg-card p-7 text-card-foreground sm:p-9">
            <div className="mb-7">
                <span className="mb-4 block size-8 bg-current" style={{ mask: "url(/logo.svg) center / contain no-repeat" }} aria-hidden />
                <h1 className="m-0 text-2xl font-semibold tracking-tight">登录无限画布</h1>
                <p className="mt-2 text-sm text-muted-foreground">请使用管理员分配的账号。</p>
            </div>
            <form className="grid gap-4" onSubmit={login}>
                <label className="grid gap-2 text-sm font-medium">用户名
                    <Input name="username" autoComplete="username" required />
                </label>
                <label className="grid gap-2 text-sm font-medium">密码
                    <Input name="password" type="password" autoComplete="current-password" required />
                </label>
                {error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : null}
                <Button type="submit" disabled={pending} className="mt-1 w-full">{pending ? "正在登录…" : "登录"}</Button>
            </form>
        </section>
    </main>;
}
