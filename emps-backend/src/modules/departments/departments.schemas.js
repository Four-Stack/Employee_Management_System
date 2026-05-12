const { z } = require("zod");

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const createSchema = z.object({
  body: z.object({
    departmentName: z.string().min(2).max(50),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const updateSchema = z.object({
  body: z.object({
    departmentName: z.string().min(2).max(50),
  }),
  params: paramsSchema,
  query: z.object({}).optional().default({}),
});

const listSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({ includeInactive: z.coerce.boolean().optional() })
    .optional()
    .default({}),
});

module.exports = {
  createSchema,
  updateSchema,
  listSchema,
  paramsSchema,
};