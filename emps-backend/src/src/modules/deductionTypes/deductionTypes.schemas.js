const { z } = require("zod");

const createSchema = z.object({
  body: z.object({
    typeName: z.string().min(2).max(50),
    isActive: z.boolean().optional().default(true),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const listSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    includeInactive: z.coerce.boolean().optional(),
  }),
});

module.exports = {
  createSchema,
  listSchema,
};
