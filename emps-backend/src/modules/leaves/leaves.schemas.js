const { z } = require("zod");

const requestSchema = z.object({
  body: z.object({
    employeeId: z.coerce.number().optional(),
    leaveTypeId: z.coerce.number(),
    startDate: z.string(),
    endDate: z.string(),
    reason: z.string().optional(),
  }),
});

const decisionSchema = z.object({
  params: z.object({
    id: z.coerce.number(),
  }),
  body: z.object({
    leaveStatus: z.enum(["Pending", "Approved", "Rejected", "Cancelled"]),
    comment: z.string().optional(),
  }),
});

const balanceSchema = z.object({
  query: z.object({
    employeeId: z.coerce.number().optional(),
  }),
});

module.exports = {
  requestSchema,
  decisionSchema,
  balanceSchema,
};