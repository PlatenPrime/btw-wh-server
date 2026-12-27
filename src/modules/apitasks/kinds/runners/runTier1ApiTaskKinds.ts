import { createEventUtil } from "../../../events/utils/createEventUtil.js";
import { runSkuSliceForSkugrTodayUtil } from "../../../sku-slices/controllers/run-skugr-slices-today/utils/runSkuSliceForSkugrTodayUtil.js";
import { runSkuSlicePostCorrectionsUtil } from "../../../sku-slices/utils/runSkuSlicePostCorrectionsUtil.js";
import { batchCorrectStockBandSchema } from "../../../sku-slices/controllers/batch-correct-stock-band/schemas/batchCorrectStockBandSchema.js";
import { batchCorrectStockBandUtil } from "../../../sku-slices/controllers/batch-correct-stock-band/utils/batchCorrectStockBandUtil.js";
import {
  isPatchSkuSlicePeriodsInput,
  isPatchSkuSliceRangeInput,
  patchSkuSliceByDateSchema,
} from "../../../sku-slices/controllers/patch-sku-slice-by-date/schemas/patchSkuSliceByDateSchema.js";
import { patchSkuSliceByDatePeriodsUtil } from "../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDatePeriodsUtil.js";
import { patchSkuSliceByDateRangeUtil } from "../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateRangeUtil.js";
import { patchSkuSliceByDateUtil } from "../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateUtil.js";
import { correctSkuPackFlipSchema } from "../../../sku-slices/controllers/correct-sku-pack-flip/schemas/correctSkuPackFlipSchema.js";
import { correctSkuPackFlipUtil } from "../../../sku-slices/utils/correctSkuPackFlipUtil.js";
import { postSkuSlicePostCorrectionsSchema } from "../../../sku-slices/controllers/post-sku-slice-post-corrections/schemas/postSkuSlicePostCorrectionsSchema.js";
import { postSkuSliceFillHolesSchema } from "../../../sku-slices/controllers/post-sku-slice-fill-holes/schemas/postSkuSliceFillHolesSchema.js";
import { runSkuSliceFillHolesAndInvalidFlagSync } from "../../../sku-slices/utils/runSkuSliceFillHolesAndInvalidFlagSync.js";
import { runCompensatingSlicesForKonk } from "../../../slice-compensation/utils/runCompensatingSlicesForKonk.js";
import {
  releaseCompensatingProcessRun,
  tryAcquireCompensatingProcessRun,
} from "../../../slice-compensation/utils/compensatingRunStatus.js";
import { fillSkugrSkusFromBrowserUtil } from "../../../skugrs/utils/fillSkugrSkusFromBrowserUtil.js";
import { formatSkugrFillEventDescription } from "../../../skugrs/utils/formatSkugrFillEventDescription.js";
import { toSkugrDto } from "../../../skugrs/utils/toSkugrDto.js";
import { UnsupportedKonkForGroupProductsError } from "../../../browser/group-products/fetchGroupProductsByKonkName.js";
import { ServerSkugrFillDisabledError } from "../../../skugrs/utils/serverSkugrFillDisabledError.js";
import { runSkugrSlicesTodaySchema } from "../../../sku-slices/controllers/run-skugr-slices-today/schemas/runSkugrSlicesTodaySchema.js";
import { runCompensatingSliceSchema } from "../../../slice-compensation/controllers/run-compensating-slice/schemas/runCompensatingSliceSchema.js";
import {
  failApiTaskRun,
  okApiTaskRun,
  throwIfAborted,
  type ApiTaskKindRunner,
} from "../apiTaskRunTypes.js";
import { fillSkugrsApiTaskParamsSchema } from "../apiTaskKindDefinitions.js";
import { isInactiveCompetitorError } from "../../../slices/utils/inactiveCompetitorError.js";

export const runSkuSlicesFillHolesRun: ApiTaskKindRunner = async (params, options) => {
  const parsed = postSkuSliceFillHolesSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.fill-holes.run");
  }
  throwIfAborted(options?.signal);
  const result = await runSkuSliceFillHolesAndInvalidFlagSync({
    dateFrom: parsed.data.dateFrom,
    dateTo: parsed.data.dateTo,
    konkName: parsed.data.konkName,
    onProgress: options?.onProgress,
    signal: options?.signal,
  });
  if (options?.userId) {
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "other",
      description:
        "Fill sku-slice holes " +
        (result.konkName ? result.konkName + " " : "") +
        (result.dateFrom ?? "") +
        "…" +
        (result.dateTo ?? "") +
        ` days=${result.fixedDays} months=${result.fixedMonths}`,
    });
  }
  return okApiTaskRun({ ...result });
};

