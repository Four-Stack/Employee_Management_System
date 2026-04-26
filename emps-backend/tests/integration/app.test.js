const request = require("supertest");
const app = require("../../src/app");

describe("app integration", () => {
  it("serves api metadata on /", async () => {
    const response = await request(app).get("/");
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.name).toBe("EMPS API");
  });

  it("serves health endpoint", async () => {
    const response = await request(app).get("/api/health");
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("healthy");
  });
});
