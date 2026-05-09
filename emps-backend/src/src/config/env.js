const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 3000),
  db: {
  server: process.env.DB_SERVER || "AFRAZTALAT\\SQLEXPRESS",
    database: process.env.DB_NAME || "EMPS",
    user: process.env.DB_USER || "sa",
    password: process.env.DB_PASSWORD || "123456",
    port: Number(process.env.DB_PORT || 1433),
    options: {
      encrypt: process.env.DB_ENCRYPT === "true",
      trustServerCertificate:
        process.env.DB_TRUST_SERVER_CERTIFICATE !== "false",
    },
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || "change-me-access-secret",
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || "change-me-refresh-secret",
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
};

module.exports = env;
