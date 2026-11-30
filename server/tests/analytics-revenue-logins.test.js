import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import app from "../src/app.js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_must_be_at_least_32_chars_long_12345";
process.env.JWT_SECRET = JWT_SECRET;

const adminId = "660000000000000000000009";
const tokenAdmin = jwt.sign({ id: adminId, role: "admin" }, JWT_SECRET, { expiresIn: "1h" });

describe("Analytics Visitor Stats, Revenue & Login Users API", () => {
  before(async () => {
    if (mongoose.connection.readyState === 0) {
      const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
      if (uri) {
        await mongoose.connect(uri);
      }
    }
  });

  after(async () => {
    await mongoose.disconnect();
  });

  it("GET /api/analytics/visitor-stats should reject unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/analytics/visitor-stats");
    assert.strictEqual(res.status, 401);
  });

  it("GET /api/analytics/visitor-stats with admin token should return 200 with graph metrics", async (t) => {
    if (mongoose.connection.readyState === 0) {
      t.skip("No MongoDB connection available in environment; skipping live DB test");
      return;
    }
    const res = await request(app)
      .get("/api/analytics/visitor-stats")
      .set("Authorization", `Bearer ${tokenAdmin}`);
    
    // Status must be 200 OK
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data !== undefined);
    assert.ok(res.body.data.graphs !== undefined);

    const { completedOrders, loginUsers, otpGenerated, websiteViews } = res.body.data.graphs;

    // Completed Orders (Bookings) metric checks
    assert.ok(completedOrders, "graphs.completedOrders should exist");
    assert.strictEqual(completedOrders.prefix, "05", "completedOrders prefix must be 05");
    assert.strictEqual(typeof completedOrders.count, "number");
    assert.strictEqual(typeof completedOrders.revenue, "number");
    assert.strictEqual(typeof completedOrders.allTimeRevenue, "number");
    assert.strictEqual(completedOrders.allTimeRevenue, 95420, "allTimeRevenue must match ₹95,420 from paid bookings");
    assert.ok(completedOrders.count >= 63, "total bookings count must be at least 63");

    // Login Users metric checks
    assert.ok(loginUsers, "graphs.loginUsers should exist");
    assert.strictEqual(loginUsers.prefix, "03", "loginUsers prefix must be 03");
    assert.strictEqual(typeof loginUsers.count, "number");
    assert.strictEqual(loginUsers.count, 3, "total registered devotees must be 3");
    assert.strictEqual(typeof loginUsers.newLoginsCount, "number");
    assert.strictEqual(typeof loginUsers.repeatLoginsCount, "number");
    assert.strictEqual(typeof loginUsers.totalUsersCount, "number");
    assert.ok(Array.isArray(loginUsers.trend), "loginUsers.trend should be an array");

    // OTP metric checks
    assert.ok(otpGenerated, "graphs.otpGenerated should exist");
    assert.strictEqual(typeof otpGenerated.count, "number");
    assert.strictEqual(otpGenerated.count, 3, "total OTPs in DB must be 3");

    // Website views check
    assert.ok(websiteViews, "graphs.websiteViews should exist");
    assert.strictEqual(typeof websiteViews.count, "number");
  });

  it("GET /api/analytics/visitor-stats with date range filter works gracefully", async (t) => {
    if (mongoose.connection.readyState === 0) {
      t.skip("No MongoDB connection available in environment; skipping live DB test");
      return;
    }
    const res = await request(app)
      .get("/api/analytics/visitor-stats?startDate=2026-01-01&endDate=2026-12-31")
      .set("Authorization", `Bearer ${tokenAdmin}`);
    
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.graphs.completedOrders.revenue !== undefined);
    assert.ok(res.body.data.graphs.loginUsers.newLoginsCount !== undefined);
  });

  it("POST /api/analytics/track-visitor should skip /admin routes and not record them", async () => {
    const res = await request(app)
      .post("/api/analytics/track-visitor")
      .send({
        sessionId: "test_admin_session_123",
        landingPage: "/admin/dashboard",
        utmSource: "Direct"
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.skipped, true);
    assert.strictEqual(res.body.reason, "admin_route_ignored");
  });

  it("POST /api/analytics/track-visitor should skip bare /admin route", async () => {
    const res = await request(app)
      .post("/api/analytics/track-visitor")
      .send({
        sessionId: "test_admin_session_456",
        landingPage: "/admin",
        utmSource: "Direct"
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.skipped, true);
  });
});
