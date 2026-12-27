import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const email = (process.env.ADMIN_EMAIL || process.argv[2] || "").trim().toLowerCase();
const password = (process.env.ADMIN_PASSWORD || process.argv[3] || "").trim();
const name = process.env.ADMIN_NAME || process.argv[4] || "Match Admin";

if (!email || !password || password.length < 8) {
  console.error(
    "Usage: ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=StrongPass! npm run admin:bootstrap\n" +
      "Password must be at least 8 characters."
  );
  process.exit(1);
}

const prisma = new PrismaClient();

async function run() {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, name, passwordHash, role: "admin" },
    update: { passwordHash, role: "admin", name },
  });
  await prisma.userStatistics.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  });
  console.log(`Admin provisioned successfully: ${user.email} (id=${user.id})`);
}

run()
  .catch((err) => {
    console.error("Admin bootstrap failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
