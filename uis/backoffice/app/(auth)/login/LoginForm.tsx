"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";


/**
 * Formulario de inicio de sesión.
 *
 * Es un Client Component porque usa `useActionState`: envía los campos a la
 * Server Action `login`, deshabilita el botón mientras se envía y muestra el
 * error devuelto, conservando el usuario escrito.
 */
export default function LoginForm() {

    const [state, formAction, pending] = useActionState(login, undefined);

    return (
        <form
            action={formAction}
            className="flex w-full max-w-sm flex-col gap-6 rounded-lg border border-ink/10 bg-paper p-8 text-ink"
        >
            <h1 className="mb-2 font-serif text-3xl text-ink">Iniciar sesión</h1>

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
                className="rounded border border-ink/20 bg-paper px-4 py-3 text-base text-ink"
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
                maxLength={128}
                autoComplete="current-password"
                required
                className="rounded border border-ink/20 bg-paper px-4 py-3 text-base text-ink"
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
            className="mt-2 cursor-pointer rounded bg-accent px-4 py-3 text-base font-medium text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
            {pending ? "Entrando…" : "Entrar"}
            </button>
        </form>
    );
}