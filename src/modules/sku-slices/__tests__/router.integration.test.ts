import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RoleType } from "../../../constants/roles.js";
import "../../../test/setup.js";
import app from "../../../test/utils/testApp.js";
import { ApiTask } from "../../apitasks/models/ApiTask.js";
import {
  resetApiTaskQueueForTests,
  setApiTaskExecutor,
} from "../../apitasks/utils/apiTaskQueue.js";
import { Sku } from "../../skus/models/Sku.js";
import { seedSkuSliceMonthDay } from "../utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../models/SkuSliceMonth.js";

const createAuthHeader = (role: RoleType = RoleType.ADMIN) => {
  const secret = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-only";
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role }, secret, {
    expiresIn: "1h",
  });
  return { Authorization: `Bearer ${token}` };
};

describe("Sku-slices router integration", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  describe("auth guards", () => {
    it("GET /api/sku-slices returns 401 without token", async () => {
      await request(app)
        .get("/api/sku-slices")
        .query({ konkName: "air", date: "2026-06-01" })
        .expect(401);
    });

    it("GET /api/sku-slices/sku/:skuId/pack-flips returns 401 without token", async () => {
      await request(app).get("/api/sku-slices/sku/507f1f77bcf86cd799439011/pack-flips").expect(401);
    });

    it("POST /api/sku-slices/sku/:skuId/correct-pack-flip returns 401 without token", async () => {
      await request(app)
        .post("/api/sku-slices/sku/507f1f77bcf86cd799439011/correct-pack-flip")
        .send({ anchorDates: ["2026-12-20"] })
        .expect(401);
    });

    it("GET /api/sku-slices/pack-flips returns 401 without token", async () => {
      await request(app)
        .get("/api/sku-slices/pack-flips")
        .query({
          konkName: "perfect",
          dateFrom: "2026-09-01",
          dateTo: "2026-09-15",
        })
        .expect(401);
    });

    it("GET /api/sku-slices returns 403 for USER role", async () => {
      await request(app)
        .get("/api/sku-slices")
        .set(createAuthHeader(RoleType.USER))
        .query({ konkName: "air", date: "2026-06-01" })
        .expect(403);
    });

    it("PATCH /api/sku-slices/sku/:skuId returns 401 without token", async () => {
      await request(app)
        .patch("/api/sku-slices/sku/507f1f77bcf86cd799439011")
        .send({ date: "2026-09-20", stock: 3, price: 110 })
        .expect(401);
    });

    it("PATCH /api/sku-slices/sku/:skuId returns 403 for USER role", async () => {
      await request(app)
        .patch("/api/sku-slices/sku/507f1f77bcf86cd799439011")
        .set(createAuthHeader(RoleType.USER))
        .send({ date: "2026-09-20", stock: 3, price: 110 })
        .expect(403);
    });

    it("POST /api/sku-slices/skugr/:skugrId/run-today returns 401 without token", async () => {
      await request(app)
        .post("/api/sku-slices/skugr/507f1f77bcf86cd799439011/run-today")
        .expect(401);
    });

    it("POST /api/sku-slices/skugr/:skugrId/run-today returns 403 for USER role", async () => {
      await request(app)
        .post("/api/sku-slices/skugr/507f1f77bcf86cd799439011/run-today")
        .set(createAuthHeader(RoleType.USER))
        .expect(403);
    });
  });

  describe("GET /api/sku-slices", () => {
    it("410 gone with migration pointers", async () => {
      const response = await request(app)
        .get("/api/sku-slices")
        .set(createAuthHeader())
        .query({ konkName: "air", date: "2026-06-01" })
        .expect(410);

      expect(response.body.errors?.[0]?.code).toBe("SKU_SLICE_DAY_LIST_GONE");
    });
  });

  describe("GET /api/sku-slices/pack-flips", () => {
    it("400 when query validation fails", async () => {
      const response = await request(app)
        .get("/api/sku-slices/pack-flips")
        .set(createAuthHeader())
        .query({ konkName: "perfect", dateFrom: "2026-09-15", dateTo: "2026-09-01" })
        .expect(400);

      expect(response.body.message).toBe("Validation error");
    });

    it("200 finds a discounted dojdevik plateau", async () => {
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
        "doj-1": { stock: 3864, price: 6.27 },
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-21T00:00:00.000Z"), {
        "doj-1": { stock: 322, price: 63.92 },
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-22T00:00:00.000Z"), {
        "doj-1": { stock: 322, price: 63.92 },
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-23T00:00:00.000Z"), {
        "doj-1": { stock: 3864, price: 6.27 },
      });

      const response = await request(app)
        .get("/api/sku-slices/pack-flips")
        .set(createAuthHeader())
        .query({
          konkName: "dojdevik",
          dateFrom: "2026-12-20",
          dateTo: "2026-12-23",
        })
        .expect(200);

      expect(response.body.data.patched).toHaveLength(2);
      expect(response.body.data.patched[0].patched).toEqual({ stock: 3864, price: 5.33 });
    });

    it("200 returns dry-run findings for ADMIN", async () => {
      await Sku.create({
        konkName: "perfect",
        prodName: "gemar",
        productId: "perfect-1",
        title: "Balloon",
        url: "https://perfect.example/1",
      });
      await seedSkuSliceMonthDay("perfect", new Date("2026-09-13T00:00:00.000Z"), {
        "perfect-1": { stock: 100, price: 100 },
      });
      await seedSkuSliceMonthDay("perfect", new Date("2026-09-14T00:00:00.000Z"), {
        "perfect-1": { stock: 10000, price: 1 },
      });
      await seedSkuSliceMonthDay("perfect", new Date("2026-09-15T00:00:00.000Z"), {
        "perfect-1": { stock: 100, price: 100 },
      });

      const response = await request(app)
        .get("/api/sku-slices/pack-flips")
        .set(createAuthHeader())
        .query({
          konkName: "perfect",
          dateFrom: "2026-09-13",
          dateTo: "2026-09-15",
        })
        .expect(200);

      expect(response.body.message).toBe("Pack-flip review retrieved successfully");
      expect(response.body.data.apply).toBeUndefined();
      expect(response.body.data.patched).toHaveLength(1);
      expect(response.body.data.patched[0].productId).toBe("perfect-1");
    });
  });

  describe("GET /api/sku-slices/sku/:skuId", () => {
    it("400 for invalid skuId", async () => {
      await request(app)
        .get("/api/sku-slices/sku/bad-id")
        .set(createAuthHeader())
        .query({ date: "2026-06-01" })
        .expect(400);
    });

    it("200 returns slice by sku and date", async () => {
      const sku = await Sku.create({
        konkName: "r-k",
        prodName: "p",
        productId: "r-k-1",
        title: "One",
        url: "https://e.com/1",
      });
      await seedSkuSliceMonthDay("r-k", new Date("2026-06-02T00:00:00.000Z"), {
        "r-k-1": { stock: 4, price: 6 },
      });

      const response = await request(app)
        .get(`/api/sku-slices/sku/${sku._id.toString()}`)
        .set(createAuthHeader())
        .query({ date: "2026-06-02" })
        .expect(200);

      const data = response.body.data as { stock: number; price: number };
      expect(data.stock).toBe(4);
      expect(data.price).toBe(6);
    });

    it("200 returns stored history for inactive balun", async () => {
      const sku = await Sku.create({
        konkName: "balun",
        prodName: "p",
        productId: "balun-hist-1",
        title: "Hist",
        url: "https://balun.example/1",
      });
      await seedSkuSliceMonthDay("balun", new Date("2026-06-02T00:00:00.000Z"), {
        "balun-hist-1": { stock: 7, price: 3 },
      });

      const response = await request(app)
        .get(`/api/sku-slices/sku/${sku._id.toString()}`)
        .set(createAuthHeader())
        .query({ date: "2026-06-02" })
        .expect(200);

      expect(response.body.data).toMatchObject({ stock: 7, price: 3 });
    });
  });

  describe("PATCH /api/sku-slices/sku/:skuId", () => {
    beforeEach(async () => {
      await ApiTask.deleteMany({});
      setApiTaskExecutor(async () => undefined);
    });

    afterEach(() => {
      resetApiTaskQueueForTests();
    });

    it("400 for invalid body", async () => {
      const response = await request(app)
        .patch("/api/sku-slices/sku/507f1f77bcf86cd799439011")
        .set(createAuthHeader())
        .send({ date: "2026-09-20", stock: "3", price: 110 })
        .expect(400);

      expect(response.body.message).toBe("Validation error");
    });

    it("202 enqueues apitask for single day", async () => {
      const sku = await Sku.create({
        konkName: "r-k",
        prodName: "p",
        productId: "r-k-missing",
        title: "One",
        url: "https://e.com/1",
      });

      const response = await request(app)
        .patch(`/api/sku-slices/sku/${sku._id.toString()}`)
        .set(createAuthHeader())
        .send({ date: "2026-09-20", stock: 3, price: 110 })
        .expect(202);

      expect(response.body.message).toBe("Api task accepted");
      expect(response.body.data.kind).toBe("sku-slices.patch-by-date");
      expect(response.body.data.taskId).toBeTruthy();

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.kind).toBe("sku-slices.patch-by-date");
      expect(task?.resourceKey).toBe(`sku:${sku._id.toString()}`);
      expect(task?.params).toMatchObject({
        skuId: sku._id.toString(),
        stock: 3,
        price: 110,
      });
    });

    it("202 enqueues apitask for date range", async () => {
      const sku = await Sku.create({
        konkName: "r-k",
        prodName: "p",
        productId: "r-k-range",
        title: "One",
        url: "https://e.com/1",
      });

      const response = await request(app)
        .patch(`/api/sku-slices/sku/${sku._id.toString()}`)
        .set(createAuthHeader())
        .send({
          dateFrom: "2026-09-20",
          dateTo: "2026-09-21",
          stock: 3,
          price: 110,
        })
        .expect(202);

      expect(response.body.message).toBe("Api task accepted");
      expect(response.body.data.kind).toBe("sku-slices.patch-by-date");

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.params).toMatchObject({
        skuId: sku._id.toString(),
        stock: 3,
        price: 110,
      });
      expect(task?.params).toHaveProperty("dateFrom");
      expect(task?.params).toHaveProperty("dateTo");
    });

    it("202 enqueues apitask for periods", async () => {
      const sku = await Sku.create({
        konkName: "r-k",
        prodName: "p",
        productId: "r-k-periods",
        title: "One",
        url: "https://e.com/1",
      });

      const response = await request(app)
        .patch(`/api/sku-slices/sku/${sku._id.toString()}`)
        .set(createAuthHeader())
        .send({
          periods: [
            { dateFrom: "2026-09-20", dateTo: "2026-09-21" },
            { dateFrom: "2026-09-25", dateTo: "2026-09-25" },
          ],
          stock: 3,
          price: 110,
        })
        .expect(202);

      expect(response.body.message).toBe("Api task accepted");
      expect(response.body.data.kind).toBe("sku-slices.patch-by-date");

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.params).toMatchObject({
        skuId: sku._id.toString(),
        stock: 3,
        price: 110,
      });
      expect(Array.isArray((task?.params as { periods?: unknown }).periods)).toBe(true);
    });

    it("409 when active patch already exists for skuId", async () => {
      const sku = await Sku.create({
        konkName: "r-k",
        prodName: "p",
        productId: "r-k-dup",
        title: "One",
        url: "https://e.com/1",
      });
      const skuId = sku._id.toString();

      await request(app)
        .patch(`/api/sku-slices/sku/${skuId}`)
        .set(createAuthHeader())
        .send({ date: "2026-09-20", stock: 3, price: 110 })
        .expect(202);

      const second = await request(app)
        .patch(`/api/sku-slices/sku/${skuId}`)
        .set(createAuthHeader())
        .send({ date: "2026-09-21", stock: 4, price: 120 })
        .expect(409);

      expect(second.body.message).toBe("Api task already in progress for this resource");
    });
  });

  describe("POST /api/sku-slices/skugr/:skugrId/run-today", () => {
    it("410 migrated to apitasks", async () => {
      const response = await request(app)
        .post("/api/sku-slices/skugr/507f1f77bcf86cd799439011/run-today")
        .set(createAuthHeader())
        .expect(410);

      expect(response.body.code).toBe("API_TASKS_MIGRATED");
      expect(response.body.kind).toBe("sku-slices.skugr-run-today");
    });
  });

  describe("POST /api/sku-slices/post-corrections/run", () => {
    beforeEach(async () => {
      await ApiTask.deleteMany({});
    });

    it("401 without token", async () => {
      await request(app)
        .post("/api/sku-slices/post-corrections/run")
        .send({ dateFrom: "2026-04-01", dateTo: "2026-04-03" })
        .expect(401);
    });

    it("202 enqueues apitask for ADMIN", async () => {
      const response = await request(app)
        .post("/api/sku-slices/post-corrections/run")
        .set(createAuthHeader())
        .send({
          dateFrom: "2026-04-01",
          dateTo: "2026-04-03",
          apply: false,
        })
        .expect(202);

      expect(response.body.message).toBe("Api task accepted");
      expect(response.body.data.kind).toBe("sku-slices.post-corrections.run");
      expect(response.body.data.taskId).toBeTruthy();

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.kind).toBe("sku-slices.post-corrections.run");
      expect(task?.params).toMatchObject({
        apply: false,
      });
    });

    it("202 stores normalized konkName in task params", async () => {
      const response = await request(app)
        .post("/api/sku-slices/post-corrections/run")
        .set(createAuthHeader())
        .send({
          dateFrom: "2026-04-01",
          dateTo: "2026-04-03",
          apply: true,
          konkName: "Air",
        })
        .expect(202);

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.params).toMatchObject({
        apply: true,
        konkName: "air",
      });
    });
  });

  describe("GET/POST sku pack-flip correction", () => {
    beforeEach(async () => {
      await ApiTask.deleteMany({});
      setApiTaskExecutor(async () => undefined);
    });

    afterEach(() => {
      resetApiTaskQueueForTests();
    });

    it("GET /sku/:skuId/pack-flips returns preview", async () => {
      const sku = await Sku.create({
        konkName: "dojdevik",
        prodName: "candles",
        productId: "doj-1",
        title: "Candles",
        url: "https://dojdevik.example/1",
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
        "doj-1": { stock: 3864, price: 6.27 },
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-21T00:00:00.000Z"), {
        "doj-1": { stock: 322, price: 63.92 },
      });
      await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-22T00:00:00.000Z"), {
        "doj-1": { stock: 3864, price: 6.27 },
      });

      const response = await request(app)
        .get(`/api/sku-slices/sku/${sku._id.toString()}/pack-flips`)
        .set(createAuthHeader())
        .query({ anchorDates: "2026-12-20" })
        .expect(200);

      expect(response.body.data.days.some((d: { action: string }) => d.action === "rescale")).toBe(
        true,
      );
    });

    it("POST /sku/:skuId/correct-pack-flip enqueues task and 409 on duplicate", async () => {
      const sku = await Sku.create({
        konkName: "perfect",
        prodName: "candles",
        productId: "doj-dup",
        title: "Candles",
        url: "https://perfect.example/dup",
      });
      const skuId = sku._id.toString();

      const first = await request(app)
        .post(`/api/sku-slices/sku/${skuId}/correct-pack-flip`)
        .set(createAuthHeader())
        .send({ anchorDates: ["2026-12-20"] })
        .expect(202);
      expect(first.body.data.kind).toBe("sku-slices.pack-flip.correct");

      await request(app)
        .post(`/api/sku-slices/sku/${skuId}/correct-pack-flip`)
        .set(createAuthHeader())
        .send({ anchorDates: ["2026-12-20"] })
        .expect(409);
    });
  });

  describe("POST /api/sku-slices/fill-holes/run", () => {
    beforeEach(async () => {
      await ApiTask.deleteMany({});
      setApiTaskExecutor(async () => undefined);
    });

    afterEach(() => {
      resetApiTaskQueueForTests();
    });

    it("401 without token", async () => {
      await request(app)
        .post("/api/sku-slices/fill-holes/run")
        .send({ dateFrom: "2026-09-01", dateTo: "2026-09-03" })
        .expect(401);
    });

    it("202 enqueues apitask for ADMIN", async () => {
      const response = await request(app)
        .post("/api/sku-slices/fill-holes/run")
        .set(createAuthHeader())
        .send({
          dateFrom: "2026-09-01",
          dateTo: "2026-09-03",
          konkName: "Air",
        })
        .expect(202);

      expect(response.body.message).toBe("Api task accepted");
      expect(response.body.data.kind).toBe("sku-slices.fill-holes.run");
      expect(response.body.data.taskId).toBeTruthy();

      const task = await ApiTask.findById(response.body.data.taskId).lean();
      expect(task?.kind).toBe("sku-slices.fill-holes.run");
      expect(task?.params).toMatchObject({
        konkName: "air",
      });
    });

    it("400 on inverted range", async () => {
      await request(app)
        .post("/api/sku-slices/fill-holes/run")
        .set(createAuthHeader())
        .send({ dateFrom: "2026-09-05", dateTo: "2026-09-01" })
        .expect(400);
    });
  });
});
