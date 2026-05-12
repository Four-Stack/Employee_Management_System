const { z } = require("zod");

const idParams = z.object({
  id: z.coerce.number().int().positive(),
});

const createSchema = z.object({
  body: z.object({
    leaveName: z.string().min(2).max(50),
    maxDays: z.coerce.number().int().min(0),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const updateSchema = z.object({
  body: z.object({
    leaveName: z.string().min(2).max(50).optional(),
    maxDays: z.coerce.number().int().min(0).optional(),
  }),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const listSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});
const deleteSchema = z.object({
  body: z.object({}).optional().default({}),
  params: idParams,
  query: z.object({}).optional().default({}),
});
module.exports = {
  createSchema,
  updateSchema,
  listSchema,
  deleteSchema,
};
