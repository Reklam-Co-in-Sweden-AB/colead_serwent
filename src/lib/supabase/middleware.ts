import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// Publika vägar som kunderna använder i det inbäddade skjemaet. De behöver
// ingen inloggning, så vi hoppar över getUser() (ett anrop till Supabase Auth
// per förfrågan för inloggade besökare).
const PUBLIC_FORM_PATHS = [
  "/embed",
  "/api/embed",
  "/api/address",
  "/api/orders/submit",
  "/api/tracking",
]

export async function updateSession(request: NextRequest) {
  if (PUBLIC_FORM_PATHS.some((p) => request.nextUrl.pathname.startsWith(p))) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Public paths — no auth required
  const isPublic = pathname === "/" || pathname === "/login" || pathname.startsWith("/api/") || pathname.startsWith("/embed")

  // Redirect authenticated users away from login
  if (pathname === "/login" && user) {
    const url = request.nextUrl.clone()
    url.pathname = "/admin"
    return NextResponse.redirect(url)
  }

  // Protect admin (and all subroutes) — redirect to login if not authenticated
  if (pathname.startsWith("/admin") && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  // All other non-public paths require auth
  if (!isPublic && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
