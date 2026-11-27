import { useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@infinite-canvas/plugin-sdk/ui/select";
import { toast } from "sonner";

import { webApi, webUser, type AuthUser, type UserRole } from "@/services/api/auth";

export default function AdminUsersPage() {
    const [users, setUsers] = useState<AuthUser[] | null>(null);
    const [loadError, setLoadError] = useState("");
    const [reload, setReload] = useState(0);
    const [editing, setEditing] = useState<AuthUser | "new" | null>(null);
    const [removing, setRemoving] = useState<AuthUser | null>(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const isAdmin = webUser?.role === "admin";

    useEffect(() => {
        if (!isAdmin) return;
        const controller = new AbortController();
        void webApi<{ users: AuthUser[] }>("/api/admin/users", "GET", undefined, controller.signal).then(
            ({ users }) => { if (!controller.signal.aborted) setUsers(users); },
            (error: Error) => { if (!controller.signal.aborted) setLoadError(error.message); },
        );
        return () => controller.abort();
    }, [isAdmin, reload]);

    if (!isAdmin) return <Navigate to="/" replace />;
    const selected = editing === "new" ? null : editing;
    const editingSelf = selected?.id === webUser?.id;

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const role = (editingSelf ? "admin" : data.get("role")) as UserRole;
        const displayName = String(data.get("displayName")).trim();
        const password = String(data.get("password") ?? "").trim();
        setError("");
        setPending(true);
        try {
            const { user } = selected
                ? await webApi<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(selected.id)}`, "PATCH", {
                    displayName, role, disabled: data.has("disabled"), ...(password ? { password } : {}),
                })
                : await webApi<{ user: AuthUser }>("/api/admin/users", "POST", { username: data.get("username"), displayName, role, password });
            setUsers((list) => selected ? (list ?? []).map((item) => item.id === user.id ? user : item) : [...(list ?? []), user]);
            setEditing(null);
            if (editingSelf) location.reload();
            else toast.success(selected ? "账号已更新" : "账号已创建");
        } catch (error) {
            setError(error instanceof Error ? error.message : "保存账号失败");
        } finally {
            setPending(false);
        }
    }

    async function remove(user: AuthUser) {
        setError("");
        setPending(true);
        try {
            await webApi(`/api/admin/users/${encodeURIComponent(user.id)}`, "DELETE");
            setUsers((list) => (list ?? []).filter((item) => item.id !== user.id));
            setRemoving(null);
            toast.success("账号已删除");
        } catch (error) {
            setError(error instanceof Error ? error.message : "删除账号失败");
        } finally {
            setPending(false);
        }
    }

    return <main className="h-full overflow-y-auto px-4 py-7 sm:px-8">
        <section className="mx-auto max-w-4xl">
            <header className="mb-5 flex items-center justify-between gap-3">
                <h1 className="m-0 text-xl font-semibold">账号管理</h1>
                <Button type="button" disabled={!users} onClick={() => { setError(""); setEditing("new"); }}><Plus aria-hidden />新增账号</Button>
            </header>
            {loadError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
                {loadError}
                <Button type="button" variant="outline" onClick={() => { setLoadError(""); setReload((value) => value + 1); }}>重试</Button>
            </div> : users ? <ul className="m-0 list-none divide-y divide-border rounded-xl border border-border p-0">
                {users.map((user) => <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                    <div className="min-w-28 flex-1">
                        <div className="break-all text-sm font-medium">{user.displayName}</div>
                        <div className="break-all text-xs text-muted-foreground">{user.username}{user.id === webUser?.id ? " · 当前账号" : ""}</div>
                    </div>
                    <span className="text-xs text-muted-foreground">{user.role === "admin" ? "管理员" : "普通用户"} · {user.disabled ? "已禁用" : "已启用"}</span>
                    <div className="flex gap-1">
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setError(""); setEditing(user); }}>编辑</Button>
                        {user.id !== webUser?.id ? <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => { setError(""); setRemoving(user); }}>删除</Button> : null}
                    </div>
                </li>)}
            </ul> : <p role="status" className="text-sm text-muted-foreground">正在加载账号…</p>}
        </section>

        <Dialog open={editing !== null} onOpenChange={(open) => { if (!open && !pending) setEditing(null); }}>
            <DialogContent className="workbench-dialog sm:max-w-md">
                <DialogTitle>{selected ? `编辑 ${selected.username}` : "新增账号"}</DialogTitle>
                <DialogDescription>{selected ? "更新账号信息、角色或登录状态。" : "为用户分配登录名、密码和角色。"}</DialogDescription>
                <form className="grid gap-3" onSubmit={save}>
                    {!selected ? <label className="grid gap-1.5 text-sm">用户名<Input name="username" autoComplete="off" required /></label> : null}
                    <label className="grid gap-1.5 text-sm">显示名称<Input name="displayName" defaultValue={selected?.displayName} /></label>
                    {!editingSelf ? <label className="grid gap-1.5 text-sm">角色
                        <Select name="role" defaultValue={selected?.role ?? "user"}>
                            <SelectTrigger aria-label="角色" className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent><SelectItem value="user">普通用户</SelectItem><SelectItem value="admin">管理员</SelectItem></SelectContent>
                        </Select>
                    </label> : null}
                    {!editingSelf ? <label className="grid gap-1.5 text-sm">{selected ? "重置密码（选填）" : "初始密码"}
                        <Input name="password" type="password" autoComplete="new-password" required={!selected} />
                    </label> : null}
                    {selected && !editingSelf ? <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="disabled" defaultChecked={selected.disabled} className="workbench-checkbox size-4" />禁用账号
                    </label> : null}
                    {error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : null}
                    <div className="mt-2 flex justify-end gap-2">
                        <Button type="button" variant="outline" disabled={pending} onClick={() => setEditing(null)}>取消</Button>
                        <Button type="submit" disabled={pending}>保存</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
        <Dialog open={removing !== null} onOpenChange={(open) => { if (!open && !pending) setRemoving(null); }}>
            <DialogContent className="workbench-dialog sm:max-w-sm">
                <DialogTitle>删除账号</DialogTitle>
                <DialogDescription>删除「{removing?.username}」后，该用户将无法再登录。</DialogDescription>
                {error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : null}
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" disabled={pending} onClick={() => setRemoving(null)}>取消</Button>
                    <Button type="button" variant="destructive" disabled={pending} onClick={() => { if (removing) void remove(removing); }}>确认删除</Button>
                </div>
            </DialogContent>
        </Dialog>
    </main>;
}
