import { auth } from "../lib/auth.mjs";
import { db } from "../lib/db.mjs";

const email = (process.env.ADMIN_EMAIL || process.argv[2] || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || process.argv[3] || "";
const name = process.env.ADMIN_NAME || "Fluency Admin";

if (!email || password.length < 8) {
  console.error("Provide ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in .env or as CLI arguments.");
  process.exit(1);
}

try {
  let user = await db.user.findUnique({ where: { email } });
  if (!user) {
    await auth.api.signUpEmail({
      body: { email, password, name },
    });
    user = await db.user.findUnique({ where: { email } });
  }

  if (!user) {
    throw new Error("Could not create admin user.");
  }

  await db.user.update({
    where: { id: user.id },
    data: { role: "ADMIN", status: "ACTIVE", emailVerified: true },
  });

  console.log(`Admin account ready: ${email}`);
} catch (error) {
  console.error("Bootstrap failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
