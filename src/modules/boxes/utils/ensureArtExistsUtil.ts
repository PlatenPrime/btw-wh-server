import { Art } from "../../arts/models/Art.js";

export const ensureArtExistsUtil = async (artikul: string): Promise<boolean> => {
  const art = await Art.findOne({ artikul }).select("_id").lean();
  return Boolean(art);
};
