import { dateStringSchema } from "../../sku-reporting/schemas/dateSchema.js";
import { toSliceDate } from "../../../utils/sliceDate.js";

export type RescalePartymallSlicePacksCliArgs = {
  apply: boolean;
  from?: Date;
  until: Date;
};

function readFlagValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

function parseYmd(flag: string, raw: string): Date {
  const parsed = dateStringSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`${flag} must be YYYY-MM-DD`);
  }
  return parsed.data;
}

export function parseRescalePartymallSlicePacksCliArgs(
  argv: string[],
  now: Date = new Date(),
): RescalePartymallSlicePacksCliArgs {
  let from: Date | undefined;
  let until: Date | undefined;
  let apply = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--apply") {
      apply = true;
      continue;
    }
    if (arg === "--from") {
      from = parseYmd("--from", readFlagValue(argv, i, "--from"));
      i += 1;
      continue;
    }
    if (arg === "--until") {
      until = parseYmd("--until", readFlagValue(argv, i, "--until"));
      i += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  const resolvedUntil = until ?? toSliceDate(now);
  if (from && from.getTime() > resolvedUntil.getTime()) {
    throw new Error("--from must be <= --until");
  }

  return {
    apply,
    until: resolvedUntil,
    ...(from ? { from } : {}),
  };
}
