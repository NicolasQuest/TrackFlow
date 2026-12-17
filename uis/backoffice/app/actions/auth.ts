"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/session";

type LoginState = { error?: string, username?: string};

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
        if (!response.ok) {
            return { error: "Credenciales inválidas", username }
        }
        const {access_token, expires_in} = await response.json();

        if (typeof access_token !== "string" || typeof expires_in !== "number") {
         return { error: "No se pudo iniciar sesión. Inténtalo nuevamente." };
        }
        ((await cookies()).set(SESSION_COOKIE, access_token, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path:"/",
            maxAge:expires_in
        }))
    } catch {
        return { error: "No se pudo iniciar sesión. Inténtalo nuevamente." }
    }
    redirect("/")
}

export async function logout(){
    (await cookies()).delete(SESSION_COOKIE);
    redirect("/login");
}