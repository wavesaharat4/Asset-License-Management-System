import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Error: DATABASE_URL environment variable is not set.");
    process.exit(1);
  }

  const schemaPath = path.resolve(process.cwd(), "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf-8");

  const useSsl =
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("sslmode=require");
  const pool = new Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });

  try {
    console.log("Initializing PostgreSQL schema from db/schema.sql...");
    await pool.query(sql);
    console.log("Schema initialized successfully (9 tables ready).");
  } catch (err) {
    console.error("Failed to initialize schema:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
