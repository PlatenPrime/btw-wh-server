import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  toOpenKyivSliceDate,
  toPreviousOpenKyivSliceDate,
  toSliceDate,
} from "../../../../../../utils/sliceDate.js";
import {
  ClientSliceDateNotAllowedError,
  getAirClientPendingUtil,
} from "../getAirClientPendingUtil.js";

vi.mock("../../../../utils/loadSlicedSkusForKonk.js", () => ({
  loadSlicedSkusForKonk: vi.fn(),
}));
vi.mock("../../../../utils/skuSliceMonthStore.js", () => ({
  loadDayPointsForProductIds: vi.fn(),
}));

import { loadSlicedSkusForKonk } from "../../../../utils/loadSlicedSkusForKonk.js";
import { loadDayPointsForProductIds } from "../../../../utils/skuSliceMonthStore.js";

describe("getAirClientPendingUtil", () => {
  const now = new Date("2026-07-26T12:00:00.000Z");
  const sliceDate = toSliceDate(now);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("treats missing day points as all sliced skus pending", async () => {
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      {
        _id: { toString: () => "s1" },
        productId: "air-a",
        title: "One",
        url: "https://airballoons.com.ua/ua/product/1",
      },
      {
        _id: { toString: () => "s2" },
        productId: "air-b",
        title: "Two",
        url: "https://airballoons.com.ua/ua/product/2",
      },
      {
        _id: { toString: () => "s3" },
        productId: "air-c",
        title: "Three",
        url: "https://airballoons.com.ua/ua/product/3",
      },
    ]);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});

    const result = await getAirClientPendingUtil(now);

    expect(result.date).toEqual(sliceDate);
    expect(result.rotation).toBeNull();
    expect(result.items.map((i) => i.productId)).toEqual(["air-a", "air-b", "air-c"]);
  });

  it("includes missing and -1 entries, skips valid ones", async () => {
    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      {
        _id: { toString: () => "s1" },
        productId: "air-valid",
        title: "Valid",
        url: "https://airballoons.com.ua/ua/product/1",
      },
      {
        _id: { toString: () => "s2" },
        productId: "air-minus",
        title: "Minus",
        url: "https://airballoons.com.ua/ua/product/2",
      },
      {
        _id: { toString: () => "s3" },
        productId: "air-missing",
        title: "Missing",
        url: "https://airballoons.com.ua/ua/product/3",
      },
      {
        _id: { toString: () => "s4" },
        productId: "",
        title: "No pid",
        url: "https://airballoons.com.ua/ua/product/4",
      },
    ]);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({
      "air-valid": { stock: 10, price: 2.1 },
      "air-minus": { stock: -1, price: -1 },
    });

    const result = await getAirClientPendingUtil(now);

    expect(result.rotation).toBeNull();
    expect(result.items.map((i) => i.productId)).toEqual(["air-minus", "air-missing"]);
  });

  it("from 20:00 Kyiv queues the next calendar day", async () => {
    const evening = new Date("2026-07-26T17:00:00.000Z");
    const nextDay = toOpenKyivSliceDate(evening);

    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      {
        _id: { toString: () => "s1" },
        productId: "air-a",
        title: "One",
        url: "https://airballoons.com.ua/ua/product/1",
      },
    ]);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});

    const result = await getAirClientPendingUtil(evening);

    expect(nextDay.toISOString()).toBe("2026-07-27T00:00:00.000Z");
    expect(toSliceDate(evening).toISOString()).toBe("2026-07-26T00:00:00.000Z");
    expect(result.date).toEqual(nextDay);
    expect(loadDayPointsForProductIds).toHaveBeenCalledWith("air", ["air-a"], nextDay);
    expect(result.items.map((i) => i.productId)).toEqual(["air-a"]);
  });

  it("queues previous slice day when requested after 20:00 Kyiv", async () => {
    const evening = new Date("2026-07-26T17:00:00.000Z");
    const previousDay = toPreviousOpenKyivSliceDate(evening);

    vi.mocked(loadSlicedSkusForKonk).mockResolvedValue([
      {
        _id: { toString: () => "s1" },
        productId: "air-a",
        title: "One",
        url: "https://airballoons.com.ua/ua/product/1",
      },
    ]);
    vi.mocked(loadDayPointsForProductIds).mockResolvedValue({});

    const result = await getAirClientPendingUtil(evening, previousDay);

    expect(previousDay.toISOString()).toBe("2026-07-26T00:00:00.000Z");
    expect(result.date).toEqual(previousDay);
    expect(loadDayPointsForProductIds).toHaveBeenCalledWith("air", ["air-a"], previousDay);
  });

  it("rejects a date outside open/previous window", async () => {
    const evening = new Date("2026-07-26T17:00:00.000Z");
    await expect(
      getAirClientPendingUtil(evening, new Date("2026-07-24T00:00:00.000Z")),
    ).rejects.toBeInstanceOf(ClientSliceDateNotAllowedError);
  });
});
