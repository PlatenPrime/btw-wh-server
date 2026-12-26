import type { IApiTask } from "../models/ApiTask.js";
import { getApiTaskQueuePosition } from "./apiTaskQueue.js";

export type ApiTaskPublicData = {
  taskId: string;
  kind: string;
  params: Record<string, unknown>;
  status: string;
  phase: string;
  progress: number;
  queuePosition: number | null;
  message?: string;
  result?: Record<string, unknown>;
  error?: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
};

function toPublicParams(params: unknown): Record<string, unknown> {
  if (params && typeof params === "object" && !Array.isArray(params)) {
    return params as Record<string, unknown>;
  }
  return {};
}

export function toApiTaskPublicData(task: IApiTask): ApiTaskPublicData {
  const data: ApiTaskPublicData = {
    taskId: String(task._id),
    kind: task.kind,
    params: toPublicParams(task.params),
    status: task.status,
    phase: task.phase,
    progress: task.progress,
    queuePosition: getApiTaskQueuePosition(String(task._id)),
    expiresAt: task.expiresAt.toISOString(),
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
  if (task.message) {
    data.message = task.message;
  }
  if (task.result) {
    data.result = task.result;
  }
  if (task.error) {
    data.error = task.error;
  }
  return data;
}
