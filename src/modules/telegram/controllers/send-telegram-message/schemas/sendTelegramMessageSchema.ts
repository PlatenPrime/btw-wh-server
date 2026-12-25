import { z } from "zod";
import { TELEGRAM_MANUAL_MESSAGE_MAX_CHARS } from "../../../constants/telegramDestinations.js";

const telegramMessageField = z
  .string()
  .trim()
  .min(1, "Message is required")
  .max(
    TELEGRAM_MANUAL_MESSAGE_MAX_CHARS,
    `Message must be at most ${TELEGRAM_MANUAL_MESSAGE_MAX_CHARS} characters`,
  );

const chatDestinationSchema = <
  TDestination extends "platen" | "defs" | "analytics" | "warehouse" | "kasa",
>(
  destination: TDestination,
) =>
  z
    .object({
      destination: z.literal(destination),
      message: telegramMessageField,
    })
    .strict();

const userDestinationSchema = z
  .object({
    destination: z.literal("user"),
    message: telegramMessageField,
    username: z.string().trim().min(1, "Username is required"),
  })
  .strict();

export const sendTelegramMessageSchema = z.discriminatedUnion("destination", [
  chatDestinationSchema("platen"),
  chatDestinationSchema("defs"),
  chatDestinationSchema("analytics"),
  chatDestinationSchema("warehouse"),
  chatDestinationSchema("kasa"),
  userDestinationSchema,
]);

export type SendTelegramMessageInput = z.infer<typeof sendTelegramMessageSchema>;
