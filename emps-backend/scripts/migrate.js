const fs = require("fs");
const path = require("path");
const { getPool, closePool } = require("../src/config/db");

const runMigrations = async () => {
  const sqlFile = path.resolve(__dirname, "../src/db/sql/001_emps_all.sql");
  if (!fs.existsSync(sqlFile)) {
    throw new Error("Unified SQL file not found: src/db/sql/001_emps_all.sql");
  }

  const pool = await getPool();
  const sql = fs.readFileSync(sqlFile, "utf-8");
  console.log("Running migration: 001_emps_all.sql");
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  for (const [index, batch] of batches.entries()) {
    console.log(`Executing SQL batch ${index + 1}/${batches.length}`);
    await pool.request().batch(batch);
  }
  console.log("Migrations completed.");
};

runMigrations()
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
