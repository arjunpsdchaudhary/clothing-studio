import { z } from "zod";

export const IdSchema = z.string().trim().min(1).max(128);

export const MillimetersSchema = z.number().finite();

export const NonNegativeMillimetersSchema = z
  .number()
  .finite()
  .min(0);

export const PositiveMillimetersSchema = z
  .number()
  .finite()
  .positive();

export const ColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Expected a six-digit hexadecimal color");

export const OpacitySchema = z.number().min(0).max(1);

export const NormalizedNumberSchema = z.number().finite().min(0).max(1);

export const PositiveNormalizedNumberSchema = z
  .number()
  .finite()
  .gt(0)
  .max(1);

// Small tolerance for floating-point geometry comparisons.
export const GEOMETRY_EPSILON_MM = 1e-8;

// Small tolerance for floating-point normalized [0, 1] UV comparisons.
export const NORMALIZED_EPSILON = 1e-8;
