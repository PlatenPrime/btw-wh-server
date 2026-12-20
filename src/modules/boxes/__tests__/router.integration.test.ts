import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { RoleType } from "../../../constants/roles.js";
import app from "../../../test/utils/testApp.js";
import { Art } from "../../arts/models/Art.js";
import { Box } from "../models/Box.js";

const createAuthHeader = (role: RoleType = RoleType.USER) => {
  const secret = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-only";
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role }, secret, {
    expiresIn: "1h",
  });
  return { Authorization: `Bearer ${token}` };
};

describe("Boxes router integration", () => {
  beforeEach(async () => {
    await Art.deleteMany({});
    await Box.deleteMany({});
    await Box.syncIndexes();
  });

  describe("GET /api/boxes", () => {
    it("401 without auth token", async () => {
      await request(app).get("/api/boxes").expect(401);
    });

    it("200 returns paginated boxes for USER", async () => {
      await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
      const response = await request(app)
        .get("/api/boxes")
        .set(createAuthHeader(RoleType.USER))
        .expect(200);
      expect(response.body.message).toBe("Boxes retrieved successfully");
      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination.total).toBe(1);
    });
  });

  describe("GET /api/boxes/all", () => {
    it("200 returns the full collection without pagination", async () => {
      await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
      await Box.create({ artikul: "9999-0001", barcodes: ["222"], quants: [20] });
      const response = await request(app)
        .get("/api/boxes/all")
        .set(createAuthHeader(RoleType.USER))
        .expect(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination).toBeUndefined();
    });
  });

  describe("GET /api/boxes/bar/:barcode", () => {
    it("200 returns box by barcode", async () => {
      await Box.create({
        artikul: "1234-5678",
        barcodes: ["111", "222"],
        quants: [10, 20],
      });
      const response = await request(app)
        .get("/api/boxes/bar/222")
        .set(createAuthHeader(RoleType.USER))
        .expect(200);
      expect(response.body.data.artikul).toBe("1234-5678");
      expect(response.body.data.quants).toEqual([10, 20]);
    });
  });

  describe("GET /api/boxes/artikul/:artikul", () => {
    it("200 returns boxes of artikul", async () => {
      await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
      const response = await request(app)
        .get("/api/boxes/artikul/1234-5678")
        .set(createAuthHeader(RoleType.USER))
        .expect(200);
      expect(response.body.data).toHaveLength(1);
    });
  });

  describe("POST /api/boxes", () => {
    it("403 for USER role", async () => {
      await request(app)
        .post("/api/boxes")
        .set(createAuthHeader(RoleType.USER))
        .send({ artikul: "1234-5678", barcodes: ["111"], quants: [10] })
        .expect(403);
    });

    it("201 creates box for EDITOR", async () => {
      await Art.create({ artikul: "1234-5678", zone: "A1" });
      const response = await request(app)
        .post("/api/boxes")
        .set(createAuthHeader(RoleType.EDITOR))
        .send({ artikul: "1234-5678", barcodes: ["111"], quants: [10] })
        .expect(201);
      expect(response.body.data.artikul).toBe("1234-5678");
    });

    it("404 when art is missing", async () => {
      await request(app)
        .post("/api/boxes")
        .set(createAuthHeader(RoleType.EDITOR))
        .send({ artikul: "1234-5678", barcodes: ["111"], quants: [10] })
        .expect(404);
    });

    it("409 when barcode already exists", async () => {
      await Art.create({ artikul: "1234-5678", zone: "A1" });
      await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
      await request(app)
        .post("/api/boxes")
        .set(createAuthHeader(RoleType.EDITOR))
        .send({ artikul: "1234-5678", barcodes: ["111"], quants: [20] })
        .expect(409);
    });
  });

  describe("PATCH /api/boxes/id/:id", () => {
    it("200 updates box for EDITOR", async () => {
      const box = await Box.create({
        artikul: "1234-5678",
        barcodes: ["111"],
        quants: [10],
      });
      const response = await request(app)
        .patch(`/api/boxes/id/${box._id.toString()}`)
        .set(createAuthHeader(RoleType.EDITOR))
        .send({ quants: [12] })
        .expect(200);
      expect(response.body.data.quants).toEqual([12]);
    });
  });

  describe("DELETE /api/boxes/id/:id", () => {
    it("403 for EDITOR role", async () => {
      const box = await Box.create({
        artikul: "1234-5678",
        barcodes: ["111"],
        quants: [10],
      });
      await request(app)
        .delete(`/api/boxes/id/${box._id.toString()}`)
        .set(createAuthHeader(RoleType.EDITOR))
        .expect(403);
    });

    it("200 deletes box for ADMIN", async () => {
      const box = await Box.create({
        artikul: "1234-5678",
        barcodes: ["111"],
        quants: [10],
      });
      await request(app)
        .delete(`/api/boxes/id/${box._id.toString()}`)
        .set(createAuthHeader(RoleType.ADMIN))
        .expect(200);
      expect(await Box.findById(box._id)).toBeNull();
    });
  });

  describe("GET /api/boxes/id/:id", () => {
    it("200 returns box by id", async () => {
      const box = await Box.create({
        artikul: "1234-5678",
        barcodes: ["111"],
        quants: [10],
      });
      const response = await request(app)
        .get(`/api/boxes/id/${box._id.toString()}`)
        .set(createAuthHeader(RoleType.USER))
        .expect(200);
      expect(response.body.data.artikul).toBe("1234-5678");
    });
  });
});
