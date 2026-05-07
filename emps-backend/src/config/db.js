const sql = require("mssql");
const env = require("./env");

let poolPromise;

const dbConfig = {
  server: env.db.server,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  port: env.db.port,
  options: {
    ...env.db.options,
    requestTimeout: 60000,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

const getPool = async () => {
  if (!poolPromise) {
    // Reset cached promise on failure so future retries can reconnect.
    poolPromise = new sql.ConnectionPool(dbConfig)
      .connect()
      .catch((error) => {
        poolPromise = null;
        throw error;
      });
  }
  return poolPromise;
};

const closePool = async () => {
  if (poolPromise) {
    try {
      const pool = await poolPromise;
      await pool.close();
    } catch (_error) {
      // If connection never opened successfully, nothing to close.
    }
    poolPromise = null;
  }
};

const buildRequest = async (inputs = [], transaction = null) => {
  const source = transaction || (await getPool());
  const request = source.request();
  // Set timeout directly on the request object for tedious
  if (request.setTimeout) {
    request.setTimeout(60000);
  }
  for (const input of inputs) {
    request.input(input.name, input.type, input.value);
  }
  return request;
};

const query = async ({ text, inputs = [], transaction = null }) => {
  const request = await buildRequest(inputs, transaction);
  return request.query(text);
};

const withTransaction = async (runner) => {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    const result = await runner(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

module.exports = {
  sql,
  getPool,
  closePool,
  query,
  withTransaction,
};
