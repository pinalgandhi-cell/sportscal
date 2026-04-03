import { PrismaAdapter } from "@auth/prisma-adapter";
import type { DefaultSession } from "next-auth";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      familyId?: string;
      familyRole?: "admin" | "viewer";
    };
  }

  interface User {
    familyId?: string;
    familyRole?: "admin" | "viewer";
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/",
  },
  providers: [
    Credentials({
      credentials: {
        email: {
          label: "Email",
          type: "email",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },
      authorize: async (rawCredentials) => {
        const parsed = credentialsSchema.safeParse(rawCredentials);

        if (!parsed.success) {
          return null;
        }

        const user = await db.user.findUnique({
          where: {
            email: parsed.data.email,
          },
          include: {
            memberships: true,
          },
        });

        if (!user?.passwordHash) {
          return null;
        }

        const isValid = await verifyPassword(parsed.data.password, user.passwordHash);

        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          familyId: user.memberships[0]?.familyId,
          familyRole: user.memberships[0]?.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      const mutableToken = token as typeof token & {
        familyId?: string;
        familyRole?: "admin" | "viewer";
      };

      if (user) {
        mutableToken.familyId = user.familyId;
        mutableToken.familyRole = user.familyRole;
      }

      return mutableToken;
    },
    session: async ({ session, token }) => {
      const sessionToken = token as typeof token & {
        familyId?: string;
        familyRole?: "admin" | "viewer";
      };

      if (session.user) {
        session.user.id = sessionToken.sub ?? "";
        session.user.familyId =
          typeof sessionToken.familyId === "string"
            ? sessionToken.familyId
            : undefined;
        session.user.familyRole =
          sessionToken.familyRole === "admin" ||
          sessionToken.familyRole === "viewer"
            ? sessionToken.familyRole
            : undefined;
      }

      return session;
    },
  },
});
