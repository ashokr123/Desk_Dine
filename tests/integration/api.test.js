process.env.MYSQL_HOST = "";
process.env.MYSQL_USER = "";
process.env.MYSQL_PASSWORD = "";
process.env.MYSQL_DATABASE = "";
process.env.SMTP_HOST = "";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";
process.env.SMTP_FROM = "";

const { once } = require("node:events");
const { app } = require("../../server");

describe("HTTP API", () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    server = app.listen(0);
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });

  async function get(path) {
    return fetch(`${baseUrl}${path}`);
  }

  async function post(path, body) {
    return fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  test("reports health and indicates that the database is not configured", async () => {
    const response = await get("/api/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      app: "Desk Dine",
      databaseConfigured: false,
    });
  });

  test.each([
    ["/api/auth/register", { firstName: "A", lastName: "B" }],
    ["/api/auth/login", { identifier: "user@example.com", password: "pass" }],
    ["/api/orders", {}],
  ])("returns service unavailable for %s without database configuration", async (path, body) => {
    const response = await post(path, body);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toHaveProperty("error");
  });

  test("returns service unavailable when receipt email is not configured", async () => {
    const response = await post("/api/receipts/email", {});

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toHaveProperty("error");
  });

  test("validates demo OTP requests and generates a six-digit code", async () => {
    const missingDestination = await post("/api/demo-otp", {});
    expect(missingDestination.status).toBe(400);

    const response = await post("/api/demo-otp", { destination: "user@example.com" });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      message: "Demo OTP generated.",
      demoOtp: expect.stringMatching(/^\d{6}$/),
      expiresInSeconds: 300,
    });
  });

  test("serves the application page", async () => {
    const response = await get("/");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/text\/html/);
    await expect(response.text()).resolves.toContain("Desk Dine");
  });
});
