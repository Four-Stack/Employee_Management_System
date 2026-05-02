const sql = require('mssql');
const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

(async () => {
  const db = process.env.DB_NAME || 'EMPS';
  const escapedDb = db.replace(/'/g, "''");
  const bracketedDb = `[${db.replace(/]/g, ']]')}]`;

  const config = {
    server: process.env.DB_SERVER || 'localhost',
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || '',
    port: Number(process.env.DB_PORT || 1433),
    database: 'master',
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    },
  };

  const pool = await sql.connect(config);
  await pool.request().batch(`
    IF DB_ID(N'${escapedDb}') IS NOT NULL
    BEGIN
      ALTER DATABASE ${bracketedDb} SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
      DROP DATABASE ${bracketedDb};
    END;
    CREATE DATABASE ${bracketedDb};
  `);
  await pool.close();
  console.log(`Database reset complete: ${db}`);
})().catch(async (error) => {
  console.error('Reset failed:', error);
  process.exit(1);
});
