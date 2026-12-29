import {
  type Product,
  type PriceRecord,
  currentFor,
  meets,
  money,
} from "./prices.ts";

export type PriceTone = "excellent" | "promo" | "normal" | "high" | "unknown";
export type Verdict = {
  tone: PriceTone;
  label: string;
  recommendation: string;
  detail: string;
  rank: number;
  discount: number | null;
  usual: number | null;
};
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const verified = (r: PriceRecord) =>
  r.status === "available" || r.status === "expired";
const ambiguous = (r: PriceRecord) =>
  r.comparable === false ||
  !ISO_DAY.test(r.date) ||
  !Number.isFinite(Date.parse(r.date)) ||
  new Date(r.date).toISOString().slice(0, 10) !== r.date ||
  !Number.isFinite(r.amount) ||
  r.amount <= 0;
export function comparable(r: PriceRecord) {
  return verified(r) && !ambiguous(r);
}
export function allFor(records: PriceRecord[], p: Product) {
  return records.filter((r) => r.productId === p.id);
}
export function visibleHistory(records: PriceRecord[], p: Product) {
  const current = currentFor(records, p.id);
  const rows = allFor(records, p).map((r) => ({
    ...r,
    status: (r.current && r.id !== current?.id && r.status === "available"
      ? "expired"
      : r.status) as PriceRecord["status"],
  }));
  // Same-day identical price observations are grouped for readability; the raw records remain stored.
  const byKey = new Map<string, PriceRecord>();
  for (const r of rows.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
    const key = JSON.stringify([
      r.id === current?.id ? "current" : "history",
      r.date,
      r.store,
      r.amount,
      r.status,
      r.isPromo,
      r.url,
      r.comparable,
      r.regular,
      r.coupon,
      r.note,
    ]);
    if (!byKey.has(key)) byKey.set(key, r);
  }
  return [...byKey.values()].sort(
    (a, b) =>
      (b.id === current?.id ? 1 : 0) - (a.id === current?.id ? 1 : 0) ||
      b.date.localeCompare(a.date) ||
      b.checkedAt.localeCompare(a.checkedAt),
  );
}
export function bestRecorded(records: PriceRecord[], p: Product) {
  if (p.reference) return null;
  const rs = allFor(records, p).filter(comparable);
  return rs.length ? rs.reduce((a, b) => (a.amount <= b.amount ? a : b)) : null;
}
export function couponFor(r: PriceRecord | undefined) {
  if (!r || r.status !== "available" || !r.isPromo) return null;
  return !ambiguous(r) && r.current ? (r.coupon ?? null) : null;
}
export function assess(
  records: PriceRecord[],
  p: Product,
  r: PriceRecord | undefined,
): Verdict {
  const discount =
    r?.regular && r.regular > r.amount
      ? Math.round((1 - r.amount / r.regular) * 1000) / 10
      : null;
  // Use non-promotional observed prices rather than merchant list-price claims.
  // Compare only an exact product and use one observation per date.
  const daily = new Map<string, number>();
  if (!p.reference)
    for (const x of allFor(records, p).filter(
      (x) =>
        x.id !== r?.id &&
        comparable(x) &&
        !x.isPromo &&
        ISO_DAY.test(x.date) &&
        (!r || x.date < r.date),
    )) {
      daily.set(x.date, Math.min(daily.get(x.date) ?? Infinity, x.amount));
    }
  const vals = [...daily.values()].sort((a, b) => a - b);
  const usual =
    vals.length >= 3
      ? (vals[Math.floor((vals.length - 1) / 2)] +
          vals[Math.ceil((vals.length - 1) / 2)]) /
        2
      : null;
  const base = { discount, usual };
  if (!r)
    return {
      ...base,
      tone: "unknown",
      label: "Em pesquisa",
      recommendation: "Aguardar",
      detail: "Ainda não há um preço verificado.",
      rank: 5,
    };
  if (r.status !== "available" || p.reference || ambiguous(r))
    return {
      ...base,
      discount: null,
      tone: "unknown",
      label: r.status === "expired" ? "Oferta encerrada" : "Sem avaliação",
      recommendation: "Aguardar",
      detail: "A avaliação exige oferta disponível e condições comparáveis.",
      rank: 5,
    };
  if (usual === null)
    return {
      ...base,
      tone: "unknown",
      label: "Histórico insuficiente",
      recommendation: "Aguardar",
      detail:
        "São necessários três dias anteriores com preços comparáveis sem promoção.",
      rank: 4,
    };
  // Os limites são comparados antes de arredondar o percentual exibido.
  const cents = Math.round(r.amount * 100);
  const median2 = Math.round(usual * 200);
  const low = cents * 200 < median2 * 90;
  const high = cents * 200 > median2 * 110;
  const difference = Math.abs(1 - r.amount / usual).toLocaleString("pt-BR", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const report =
    difference +
    (low ? " abaixo" : " acima") +
    " da mediana de " +
    money(usual, p.currency) +
    " (" +
    vals.length +
    " dias).";
  if (low && meets(p, r.amount))
    return {
      ...base,
      tone: "excellent",
      label: "Excelente oferta",
      recommendation: "Comprar",
      detail: report,
      rank: 0,
    };
  if (low)
    return {
      ...base,
      tone: "promo",
      label: "Boa promoção",
      recommendation: "Aguardar",
      detail: (p.target === null ? "Defina uma meta. " : "") + report,
      rank: 1,
    };
  if (high)
    return {
      ...base,
      tone: "high",
      label: "Preço alto",
      recommendation: "Aguardar",
      detail: report,
      rank: 3,
    };
  return {
    ...base,
    tone: "normal",
    label: "Preço normal",
    recommendation: "Aguardar",
    detail:
      "Dentro da faixa de 10% da mediana de " + money(usual, p.currency) + ".",
    rank: 2,
  };
}
export function graphSeries(records: PriceRecord[], p: Product) {
  const dates = new Map<
    string,
    { date: string; price: number | null; backorder: number | null }
  >();
  for (const r of allFor(records, p)) {
    if (
      !ISO_DAY.test(r.date) ||
      ambiguous(r) ||
      (!comparable(r) && r.status !== "backorder")
    )
      continue;
    const day = dates.get(r.date) ?? {
      date: r.date,
      price: null,
      backorder: null,
    };
    if (r.status === "backorder")
      day.backorder = Math.min(day.backorder ?? Infinity, r.amount);
    else day.price = Math.min(day.price ?? Infinity, r.amount);
    dates.set(r.date, day);
  }
  return [...dates.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function distance(p: Product, r: PriceRecord | undefined) {
  return r && p.target !== null
    ? Math.max(
        0,
        (Math.round(r.amount * 100) -
          Math.round(p.target * 100) +
          (p.strict ? 1 : 0)) /
          (p.target * 100),
      )
    : Infinity;
}

export function dashboard(
  products: Product[],
  records: PriceRecord[],
  filter: string,
  sort: string,
) {
  const entries = products.map((p) => {
    const r = currentFor(records, p.id);
    return {
      p,
      r,
      v: assess(records, p, r),
      best: bestRecorded(records, p),
      history: visibleHistory(records, p),
    };
  });
  const latest = entries
    .map(({ r }) => r)
    .filter((r): r is PriceRecord => !!r)
    .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))[0];
  const count = entries.filter(
    ({ p, r }) =>
      r?.status === "available" && comparable(r) && meets(p, r.amount),
  ).length;
  const sorted = entries
    .filter(({ p }) => filter === "all" || p.currency === filter)
    .sort((a, b) => {
      const gap = distance(a.p, a.r) - distance(b.p, b.r);
      switch (sort) {
        case "opportunity":
          return a.v.rank - b.v.rank || gap || 0;
        case "closest":
          return gap || 0;
        case "recent":
          return (b.r?.checkedAt ?? "").localeCompare(a.r?.checkedAt ?? "");
        default:
          return 0;
      }
    });
  return { latest, count, sorted };
}
export type Entry = ReturnType<typeof dashboard>["sorted"][number];