export const runSkuSlicesPostCorrectionsRun: ApiTaskKindRunner = async (params, options) => {
  const parsed = postSkuSlicePostCorrectionsSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.post-corrections.run");
  }
  throwIfAborted(options?.signal);
  const result = await runSkuSlicePostCorrectionsUtil({
    ...parsed.data,
    onProgress: options?.onProgress,
    signal: options?.signal,
  });
  if (options?.userId) {
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "other",
      description:
        "Post-corrections sku-slices " +
        (result.konkName ? result.konkName + " " : "") +
        result.dateFrom +
        "…" +
        result.dateTo +
        (result.apply ? " (apply)" : " (dry-run)"),
    });
  }
  return okApiTaskRun({ ...result });
};

export const runSkuSlicesStockBandBatchCorrect: ApiTaskKindRunner = async (params, options) => {
  const parsed = batchCorrectStockBandSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.stock-band.batch-correct");
  }
  throwIfAborted(options?.signal);
  const outcome = await batchCorrectStockBandUtil(parsed.data, {
    onProgress: options?.onProgress,
    signal: options?.signal,
  });
  if (!outcome.ok) {
    return failApiTaskRun(outcome.message);
  }
  if (options?.userId) {
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "other",
      description:
        "Stock-band batch-correct " +
        outcome.bandId +
        " " +
        outcome.result.konkName +
        " " +
        outcome.result.window.dateFrom +
        "…" +
        outcome.result.window.dateTo +
        " patched=" +
        String(outcome.result.patched.length),
    });
  }
  return okApiTaskRun({
    bandId: outcome.bandId,
    ...outcome.result,
  });
};

export const runSkuSlicesPatchByDate: ApiTaskKindRunner = async (params, options) => {
  const parsed = patchSkuSliceByDateSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.patch-by-date");
  }
  throwIfAborted(options?.signal);

  const runOptions = {
    onProgress: options?.onProgress,
    signal: options?.signal,
  };

  let result:
    | Awaited<ReturnType<typeof patchSkuSliceByDateUtil>>
    | Awaited<ReturnType<typeof patchSkuSliceByDateRangeUtil>>
    | Awaited<ReturnType<typeof patchSkuSliceByDatePeriodsUtil>>;

  try {
    if (isPatchSkuSlicePeriodsInput(parsed.data)) {
      result = await patchSkuSliceByDatePeriodsUtil(parsed.data, runOptions);
    } else if (isPatchSkuSliceRangeInput(parsed.data)) {
      result = await patchSkuSliceByDateRangeUtil(parsed.data, runOptions);
    } else {
      result = await patchSkuSliceByDateUtil(parsed.data, runOptions);
    }
  } catch (error) {
    if (isInactiveCompetitorError(error)) {
      return failApiTaskRun(error.message);
    }
    throw error;
  }

  if (!result) {
    return failApiTaskRun("Sku not found or sku has no productId");
  }

  if (options?.userId) {
    const mode = isPatchSkuSlicePeriodsInput(parsed.data)
      ? "periods"
      : isPatchSkuSliceRangeInput(parsed.data)
        ? "range"
        : "day";
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "edit",
      description:
        "Sku slice patch-by-date " +
        mode +
        " productId=" +
        result.productId +
        " stock=" +
        String(result.stock) +
        " price=" +
        String(result.price),
    });
  }

  return okApiTaskRun({ ...result });
};

export const runSkuSlicesPackFlipCorrect: ApiTaskKindRunner = async (params, options) => {
  const parsed = correctSkuPackFlipSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.pack-flip.correct");
  }
  throwIfAborted(options?.signal);
  let result;
  try {
    result = await correctSkuPackFlipUtil(parsed.data, {
      onProgress: options?.onProgress,
      signal: options?.signal,
    });
  } catch (error) {
    if (isInactiveCompetitorError(error)) {
      return failApiTaskRun(error.message);
    }
    throw error;
  }
  if (!result.ok) {
    return failApiTaskRun(result.message);
  }
  if (options?.userId) {
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "edit",
      description:
        "Sku pack-flip correct productId=" +
        result.productId +
        " patches=" +
        String(result.patches.length),
    });
  }
  const { ok: _ok, ...payload } = result;
  return okApiTaskRun(payload);
};

