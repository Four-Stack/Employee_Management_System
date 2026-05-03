const { getPool, closePool, sql } = require("../src/config/db");
const { hashPassword } = require("../src/utils/password");

const ensureAdminUser = async () => {
  const pool = await getPool();
  const adminExistsResult = await pool.request().query(`
    SELECT UserID FROM Users WHERE Username = 'admin'
  `);

  if (adminExistsResult.recordset.length > 0) {
    console.log("Admin user already exists.");
    return;
  }

  const passwordHash = await hashPassword("Admin@123");
  await pool
    .request()
    .input("username", sql.VarChar(50), "admin")
    .input("passwordHash", sql.VarChar(255), passwordHash)
    .query(`
      INSERT INTO Users (EmployeeID, Username, PasswordHash, UserRole, IsActive)
      VALUES (NULL, @username, @passwordHash, 'Admin', 1)
    `);

  console.log("Seeded admin user: admin / Admin@123");
};

ensureAdminUser()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
