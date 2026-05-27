import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith("/dashboard");

      // if (isOnDashboard) {
      //   if (isLoggedIn) return true;
      //   return false; //redirect unauthenticated users to login page
      // } else if (isLoggedIn) {
      //   return Response.redirect(new URL("/dashboard", nextUrl));
      // }
      // return true;
      // ======================================================
      // refactor cause
      // Akses Dashboard & Sudah Login: Izinkan masuk (return true).
      // Akses Dashboard & Belum Login: Tolak akses/Arahkan ke login (return false).
      // Akses Publik (Bukan Dashboard) & Sudah Login: Arahkan paksa ke halaman dashboard (Response.redirect).
      // Akses Publik (Bukan Dashboard) & Belum Login: Izinkan akses (return true).
      // 1. tangani area terproteksi (Dashboard)
      if (isOnDashboard) {
        return isLoggedIn;
      }

      // 2. tangani user yang sudah login tapi berada di halaman publik (mis: /login atau /register)
      if (isLoggedIn) {
        return Response.redirect(new URL("/dashboard", nextUrl));
      }

      // 3. user bleum login dan berada di halaman publik
      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
