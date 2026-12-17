import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isTokenExpired } from "@/lib/session";

export function proxy(request: NextRequest) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const hasSession = !!token && !isTokenExpired(token);
    const isLogin = request.nextUrl.pathname === "/login";

    if (!hasSession && !isLogin) {
        return NextResponse.redirect(new URL("/login", request.url))
    }
    if (hasSession && isLogin) {
        return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};