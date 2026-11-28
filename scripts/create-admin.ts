// Create or reset an owner account: `npm run create-admin -- you@example.com "Your Name"`
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

async function main() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || "").toLowerCase();
  const name = process.argv[3] || "Owner";
  if (!email) throw new Error("Pass an email address.");
  const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);
  await db.user.upsert({ where: { email }, update: { passwordHash, role: "OWNER", isActive: true }, create: { email, name, passwordHash, role: "OWNER" } });
  console.log(`Owner account ready: ${email}\nPassword: ${password}\nChange it after first login (Admin → Team).`);
}
main().finally(() => db.$disconnect());
