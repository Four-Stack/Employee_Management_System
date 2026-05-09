const { z } = require("zod");

const EMPLOYMENT_STATUSES = ["Active", "On Leave", "Resigned"];

const idParams = z.object({
  id: z.coerce.number().int().positive(),
});

const createSchema = z.object({
  body: z.object({
    fullName: z.string().min(2).max(100),
    cnic: z.string().regex(/^\d{5}-\d{7}-\d{1}$/, "CNIC must be in format 00000-0000000-0"),
    departmentId: z.coerce.number().int().positive(),
    designation: z.string().min(2).max(100),
    contactNumber: z.string().regex(/^0\d{3}-\d{7}$/, "Contact number must be in format 0300-0000000"),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES),
    joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const updateSchema = z.object({
  body: z.object({
    fullName: z.string().min(2).max(100).optional(),
    cnic: z.string().regex(/^\d{5}-\d{7}-\d{1}$/, "CNIC must be in format 00000-0000000-0").optional(),
    departmentId: z.coerce.number().int().positive().optional(),
    designation: z.string().min(2).max(100).optional(),
    contactNumber: z.string().regex(/^0\d{3}-\d{7}$/, "Contact number must be in format 0300-0000000").optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
    joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const listSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z
    .object({
      status: z.enum(EMPLOYMENT_STATUSES).optional(),
      search: z.string().optional(),
      includeDeleted: z.coerce.boolean().optional(),
    })
    .optional()
    .default({}),
});

const deleteSchema = z.object({
  body: z.object({}).optional().default({}),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const statusSchema = z.object({
  body: z.object({
    employmentStatus: z.enum(EMPLOYMENT_STATUSES),
  }),
  params: idParams,
  query: z.object({}).optional().default({}),
});

const historySchema = z.object({
  body: z.object({}).optional().default({}),
  params: idParams,
  query: z.object({}).optional().default({}),
});

module.exports = {
  EMPLOYMENT_STATUSES,
  createSchema,
  updateSchema,
  listSchema,
  deleteSchema,
  statusSchema,
  historySchema,
};
