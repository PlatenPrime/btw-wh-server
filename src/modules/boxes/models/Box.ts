import { Document, Model, Schema, Types } from "mongoose";
import { getOrCreateModel } from "../../../utils/getOrCreateModel.js";

export const BOX_ARTIKUL_REGEX = /^\d{4}-\d{4}$/;

export interface IBox extends Document {
  _id: Types.ObjectId;
  artikul: string;
  barcodes: string[];
  quants: number[];
  createdAt: Date;
  updatedAt: Date;
}

const hasUniqueItems = <T>(items: T[]): boolean => new Set(items).size === items.length;

const boxSchema = new Schema<IBox>(
  {
    artikul: {
      type: String,
      required: true,
      match: BOX_ARTIKUL_REGEX,
    },
    barcodes: {
      type: [String],
      required: true,
      validate: {
        validator(value: unknown) {
          if (!Array.isArray(value) || value.length === 0) return false;
          if (!value.every((item) => typeof item === "string" && item.trim().length > 0)) {
            return false;
          }
          return hasUniqueItems(value);
        },
        message: "barcodes must be a non-empty array of unique non-empty strings",
      },
    },
    quants: {
      type: [Number],
      required: true,
      validate: {
        validator(value: unknown) {
          if (!Array.isArray(value) || value.length === 0) return false;
          if (
            !value.every((item) => typeof item === "number" && Number.isFinite(item) && item > 0)
          ) {
            return false;
          }
          return hasUniqueItems(value);
        },
        message: "quants must be a non-empty array of unique positive numbers",
      },
    },
  },
  { timestamps: true },
);

boxSchema.index({ artikul: 1 });
boxSchema.index({ barcodes: 1 }, { unique: true });

/**
 * Box Mongoose model
 * @see IBox
 */
export const Box: Model<IBox> = getOrCreateModel<IBox>("Box", boxSchema, "boxes");