export const runSkuSlicesSkugrRunToday: ApiTaskKindRunner = async (params, options) => {
  const parsed = runSkugrSlicesTodaySchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for sku-slices.skugr-run-today");
  }
  throwIfAborted(options?.signal);
  let result;
  try {
    result = await runSkuSliceForSkugrTodayUtil(parsed.data, {
      onProgress: options?.onProgress,
      signal: options?.signal,
    });
  } catch (error) {
    if (isInactiveCompetitorError(error)) {
      return failApiTaskRun(error.message);
    }
    throw error;
  }
  if (!result) {
    return failApiTaskRun("Skugr not found");
  }
  if (options?.userId) {
    await createEventUtil({
      userId: options.userId,
      department: "sku-slices",
      type: "other",
      description:
        "Запущено ручний збір зрізів SKU для групи " +
        result.skugrId +
        " (" +
        result.konkName +
        ") на " +
        result.sliceDate.toISOString().slice(0, 10),
    });
  }
  return okApiTaskRun({
    skugrId: result.skugrId,
    konkName: result.konkName,
    sliceDate: result.sliceDate.toISOString().slice(0, 10),
    total: result.total,
    count: result.count,
    invalid: result.invalid,
    errors: result.errors,
  });
};

export const runSliceCompensationRun: ApiTaskKindRunner = async (params, options) => {
  const parsed = runCompensatingSliceSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for slice-compensation.run");
  }
  throwIfAborted(options?.signal);
  if (!tryAcquireCompensatingProcessRun()) {
    return failApiTaskRun("Compensating slice already running");
  }
  try {
    const result = await runCompensatingSlicesForKonk(parsed.data.konkName, {
      onProgress: options?.onProgress,
      signal: options?.signal,
    });
    if (options?.userId) {
      await createEventUtil({
        userId: options.userId,
        department: "slice-compensation",
        type: "other",
        description:
          "Запущено позачерговий компенсуючий забір слайсів для конкурента " + result.konkName,
      });
    }
    return okApiTaskRun({
      konkName: result.konkName,
      sliceDate: result.sliceDate.toISOString().slice(0, 10),
      sku: result.sku,
    });
  } finally {
    releaseCompensatingProcessRun();
  }
};

export const runSkugrsFillSkus: ApiTaskKindRunner = async (params, options) => {
  const parsed = fillSkugrsApiTaskParamsSchema.safeParse(params);
  if (!parsed.success) {
    return failApiTaskRun("Invalid params for skugrs.fill-skus");
  }
  throwIfAborted(options?.signal);
  options?.onProgress?.(0, 1, "Fetching group products");
  try {
    const result = await fillSkugrSkusFromBrowserUtil(parsed.data.skugrId, {
      ...(parsed.data.maxPages !== undefined && {
        maxPages: parsed.data.maxPages,
      }),
    });
    if (!result) {
      return failApiTaskRun("Skugr not found");
    }
    options?.onProgress?.(1, 1, "Filled");
    if (options?.userId) {
      await createEventUtil({
        userId: options.userId,
        department: "skugrs",
        type: "edit",
        description: formatSkugrFillEventDescription({
          title: result.skugr.title,
          skugrId: String(result.skugr._id),
          created: result.stats.created,
          linkedExisting: result.stats.linkedExisting,
          updatedUrl: result.stats.updatedUrl,
        }),
      });
    }
    return okApiTaskRun({
      skugr: toSkugrDto(result.skugr),
      stats: result.stats,
    });
  } catch (error: unknown) {
    if (isInactiveCompetitorError(error)) {
      return failApiTaskRun(error.message);
    }
    if (error instanceof ServerSkugrFillDisabledError) {
      return failApiTaskRun(error.message);
    }
    if (error instanceof UnsupportedKonkForGroupProductsError) {
      return failApiTaskRun(error.message);
    }
    throw error;
  }
};
