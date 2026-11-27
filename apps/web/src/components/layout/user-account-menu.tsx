import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { LogOut, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@infinite-canvas/plugin-sdk/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@infinite-canvas/plugin-sdk/ui/dialog";
import { Input } from "@infinite-canvas/plugin-sdk/ui/input";

import { webApi, webUser } from "@/services/api/auth";

export function UserAccountMenu() {
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    if (!webUser) return null;

    async function changePassword(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        if (data.get("newPassword") !== data.get("confirmPassword")) {
            setError("两次输入的新密码不一致");
            return;
        }
        setError("");
        setPending(true);
        try {
            await webApi("/api/auth/password", "PUT", {
                currentPassword: data.get("currentPassword"),
                newPassword: data.get("newPassword"),
            });
            setOpen(false);
            toast.success("密码已更新");
        } catch (error) {
            setError(error instanceof Error ? error.message : "修改密码失败");
        } finally {
            setPending(false);
        }
    }

    async function logout() {
        setError("");
        setPending(true);
        try {
            await webApi("/api/auth/logout", "POST");
            location.replace("/login");
        } catch (error) {
            setError(error instanceof Error ? error.message : "退出登录失败");
            setPending(false);
        }
    }

    return <Dialog open={open} onOpenChange={(next) => {
        if (pending) return;
        setError("");
        setOpen(next);
    }}>
        <DialogTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" className="size-7" title={webUser.displayName} aria-label="我的账号">
                <UserRound aria-hidden className="size-4" />
            </Button>
        </DialogTrigger>
        <DialogContent className="workbench-dialog sm:max-w-sm">
            <div className="pr-8">
                <DialogTitle>我的账号</DialogTitle>
                <DialogDescription>{webUser.displayName} · {webUser.role === "admin" ? "管理员" : "普通用户"}</DialogDescription>
            </div>
            <form className="grid gap-3" onSubmit={changePassword}>
                <label className="grid gap-1.5 text-sm">当前密码<Input name="currentPassword" type="password" autoComplete="current-password" required /></label>
                <label className="grid gap-1.5 text-sm">新密码<Input name="newPassword" type="password" autoComplete="new-password" required /></label>
                <label className="grid gap-1.5 text-sm">确认新密码<Input name="confirmPassword" type="password" autoComplete="new-password" required /></label>
                {error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : null}
                <Button type="submit" disabled={pending}>修改密码</Button>
            </form>
            <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
                {webUser.role === "admin" ? <DialogClose asChild>
                    <Button asChild variant="ghost"><Link to="/admin/users"><Users aria-hidden />账号管理</Link></Button>
                </DialogClose> : null}
                <Button type="button" variant="ghost" className="ml-auto" disabled={pending} onClick={logout}><LogOut aria-hidden />退出登录</Button>
            </div>
        </DialogContent>
    </Dialog>;
}
