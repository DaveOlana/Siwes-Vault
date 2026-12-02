import { execSync } from "node:child_process";

const candidates = [
  process.env.POSTGRES_URL,
  process.env.DATABASE_URL,
  process.env.DATABASE_URL_POOLED,
];

const directUrl = candidates.find(
  (value) =>
    typeof value === "string" &&
    (value.startsWith("postgres://") || value.startsWith("postgresql://"))
);

if (directUrl) {
  console.log("[vercel-build] Syncing Prisma schema to Postgres...");
  execSync("npx prisma db push", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: directUrl,
    },
  });
} else {
  console.warn(
    "[vercel-build] No direct postgres:// URL found; skipping prisma db push."
  );
}

execSync("npm run build", { stdio: "inherit" });
