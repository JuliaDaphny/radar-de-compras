export type Currency = "BRL" | "USD";
export type Status =
  | "available"
  | "backorder"
  | "unavailable"
  | "expired"
  | "unconfirmed";
export type Product = {
  id: string;
  brand: string;
  name: string;
  specs: string;
  currency: Currency;
  target: number | null;
  strict?: boolean;
  reference?: boolean;
  photo: number;
};
export type PriceRecord = {
  id: string;
  productId: string;
  amount: number;
  regular?: number | null;
  date: string;
  store: string;
  url?: string | null;
  status: Status;
  note: string;
  isPromo: boolean;
  current: boolean;
  checkedAt: string;
  coupon?: string | null;
  expiresAt?: string | null;
  comparable?: boolean;
};
export const labels: Record<Status, string> = {
  available: "Disponível",
  backorder: "Sob encomenda",
  unavailable: "Sem estoque",
  expired: "Expirada",
  unconfirmed: "Não confirmada",
};
export const meets = (p: Product, amount: number) =>
  p.target !== null && (p.strict ? amount < p.target : amount <= p.target);
export const money = (amount: number, currency: Currency) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(
    amount,
  );
export const dateText = (value: string) =>
  value.length === 10 ? value.split("-").reverse().join("/") : value;
export const displayDate = (r: PriceRecord) => dateText(r.date);
export const formatCheck = (s: string) => {
  const date = new Date(s);
  return Number.isNaN(date.getTime())
    ? "Data não informada"
    : date
        .toLocaleString("pt-BR", {
          timeZone: "America/Sao_Paulo",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
        .replace(",", " ·");
};
export const today = (date = new Date()) =>
  date.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
export function currentFor(records: PriceRecord[], p: string) {
  return records
    .filter((r) => r.productId === p && r.current)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.checkedAt.localeCompare(a.checkedAt) ||
        b.id.localeCompare(a.id),
    )[0] as PriceRecord | undefined;
}
export function expire(records: PriceRecord[], now: number) {
  return records.map((r) =>
    r.expiresAt &&
    Date.parse(r.expiresAt) <= now &&
    (r.status === "available" || r.status === "backorder")
      ? {
          ...r,
          status: (r.status === "backorder"
            ? "unavailable"
            : "expired") as Status,
        }
      : r,
  );
}
export const defaults = { rate: 5, fee: 8, extra: 5 };
export type Rates = typeof defaults;
export function convert(amount: number, { rate, fee, extra }: Rates) {
  if (
    ![amount, rate, fee, extra].every(Number.isFinite) ||
    amount <= 0 ||
    rate <= 0 ||
    fee < 0 ||
    extra < 0
  )
    throw new RangeError("Valor ou taxa inválida");
  // Inteiros em centavos, câmbio com quatro casas e percentuais em pontos-base.
  const top =
    BigInt(Math.round(amount * 100)) *
    BigInt(Math.round(rate * 10000)) *
    BigInt(10000 + Math.round(fee * 100)) *
    BigInt(10000 + Math.round(extra * 100));
  return Number((top + 500000000000n) / 1000000000000n) / 100;
}
