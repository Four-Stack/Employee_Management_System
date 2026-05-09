const { z } = require("zod");

const LEAVE_STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];

const requestSchema = z.object({
  body: z.object({
    employeeId: z.coerce.number().int().positive().optional(),
    leaveTypeId: z.coerce.number().int().positive(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().max(500).optional(),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const decisionSchema = z.object({
  body: z.object({
    leaveStatus: z.enum(LEAVE_STATUSES),
    comment: z.string().max(500).optional(),
  }),
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  query: z.object({}).optional().default({}),
});

const balanceSchema = z.object({
  body: z.object({}).optional().default({}),
  params: z.object({}).optional().default({}),
  query: z.object({
    employeeId: z.coerce.number().int().positive().optional(),
  }),
});

module.exports = {
  LEAVE_STATUSES,
  requestSchema,
  decisionSchema,
  balanceSchema,
};
