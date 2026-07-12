import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const BCRYPT_COST = 12;

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || "admin@example.com";

  const isProd = process.env.NODE_ENV === "production";
  const envPassword = process.env.SEED_ADMIN_PASSWORD;
  if (isProd && !envPassword) {
    throw new Error(
      "SEED_ADMIN_PASSWORD wajib diset saat NODE_ENV=production (tidak ada default)."
    );
  }
  // Default hanya untuk pengembangan lokal.
  const password = envPassword || "Admin123!";
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: { email, passwordHash, role: "admin" },
    });
    console.log(`Seeded admin: ${email}`);
  } else {
    console.log("Admin already exists, skipping");
  }
}

main().finally(() => prisma.$disconnect());
