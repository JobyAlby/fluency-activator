import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { expo } from "@better-auth/expo";
import { db } from "./db.mjs";

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const requireEmailVerification = process.env.REQUIRE_EMAIL_VERIFICATION === "1";

const trustedOrigins = [
  "fluency-activator://",
  "exp://",
  "http://127.0.0.1:3000",
  "http://localhost:3000",
  ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
];

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  secret: process.env.BETTER_AUTH_SECRET || "dev-only-secret-change-in-production-32chars",
  baseURL: process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000",
  trustedOrigins,
  plugins: [expo()],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification,
    async sendResetPassword({ user, url }) {
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] Password reset requested for ${user.email}: ${url}`);
      }
    },
  },
  emailVerification: {
    sendOnSignUp: false,
    async sendVerificationEmail({ user, url }) {
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] Email verification for ${user.email}: ${url}`);
      }
    },
  },
  ...(googleEnabled
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "STUDENT",
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "ACTIVE",
        input: false,
      },
    },
  },
});

export const isGoogleOAuthConfigured = () => googleEnabled;
