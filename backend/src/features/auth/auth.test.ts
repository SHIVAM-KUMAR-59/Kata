import request from "supertest";
import { beforeEach, afterAll, describe, expect, it } from "vitest";
import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { resetDb } from "../../test/db.js";

const validUser = {
  name: "Asha Rao",
  email: "asha@example.com",
  password: "Password123",
};

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("POST /api/auth/register", () => {
  it("creates a user and never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/register").send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: validUser.name, email: validUser.email, role: "USER" });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
  });

  it("stores a hashed password, not the plain text", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const stored = await prisma.user.findUnique({ where: { email: validUser.email } });

    expect(stored?.passwordHash).toBeTruthy();
    expect(stored?.passwordHash).not.toBe(validUser.password);
  });

  it("ignores a role sent in the body (no self-promotion to admin)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, role: "ADMIN" });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("USER");
  });

  it("rejects a duplicate email with 409", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app).post("/api/auth/register").send(validUser);

    expect(res.status).toBe(409);
  });

  it("treats emails case-insensitively", async () => {
    await request(app).post("/api/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, email: "ASHA@example.com" });

    expect(res.status).toBe(409);
  });

  it.each([
    ["invalid email", { ...validUser, email: "not-an-email" }],
    ["short password", { ...validUser, password: "short" }],
    ["missing name", { email: validUser.email, password: validUser.password }],
  ])("rejects %s with 400", async (_label, body) => {
    const res = await request(app).post("/api/auth/register").send(body);

    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(validUser);
  });

  it("returns a JWT and the user for valid credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user.email).toBe(validUser.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("rejects a wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "WrongPassword1" });

    expect(res.status).toBe(401);
  });

  it("rejects an unknown email with the same 401 and message (no user enumeration)", async () => {
    const wrongPass = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "WrongPassword1" });
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "Password123" });

    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrongPass.body);
  });

  it("rejects a missing body with 400", async () => {
    const res = await request(app).post("/api/auth/login").send({});

    expect(res.status).toBe(400);
  });
});
