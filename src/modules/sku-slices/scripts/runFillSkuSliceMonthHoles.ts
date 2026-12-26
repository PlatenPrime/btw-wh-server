import "../../../config/loadEnv.js";

import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMongoUri } from "../../../config/getMongoUri.js";
import { fillSkuSliceMonthsHolesUtil } from "../utils/fillSkuSliceMonthsHolesUtil.js";
import { parseFillSkuSliceMonthHolesCliArgs } from "./parseFillSkuSliceMonthHolesCliArgs.js";

export async function executeFillSkuSliceMonthHolesCli(argv: string[]) {
  const args = parseFillSkuSliceMonthHolesCliArgs(argv);
  const mode = args.apply ? "APPLY" : "DRY-RUN";
  const range =
    args.from && args.to
      ? `${args.from.toISOString().slice(0, 10)}..${args.to.toISOString().slice(0, 10)}`
      : "all";

  console.log(
    `[fill-sku-slice-holes] start mode=${mode} range=${range}` +
      (args.konkName ? ` konk=${args.konkName}` : ""),
  );

  const result = await fillSkuSliceMonthsHolesUtil({
    apply: args.apply,
    dateFrom: args.from,
    dateTo: args.to,
    konkName: args.konkName,
    onBatch: (info) => {
      console.log(
        `[fill-sku-slice-holes] batch ${info.batchIndex}/${info.batchTotal}` +
          ` konk=${info.konkName} products=${info.productCount}` +
          ` fixedDays=${info.batchFixedDays} fixedMonths=${info.batchFixedMonths}` +
          ` totalFixedDays=${info.totalFixedDays} totalFixedMonths=${info.totalFixedMonths}`,
      );
    },
  });

  console.log(
    `[fill-sku-slice-holes] finished mode=${mode} konks=${result.konkCount}` +
      ` products=${result.scannedProducts} fixedDays=${result.fixedDays}` +
      ` fixedMonths=${result.fixedMonths}`,
  );
  console.log(JSON.stringify(result, null, 2));
  return result;
}

export async function runFillSkuSliceMonthHolesConnected(argv: string[]): Promise<void> {
  await mongoose.connect(getMongoUri());
  try {
    await executeFillSkuSliceMonthHolesCli(argv);
  } finally {
    await mongoose.disconnect();
  }
}

function isExecutedAsCli(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(entry);
}

if (isExecutedAsCli()) {
  runFillSkuSliceMonthHolesConnected(process.argv.slice(2)).catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    process.exitCode = 1;
  });
}
