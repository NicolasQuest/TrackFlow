"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";


export default function LoginForm() {

    const [state, formAction, pending] = useActionState(login, undefined);

    return (
        <form
            action={formAction}
            className="flex w-full max-w-sm flex-col gap-4 rounded-lg border border-ink/10 bg-paper p-6 text-ink"
        >
            <h1 className="font-serif text-2xl text-ink">Iniciar sesión</h1>

            <div className="flex flex-col gap-1">
            <label htmlFor="username" className="text-sm text-ink/70">
                Usuario
            </label>
            <input
                id="username"
                name="username"
                defaultValue={state?.username}
                type="text"
                autoComplete="username"
                required
                maxLength={50}
                className="rounded border border-ink/20 bg-paper px-3 py-2 text-sm text-ink"
            />
            </div>

            <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-sm text-ink/70">
                Contraseña
            </label>
            <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="rounded border border-ink/20 bg-paper px-3 py-2 text-sm text-ink"
            />
            </div>

            {state?.error && (
            <p role="alert" className="text-sm text-ink/70">
                {state.error}
            </p>
            )}

            <button
            type="submit"
            disabled={pending}
            className="rounded bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-50"
            >
            {pending ? "Entrando…" : "Entrar"}
            </button>
        </form>
    );
}