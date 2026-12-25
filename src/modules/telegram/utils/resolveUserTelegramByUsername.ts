import User from "../../auth/models/User.js";

export type ResolveUserTelegramResult =
  | { status: "ok"; telegram: string }
  | { status: "user_not_found" }
  | { status: "telegram_missing" };

export const resolveUserTelegramByUsername = async (
  username: string,
): Promise<ResolveUserTelegramResult> => {
  const user = await User.findOne({ username: username.trim() }).select("telegram").lean();
  if (!user) {
    return { status: "user_not_found" };
  }

  const telegram = user.telegram?.trim();
  if (!telegram) {
    return { status: "telegram_missing" };
  }

  return { status: "ok", telegram };
};
