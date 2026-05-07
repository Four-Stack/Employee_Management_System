const { z } = require("zod");

const createRequestSchema = z.object({
  body: z.object({
    amount: z.coerce.number().positive(),
    reason: z.string().min(10).max(500),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const getRequestsSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
  }),
});

const processRequestSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional().default({}),
});

module.exports = {
  createRequestSchema,
  getRequestsSchema,
  processRequestSchema,
};
