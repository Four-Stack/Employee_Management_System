const { z } = require("zod");

const calculateSchema = z.object({
  body: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    employeeId: z.coerce.number().int().positive().optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const processSchema = z.object({
  body: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    bankAccountId: z.coerce.number().int().positive().optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const historySchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    employeeId: z.coerce.number().int().positive().optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).optional(),
  }),
});

const payslipSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({
    employeeId: z.coerce.number().int().positive(),
    year: z.coerce.number().int().min(2000),
    month: z.coerce.number().int().min(1).max(12),
  }),
  query: z.object({}).optional().default({}),
});

module.exports = {
  calculateSchema,
  processSchema,
  historySchema,
  payslipSchema,
};
