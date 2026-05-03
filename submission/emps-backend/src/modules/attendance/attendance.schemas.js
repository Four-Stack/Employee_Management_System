const { z } = require("zod");

const STATUS = ["Present", "Absent", "Late", "Leave"];

const markSchema = z.object({
  body: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    overwrite: z.boolean().optional().default(false),
    entries: z.array(
      z.object({
        employeeId: z.coerce.number().int().positive(),
        status: z.enum(STATUS),
      })
    ),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const historySchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    employeeId: z.coerce.number().int().positive().optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
});

const monthlySummarySchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
  }),
});

const workingDaysSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000),
    employeeId: z.coerce.number().int().positive().optional(),
  }),
});

module.exports = {
  markSchema,
  historySchema,
  monthlySummarySchema,
  workingDaysSchema,
};
