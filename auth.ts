import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import Credentials from "next-auth/providers/credentials";
import * as z from "zod";
import type { User } from "./app/lib/definitions";
import postgres from "postgres";
import bcrypt from "bcryptjs";

const sql = postgres(process.env.POSTGRES_FSS_POSTGRES_URL!, {
  ssl: process.env.NODE_ENV === "production" ? "require" : false,
});

const getUser = async (email: string): Promise<User | undefined> => {
  try {
    const user = await sql<User[]>`SELECT * FROM users WHERE email=${email}`;
    return user[0];
  } catch (error) {
    console.error("Failed to fetch user: ", error);
    throw new Error("failed to fetch user");
  }
};

export const { auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsedCredentials = z
          .object({
            email: z.string().email(),
            password: z.string().min(6),
          })
          .safeParse(credentials);

        // if (parsedCredentials.success) {
        //   const { email, password } = parsedCredentials.data;
        //   const user = await getUser(email);
        //   if (!user) return null;
        //   const passwordMatch = await bcrypt.compare(password, user.password);
        //   if (passwordMatch) return user;
        // }

        // console.log("invalid credentials");
        // return null;

        // refactor
        // 1. guard clause: jika format input tidak valid
        if (!parsedCredentials.success) {
          console.log(
            "invalid credentials: validation failed",
            parsedCredentials.error,
          );
          return null;
        }

        const { email, password } = parsedCredentials.data;
        const user = await getUser(email);

        // 2. guard clause: jika email tidak ditemukan
        if (!user) {
          console.log("Invalid credentials: user not found");
          return null;
        }

        // 3. guard clause: jika password tidak cocok;
        const passwordMatch = await bcrypt.compare(password, user.password);
        if (!passwordMatch) {
          console.log("Invalid credentials: password mismatch");
          return null;
        }

        // 4. happy path: semua pengecekan lolos
        return user;
      },
    }),
  ],
});
