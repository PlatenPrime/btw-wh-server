import "../../../config/loadEnv.js";

import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMongoUri } from "../../../config/getMongoUri.js";
import { rescalePartymallSlicePacksUtil } from "../utils/rescalePartymallSlicePacksUtil.js";
import { parseRescalePartymallSlicePacksCliArgs } from "./parseRescalePartymallSlicePacksCliArgs.js";

export async function executeRescalePartymallSlicePacksCli(argv: string[]) {
  const args = parseRescalePartymallSlicePacksCliArgs(argv);
  const mode = args.apply ? "APPLY" : "DRY-RUN";
  const until = args.until.toISOString().slice(0, 10);
  const from = args.from?.toISOString().slice(0, 10);

  console.log(
    `[rescale-partymall-packs] start mode=${mode} until=${until}` + (from ? ` from=${from}` : ""),
  );

  const result = await rescalePartymallSlicePacksUtil({
    apply: args.apply,
    until: args.until,
    from: args.from,
    onSku: (info) => {
      console.log(
        `[rescale-partymall-packs] ${info.index}/${info.total}` +
          ` productId=${info.productId} pack=${info.pack ?? "none"}` +
          ` patchedDays=${info.patchedDays} skippedDays=${info.skippedDays}`,
      );
    },
  });

  console.log(
    `[rescale-partymall-packs] finished mode=${mode} sku=${result.skuCount}` +
      ` fetched=${result.fetched} skippedNoPack=${result.skippedNoPack}` +
      ` skippedFetch=${result.skippedFetch} skippedNoHistory=${result.skippedNoHistory}` +
      ` patchedDays=${result.patchedDays} patchedMonths=${result.patchedMonths}`,
  );
  console.log(JSON.stringify(result, null, 2));
  return result;
}

export async function runRescalePartymallSlicePacksConnected(argv: string[]): Promise<void> {
  await mongoose.connect(getMongoUri());
  try {
    await executeRescalePartymallSlicePacksCli(argv);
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
  runRescalePartymallSlicePacksConnected(process.argv.slice(2)).catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    process.exitCode = 1;
  });
}
