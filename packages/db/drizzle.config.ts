import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "../../infra/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env["DATABASE_URL"] ??
      "postgresql://rlrc:rlrc_dev_password@localhost:5432/rlrc_dev",
  },
  strict: true,
  verbose: true,
});
