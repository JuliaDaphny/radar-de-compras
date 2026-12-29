import { z } from "zod";
import { PRODUCTS } from "./demo.ts";
import { today } from "./prices.ts";

const amount = z.number().min(0.01).max(9999999.99).multipleOf(0.01);
const instant = z.iso.datetime({ offset: true });
const link = z
  .url({ protocol: /^https$/ })
  .max(1024)
  .refine((v) => {
    if (!URL.canParse(v)) return false;
    const url = new URL(v);
    return !url.username && !url.password;
  }, "Use HTTPS sem credenciais.");
export const observation = z
  .strictObject({
    productId: z.enum(PRODUCTS.map((p) => p.id)),
    amount,
    regular: amount.nullish(),
    date: z.iso.date().refine((s) => s <= today(), "Data futura."),
    store: z.string().trim().min(1).max(80),
    url: link.nullish(),
    status: z.enum([
      "available",
      "backorder",
      "unavailable",
      "expired",
      "unconfirmed",
    ]),
    note: z.string().trim().max(320).default(""),
    isPromo: z.boolean().default(false),
    current: z.boolean().default(false),
    coupon: z
      .string()
      .regex(/^[\w-]{3,32}$/)
      .nullish(),
    expiresAt: instant.nullish(),
    comparable: z.boolean().default(false),
  })
  .refine((r) => !r.coupon || r.isPromo, "Cupom exige promoção anunciada.");
export type Observation = z.infer<typeof observation>;
export const recordSchema = observation.safeExtend({
  id: z.string().min(1).max(96),
  checkedAt: instant,
  comparable: z.boolean().default(true),
});
export const settingsSchema = z.object({
  rates: z.object({
    rate: z.number().min(0.0001).max(1000),
    fee: z.number().min(0).max(1000),
    extra: z.number().min(0).max(1000),
  }),
  goals: z.record(z.string(), amount.nullable()),
  local: z.array(recordSchema).max(500),
});
export type Settings = z.infer<typeof settingsSchema>;
