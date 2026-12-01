import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { accountReady } from "@/server/config";
import { database } from "@/server/db";
import { clientKey, limit, verifyPassword } from "@/server/security";

const credentials = z.object({ email: z.email().max(254), password: z.string().min(1).max(128) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 86400 * 7 },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(input, request) {
        if (!accountReady()) return null;
        const parsed = credentials.safeParse(input);
        if (!parsed.success) return null;
        const email = parsed.data.email.trim().toLowerCase();
        await limit(`login:ip:${clientKey(request.headers)}`, 90, 900);
        await limit(`login:email:${email}`, 12, 900);
        const user = await database().user.findUnique({ where: { email } });
        if (!(await verifyPassword(parsed.data.password, user?.passwordHash)) || !user) return null;
        return { id: user.id, name: user.name, email: user.email, image: user.image, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.sessionVersion = user.sessionVersion;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.sessionVersion = typeof token.sessionVersion === "number" ? token.sessionVersion : -1;
      }
      return session;
    },
  },
});

declare module "next-auth" {
  interface User { sessionVersion?: number }
  interface Session { user: import("next-auth").DefaultSession["user"] & { id: string; sessionVersion: number } }
}
