const sql = require("mssql");
const env = require("./env");

let poolPromise;

const dbConfig = {
  server: env.db.server,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  port: env.db.port,
  options: env.db.options,
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

const getPool = async () => {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(dbConfig).connect();
  }
  return poolPromise;
};

const closePool = async () => {
  if (poolPromise) {
    const pool = await poolPromise;
    await pool.close();
    poolPromise = null;
  }
};

const buildRequest = async (inputs = [], transaction = null) => {
  const source = transaction || (await getPool());
  const request = source.request();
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
