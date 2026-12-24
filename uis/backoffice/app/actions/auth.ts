"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/session";
import { createHash } from "node:crypto";

/** Estado que devuelve `login` al formulario: el error, el usuario escrito y, para la telemetría, el motivo y la huella del usuario. */
export type LoginState = {
  error?: string, 
  username?: string,
  reason?: "invalid_credentials" | "network_error", 
  usernameHash?: string,
};

/** Huella SHA-256 con sal del usuario escrito: agrupa intentos sin guardar quién es. */
const hashUsername = (username: string) =>
  createHash("sha256")
    .update(`${process.env.TELEMETRY_HASH_SALT}${username.trim().toLowerCase()}`)
    .digest("hex");

/**
 * Inicia sesión: valida las credenciales contra `POST /auth/login` de la API
 * y guarda el token en una cookie `httpOnly`.
 *
 * Es una Server Action pensada para `useActionState`. Si todo va bien,
 * redirige a `/`; si no, devuelve un mensaje genérico (sin detalles de la
 * API) para que el formulario lo muestre.
 *
 * @param _prev Estado de la ejecución anterior (no se usa).
 * @param formData Campos `username` y `password` del formulario.
 * @returns El estado con el error; no devuelve nada si el login es correcto.
 */
export async function login(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
    const username = formData.get("username")
    const password = formData.get("password")
    if (typeof username !== "string" || typeof password !== "string"){  
        return { error: "Credenciales inválidas" };
    }
    try {
        const response = await fetch(`${process.env.API_URL}/auth/login`, {
            method: "POST",
            headers:{ "Content-Type": "application/json"},
            body: JSON.stringify({username, password}),
            cache: "no-store"
        })
        if (response.status === 401) {
            return {
                error: "Credenciales inválidas",
                username,
                reason: "invalid_credentials",
                usernameHash: hashUsername(username),
            };
        }
        if (!response.ok) {
            return {
                error: "No se pudo iniciar sesión. Inténtalo nuevamente.",
                username,
                reason: "network_error",
                usernameHash: hashUsername(username),
            };
        }
        const { access_token: accessToken, expires_in: expiresIn } = await response.json();

        if (typeof accessToken !== "string" || typeof expiresIn !== "number") {
         return { error: "No se pudo iniciar sesión. Inténtalo nuevamente." };
        }
        ((await cookies()).set(SESSION_COOKIE, accessToken, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path:"/",
            // Un día más que el token, para que el proxy distinga una sesión caducada de una que nunca existió
            maxAge:expiresIn + 86_400
        }))
    } catch {
        return {
            error: "No se pudo iniciar sesión. Inténtalo nuevamente.",
            username,
            reason: "network_error",
            usernameHash: hashUsername(username),
        };
    }
    redirect("/")
}

/**
 * Cierra la sesión: borra la cookie y redirige a `/login`.
 *
 * El token sigue siendo válido en la API hasta que caduque (no hay revocación).
 */
export async function logout(){
    (await cookies()).delete(SESSION_COOKIE);
    redirect("/login");
}
