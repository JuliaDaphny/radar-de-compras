import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type PriceRecord,
  type Product,
  convert,
  currentFor,
  defaults,
  expire,
  meets,
} from "../lib/prices.ts";
import {
  assess,
  graphSeries,
  visibleHistory,
  couponFor,
  bestRecorded,
  dashboard,
  distance,
} from "../lib/opportunities.ts";
import { PRODUCTS, INITIAL } from "../lib/demo.ts";
import { recordSchema, observation } from "../lib/validation.ts";

const p: Product = { ...PRODUCTS[0], target: 85 };
const row = (
  amount: number,
  day = 5,
  extra: Partial<PriceRecord> = {},
): PriceRecord => ({
  id: "day" + day,
  productId: p.id,
  store: "Exemplo",
  amount,
  date: "2025-04-0" + day,
  checkedAt: "2025-04-0" + day + "T12:00:00Z",
  note: "",
  status: "available",
  current: day === 5,
  isPromo: false,
  ...extra,
});
const history = [row(98, 1), row(120, 2), row(100, 3)];
const verdict = (amount: number, changes: Partial<PriceRecord> = {}) =>
  assess(history, p, row(amount, 5, changes));
test("cada exemplo é válido, único e sem links externos", () => {
  assert.equal(new Set(INITIAL.map((x) => x.id)).size, INITIAL.length);
  for (const r of INITIAL) {
    recordSchema.parse(r);
    assert.equal(r.url, undefined);
  }
  assert.equal(PRODUCTS.length, 8);
});
test("oferta excelente exige mediana, estoque e meta", () => {
  assert.equal(verdict(85).tone, "excellent");
  assert.equal(verdict(85).recommendation, "Comprar");
  assert.equal(verdict(86).tone, "promo");
  assert.equal(verdict(86).recommendation, "Aguardar");
});
test("limites exatos de 10% pertencem à faixa normal", () => {
  for (const x of [90, 100, 110]) assert.equal(verdict(x).tone, "normal");
  assert.equal(verdict(89.99).tone, "promo");
  assert.equal(verdict(110.01).tone, "high");
});
test("uma etiqueta e uma meta não compensam falta de histórico", () => {
  const v = assess(
    history.slice(0, 2),
    p,
    row(60, 5, { isPromo: true, regular: 120 }),
  );
  assert.equal(v.tone, "unknown");
  assert.equal(v.discount, 50);
  assert.equal(v.recommendation, "Aguardar");
});
test("a loja pode anunciar desconto com preço historicamente alto", () => {
  const v = verdict(120, { regular: 150, isPromo: true });
  assert.equal(v.tone, "high");
  assert.equal(v.discount, 20);
  assert.equal(verdict(100, { regular: 99 }).discount, null);
});
test("uma mínima por dia, sem observações futuras ou da própria data", () => {
  const v = assess(
    [
      ...history,
      row(125, 1, { id: "extra" }),
      row(105, 4),
      row(20, 5, { id: "outra" }),
      row(11, 6),
    ],
    p,
    row(77),
  );
  assert.equal(v.usual, 102.5);
});
test("promoções, dados ambíguos e outro modelo ficam fora da mediana", () => {
  for (const extra of [
    { isPromo: true },
    { comparable: false },
    { status: "unavailable" as const },
    { productId: "outra" },
    { date: "2025-02-30" },
  ]) {
    assert.equal(
      assess([...history.slice(0, 2), row(90, 3, extra)], p, row(60)).usual,
      null,
    );
  }
});
test("histórico confirmado pode incluir uma campanha encerrada", () => {
  assert.equal(
    bestRecorded(
      [
        row(5, 1, { status: "unconfirmed" }),
        row(12, 2, { status: "expired" }),
        row(1, 3, { status: "backorder" }),
      ],
      p,
    )?.amount,
    12,
  );
});
test("estoques bloqueados e oferta expirada nunca sugerem compra ou cupom", () => {
  for (const status of [
    "expired",
    "unconfirmed",
    "unavailable",
    "backorder",
  ] as const) {
    assert.equal(verdict(45, { status }).recommendation, "Aguardar");
    assert.equal(
      couponFor(row(45, 5, { status, isPromo: true, coupon: "DEMO" })),
      null,
    );
  }
});
test("expiração no instante exato retira o cupom mesmo sem nova coleta", () => {
  const r = row(70, 5, {
    expiresAt: "2025-05-01T00:00:00Z",
    isPromo: true,
    coupon: "DEMO",
  });
  assert.equal(couponFor(expire([r], Date.parse(r.expiresAt!) - 1)[0]), "DEMO");
  const end = expire([r], Date.parse(r.expiresAt!))[0];
  assert.equal(end.status, "expired");
  assert.equal(couponFor(end), null);
});
test("gráfico ordena datas e separa encomenda da menor oferta", () => {
  const data = [
    row(8, 2),
    row(11, 1),
    row(10, 1),
    row(5, 2, { status: "backorder" }),
    row(1, 3, { status: "unavailable" }),
    row(2, 4, { comparable: false }),
  ];
  assert.deepEqual(graphSeries(data, p), [
    { date: "2025-04-01", price: 10, backorder: null },
    { date: "2025-04-02", price: 8, backorder: 5 },
  ]);
});
test("a observação atual mais recente substitui a anterior sem apagar o registro", () => {
  const rs = [
    row(125, 2, { current: true }),
    row(93),
    row(125, 2, { id: "outro", current: true }),
  ];
  assert.equal(currentFor(rs, p.id)?.amount, 93);
  assert.equal(visibleHistory(rs, p).length, 2);
  assert.equal(visibleHistory(rs, p)[1].status, "expired");
});
test("meta estrita exige pelo menos um centavo adicional", () => {
  const strict = { ...p, strict: true };
  assert.equal(meets(strict, 85), false);
  assert.equal(meets(strict, 84.99), true);
  assert.ok(distance(strict, row(85)) > 0);
  assert.equal(assess(history, strict, row(85)).tone, "promo");
});
test("sem meta, sem cotação atual ou sem valores comparáveis", () => {
  assert.equal(assess(history, { ...p, target: null }, row(50)).tone, "promo");
  assert.equal(assess([], p, undefined).tone, "unknown");
  assert.equal(bestRecorded([], p), null);
  assert.equal(distance({ ...p, target: null }, row(81)), Infinity);
});
test("acréscimos são sucessivos e arredondados ao final", () => {
  assert.equal(convert(459, defaults), 2602.53);
  assert.equal(convert(459, { rate: 6, fee: 10, extra: 20 }), 3635.28);
  assert.equal(convert(1, { rate: 1.005, fee: 0, extra: 0 }), 1.01);
  assert.throws(() => convert(5, { ...defaults, fee: -1 }));
});
test("filtros e classificação do catálogo", () => {
  const { sorted, count } = dashboard(PRODUCTS, INITIAL, "all", "opportunity");
  assert.equal(count, 1);
  assert.deepEqual(
    sorted.slice(0, 4).map((e) => e.v.tone),
    ["excellent", "promo", "normal", "high"],
  );
  assert.equal(dashboard(PRODUCTS, INITIAL, "USD", "recent").sorted.length, 3);
  assert.equal(dashboard(PRODUCTS, INITIAL, "BRL", "closest").sorted.length, 5);
});
test("não aceita valores, identificadores, cupons e URLs inválidos", () => {
  const base = {
    productId: p.id,
    amount: 20,
    store: "Teste",
    date: "2025-05-01",
    status: "available",
  };
  for (const edit of [
    { amount: -1 },
    { amount: 0.001 },
    { amount: Infinity },
    { date: "2025-02-30" },
    { date: "2999-01-01" },
    { url: "inválido" },
    { url: "javascript:void(0)" },
    { url: "https://user@example.org" },
    { coupon: "DEMO" },
    { productId: "desconhecido" },
    { admin: true },
  ]) {
    assert.equal(observation.safeParse({ ...base, ...edit }).success, false);
  }
});
