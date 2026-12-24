import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isTokenExpired } from "@/lib/session";

/**
 * Comprobación optimista de sesión antes de servir una página del backoffice.
 *
 * Sin cookie de sesión (o con el token caducado) redirige a `/login`; con
 * sesión válida, redirige de `/login` a `/`. No valida la firma del token (el
 * proxy no tiene `JWT_SECRET`): eso lo hace la API, y ante un 401 `apiGet`
 * redirige a `/login`.
 *
 * Al mandar a `/login` añade `reason` a la URL, para que el formulario registre
 * `session_expired`. Con `reason=token_invalid` borra la cookie y deja pasar: la
 * API ya rechazó ese token, y devolverlo a `/` crearía un bucle.
 *
 * @param request Petición entrante.
 * @returns Una redirección o `NextResponse.next()` para dejarla pasar.
 */
export function proxy(request: NextRequest) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const hasSession = !!token && !isTokenExpired(token);
    const isLogin = request.nextUrl.pathname === "/login";

    if (!hasSession && !isLogin) {
        const url = new URL("/login", request.url);
        url.searchParams.set("reason", token ? "token_expired" : "cookie_missing");
        return NextResponse.redirect(url);
    }
    if (hasSession && isLogin) {
        if (request.nextUrl.searchParams.get("reason") === "token_invalid") {
            const response = NextResponse.next();
            response.cookies.delete(SESSION_COOKIE);
            return response;
        }
        return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
}

/** Rutas donde se ejecuta el proxy: todas salvo assets y archivos estáticos. */
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
