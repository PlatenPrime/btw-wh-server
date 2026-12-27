import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, it } from "vitest";
import { RoleType } from "../../../constants/roles.js";
import "../../../test/setup.js";
import app from "../../../test/utils/testApp.js";
import { Skugr } from "../../skugrs/models/Skugr.js";
import { Sku } from "../../skus/models/Sku.js";
import { SkuSliceMonth } from "../models/SkuSliceMonth.js";

const createAuthHeader = (role: RoleType = RoleType.ADMIN) => {
  const secret = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-only";
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role }, secret, {
    expiresIn: "1h",
  });
  return { Authorization: `Bearer ${token}` };
};

describe("Sku-slices Prom client ingestion integration", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("400 for unsupported konk pending", async () => {
    await request(app)
      .get("/api/sku-slices/client/yumi/pending")
      .set(createAuthHeader())
      .expect(400);
  });

  it("400 for inactive balun pending", async () => {
    await request(app)
      .get("/api/sku-slices/client/balun/pending")
      .set(createAuthHeader())
      .expect(400);
  });

  it("400 for inactive dojdevik PUT", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "p",
      productId: "17705910",
      title: "Gone",
      url: "https://dojdevik.com.ua/ua/p17705910-naduvnye-shary-pastel.html",
    });

    await request(app)
      .put(`/api/sku-slices/client/dojdevik/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://dojdevik.com.ua/ua/p17705910-naduvnye-shary-pastel.html",
        html: `<html><body>gone</body></html>`,
        httpStatus: 404,
      })
      .expect(400);
  });
});
