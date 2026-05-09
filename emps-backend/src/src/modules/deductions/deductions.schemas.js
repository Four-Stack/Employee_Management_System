const { z } = require("zod");

const createSchema = z.object({
  body: z.object({
    employeeId: z.coerce.number().int().positive(),
    deductionTypeId: z.coerce.number().int().positive(),
    amount: z.coerce.number().nonnegative(),
    deductionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().max(500).optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const latePenaltySchema = z.object({
  body: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    amountPerLate: z.coerce.number().nonnegative().default(200),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const reportSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    employeeId: z.coerce.number().int().positive().optional(),
  }),
});

const waiveSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional().default({}),
});

module.exports = {
  createSchema,
  latePenaltySchema,
  reportSchema,
  waiveSchema,
};
