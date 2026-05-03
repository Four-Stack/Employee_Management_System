const { z } = require("zod");

const createRateSchema = z.object({
  body: z.object({
    designationTitle: z.string().min(2).max(100),
    hourlyRate: z.coerce.number().nonnegative(),
    overtimeMultiplier: z.coerce.number().min(1).optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const createRecordSchema = z.object({
  body: z.object({
    employeeId: z.coerce.number().int().positive(),
    overtimeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    hoursWorked: z.coerce.number().nonnegative(),
    hourlyRate: z.coerce.number().nonnegative().optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const summarySchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    employeeId: z.coerce.number().int().positive().optional(),
  }),
});

const listRatesSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

module.exports = {
  createRateSchema,
  createRecordSchema,
  summarySchema,
  listRatesSchema,
};
