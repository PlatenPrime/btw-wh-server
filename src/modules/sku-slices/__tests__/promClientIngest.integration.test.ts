import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { RoleType } from "../../../constants/roles.js";
import "../../../test/setup.js";
import { toSliceDate } from "../../../utils/sliceDate.js";
import app from "../../../test/utils/testApp.js";
import { Sku } from "../../skus/models/Sku.js";
import { Skugr } from "../../skugrs/models/Skugr.js";
import { seedSkuSliceMonthDay } from "../utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../models/SkuSliceMonth.js";
import { getDayPoint } from "../utils/skuSliceMonthStore.js";

const createAuthHeader = (role: RoleType = RoleType.ADMIN) => {
  const secret = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-only";
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role }, secret, {
    expiresIn: "1h",
  });
  return { Authorization: `Bearer ${token}` };
};

const oosHtml = `
<span data-qaid="product_code" title="01729">01729</span>
<span data-qaid="product_price" data-qaprice="6.58">6,58 ₴</span>
<li data-qaid="presence_data">Немає в наявності</li>
`;

const inStockHtml = `
<span data-qaid="product_price" data-qaprice="1.46">1,46 ₴</span>
<li data-qaid="presence_data">Готово до відправки</li>
`;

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

  it("200 returns pending sliced balun skus", async () => {
    const pending = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-pending",
      title: "Pending",
      url: "https://balun.com.ua/ua/p1-pending.html",
    });
    const valid = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-valid",
      title: "Valid",
      url: "https://balun.com.ua/ua/p2-valid.html",
    });
    await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "g",
      url: "https://balun.com.ua/ua/g1",
      isSliced: true,
      skus: [pending._id, valid._id],
    });
    await seedSkuSliceMonthDay("balun", toSliceDate(new Date()), {
      "balun-valid": { stock: 5, price: 1.2 },
      "balun-pending": { stock: -1, price: -1 },
    });

    const response = await request(app)
      .get("/api/sku-slices/client/balun/pending")
      .set(createAuthHeader())
      .expect(200);

    expect(response.body.data.items).toEqual([
      {
        skuId: pending._id.toString(),
        productId: "balun-pending",
        title: "Pending",
        url: "https://balun.com.ua/ua/p1-pending.html",
      },
    ]);
  });

  it("422 CART_REQUIRED for in-stock html without cart", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-cart",
      title: "Cart",
      url: "https://balun.com.ua/ua/p3-cart.html",
    });
    await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "g",
      url: "https://balun.com.ua/ua/g1",
      isSliced: true,
      skus: [sku._id],
    });

    const response = await request(app)
      .put(`/api/sku-slices/client/balun/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://balun.com.ua/ua/p3-cart.html",
        html: inStockHtml,
      })
      .expect(422);

    expect(response.body.code).toBe("CART_REQUIRED");
  });

  it("200 saves OOS html without cart and then skips", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-oos",
      title: "Oos",
      url: "https://balun.com.ua/ua/p4-oos.html",
    });
    await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "g",
      url: "https://balun.com.ua/ua/g1",
      isSliced: true,
      skus: [sku._id],
    });

    const first = await request(app)
      .put(`/api/sku-slices/client/balun/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://balun.com.ua/ua/p4-oos.html",
        html: oosHtml,
      })
      .expect(200);

    expect(first.body.data).toMatchObject({
      status: "saved",
      productId: "balun-oos",
      stock: 0,
      price: 6.58,
    });

    const second = await request(app)
      .put(`/api/sku-slices/client/balun/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://balun.com.ua/ua/p4-oos.html",
        html: oosHtml,
      })
      .expect(200);

    expect(second.body.data.status).toBe("skipped");
    expect(await getDayPoint("balun", "balun-oos", toSliceDate(new Date()))).toEqual({
      stock: 0,
      price: 6.58,
    });
  });

  it("200 saves in-stock html with cart outcome", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-stock",
      title: "Stock",
      url: "https://balun.com.ua/ua/p5-stock.html",
    });
    await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "g",
      url: "https://balun.com.ua/ua/g1",
      isSliced: true,
      skus: [sku._id],
    });

    const response = await request(app)
      .put(`/api/sku-slices/client/balun/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://balun.com.ua/ua/p5-stock.html",
        html: inStockHtml,
        cart: { quantity: 25, graphqlPrice: 1.46 },
      })
      .expect(200);

    expect(response.body.data).toMatchObject({
      status: "saved",
      stock: 25,
      price: 1.46,
    });
  });

  it("200 saves -1/-1 for HTTP 404 product page", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "p",
      productId: "17705910",
      title: "Gone",
      url: "https://dojdevik.com.ua/ua/p17705910-naduvnye-shary-pastel.html",
    });
    await Skugr.create({
      konkName: "dojdevik",
      prodName: "p",
      title: "g",
      url: "https://dojdevik.com.ua/ua/g1",
      isSliced: true,
      skus: [sku._id],
    });

    const response = await request(app)
      .put(`/api/sku-slices/client/dojdevik/sku/${sku._id.toString()}`)
      .set(createAuthHeader())
      .send({
        sourceUrl: "https://dojdevik.com.ua/ua/p17705910-naduvnye-shary-pastel.html",
        html: `<html><body><span data-qaid="presence_data">В наявності</span></body></html>`,
        cart: { quantity: 0, graphqlPrice: null },
        httpStatus: 404,
      })
      .expect(200);

    expect(response.body.data).toMatchObject({
      status: "saved",
      stock: -1,
      price: -1,
    });
    expect(await getDayPoint("dojdevik", "17705910", toSliceDate(new Date()))).toEqual({
      stock: -1,
      price: -1,
    });
  });
});
