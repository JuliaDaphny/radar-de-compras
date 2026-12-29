import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";
export const priceRecords = sqliteTable("price_records", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  amount: real("amount").notNull(),
  regular: real("regular"),
  date: text("date").notNull(),
  store: text("store").notNull(),
  url: text("url"),
  status: text("status").notNull(),
  note: text("note").notNull(),
  isPromo: integer("is_promo", { mode: "boolean" }).notNull(),
  current: integer("current", { mode: "boolean" }).notNull(),
  checkedAt: text("checked_at").notNull(),
  coupon: text("coupon"),
  expiresAt: text("expires_at"),
  comparable: integer("comparable", { mode: "boolean" }).notNull(),
});
