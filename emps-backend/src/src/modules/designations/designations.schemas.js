const { z } = require("zod");

const idParams = z.object({
  id: z.coerce.number().int().positive(),
});

const createSchema = z.object({
  body: z.object({
    designationTitle: z.string().min(2).max(100),
    basicSalary: z.coerce.number().nonnegative(),
    departmentId: z.coerce.number().int().positive(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const updateSchema = z.object({
  body: z.object({
    designationTitle: z.string().min(2).max(100).optional(),
    basicSalary: z.coerce.number().nonnegative().optional(),
    departmentId: z.coerce.number().int().positive().optional(),
  }),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const deleteSchema = z.object({
  body: z.object({}).optional().default({}),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const listSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

module.exports = {
  createSchema,
  updateSchema,
  deleteSchema,
  listSchema,
};
