import { describe, expect, it } from "vitest";
import { ApiTask } from "../../models/ApiTask.js";
import { toApiTaskPublicData } from "../toApiTaskPublicData.js";

describe("toApiTaskPublicData", () => {
  it("maps fields including params, result and error", async () => {
    const task = await ApiTask.create({
      userId: "u1",
      kind: "slice-compensation.run",
      params: { konkName: "perfect" },
      status: "completed",
      progress: 100,
      message: "Completed",
      result: { listed: 1 },
      expiresAt: new Date(Date.now() + 60_000),
    });
    const data = toApiTaskPublicData(task);
    expect(data.taskId).toBe(String(task._id));
    expect(data.params).toEqual({ konkName: "perfect" });
    expect(data.result).toEqual({ listed: 1 });
    expect(data.message).toBe("Completed");
  });

  it("returns empty params when stored value is missing or not an object", async () => {
    const task = await ApiTask.create({
      userId: "u1",
      kind: "grabo-skus.sync",
      params: {},
      status: "failed",
      error: "boom",
      expiresAt: new Date(Date.now() + 60_000),
    });
    task.params = ["bad"] as unknown as Record<string, unknown>;
    expect(toApiTaskPublicData(task).params).toEqual({});
    expect(toApiTaskPublicData(task).error).toBe("boom");

    task.params = undefined as unknown as Record<string, unknown>;
    expect(toApiTaskPublicData(task).params).toEqual({});
  });
});
