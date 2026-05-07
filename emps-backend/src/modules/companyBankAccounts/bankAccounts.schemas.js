const { z } = require("zod");

const getAccountsSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const getAccountByIdSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional().default({}),
});

const updateBalanceSchema = z.object({
  body: z.object({
    amount: z.coerce.number().nonnegative(),
    operation: z.enum(["add", "deduct"]),
  }),
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional().default({}),
});

module.exports = {
  getAccountsSchema,
  getAccountByIdSchema,
  updateBalanceSchema,
};
