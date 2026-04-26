const { z } = require("zod");

const loginSchema = z.object({
  body: z.object({
    username: z.string().min(3).max(50),
    password: z.string().min(6).max(100),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(20),
  }),
  params: z.object({}).optional().default({}),
  query: z.object({}).optional().default({}),
});

const logoutSchema = refreshSchema;

module.exports = {
  loginSchema,
  refreshSchema,
  logoutSchema,
};
