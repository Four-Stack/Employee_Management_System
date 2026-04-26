const fs = require("fs");
const path = require("path");
const { getPool, closePool } = require("../src/config/db");

const runMigrations = async () => {
  const sqlDir = path.resolve(__dirname, "../src/db/sql");
  const files = fs
    .readdirSync(sqlDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("No SQL migration files found.");
    return;
  }

  const pool = await getPool();
  for (const file of files) {
    const filePath = path.join(sqlDir, file);
    const sql = fs.readFileSync(filePath, "utf-8");
    console.log(`Running migration: ${file}`);
    await pool.request().batch(sql);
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
