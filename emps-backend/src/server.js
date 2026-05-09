const app = require("./app");
const env = require("./config/env");
const { getPool, closePool } = require("./config/db");

const startServer = async () => {
  try {
    await getPool();
    const server = app.listen(env.port, () => {
      console.log(`\n🚀  EMPS API listening on port ${env.port}`);
      console.log(`   Health: http://localhost:${env.port}/api/health\n`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await closePool();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start server", error);
    process.exit(1);
  }
};

startServer();
