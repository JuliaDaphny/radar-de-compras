"use client";
import { useState } from "react";
import {
  Clock,
  History,
  Check,
  Store,
  Tag,
  Copy,
  Pencil,
  ExternalLink,
} from "lucide-react";
import {
  type Product,
  type Rates,
  formatCheck,
  displayDate,
  labels,
  meets,
  money,
  convert,
} from "../lib/prices";
import { type Entry, couponFor, comparable } from "../lib/opportunities";
function ProductPhoto({ p }: { p: Product }) {
  return (
    <div className="product-photo" aria-hidden="true">
      <span
        className="catalog-item"
        style={{
          backgroundPosition:
            ((p.photo % 4) * 100) / 3 + "% " + (p.photo >= 4 ? 100 : 0) + "%",
        }}
      />
    </div>
  );
}
function Coupon({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="coupon">
      <Tag size={16} />
      <div>
        <span>Cupom</span>
        <strong>{code}</strong>
        {error && <small role="status">Selecione o código para copiar.</small>}
      </div>
      <button
        className="copy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setError(false);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            setError(true);
          }
        }}
        aria-label={"Copiar cupom " + code}
      >
        {copied ? <Check size={17} /> : <Copy size={17} />}{" "}
        {copied ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
export default function ProductCard({
  entry,
  show,
  rates,
  setGoal,
}: {
  entry: Entry;
  show: (p: Product) => void;
  rates: Rates;
  setGoal: (goal: number | null) => void;
}) {
  const { p, r, v, best, history } = entry;
  const [editing, setEditing] = useState(false);
  const hit =
    !!r && meets(p, r.amount) && comparable(r) && r.status === "available";
  const delta =
    r && p.target !== null
      ? Math.max(0, r.amount - p.target + (p.strict ? 0.01 : 0))
      : 0;
  const goal = p.strict ? "Abaixo de " : "Até ";
  const code = couponFor(r);
  return (
    <article className={"product tone-" + v.tone} key={p.id}>
      <div className="product-top">
        <ProductPhoto p={p} />
        <div className="product-name">
          <span className="brand">
            {p.brand} <span>· {p.currency === "USD" ? "EUA" : "Brasil"}</span>
          </span>
          <h3>{p.name}</h3>
          <p>{p.specs}</p>
        </div>
      </div>
      <div className="divider" />
      <div className="price-head">
        <span>
          {r?.status === "available"
            ? "Preço atual"
            : "Último preço registrado"}
        </span>
        <span className={"availability " + (r?.status ?? "unconfirmed")}>
          <span className="status-dot" />
          {r ? labels[r.status] : "Em pesquisa"}
        </span>
      </div>
      <div className="price-line">
        <strong>{r ? money(r.amount, p.currency) : "A pesquisar"}</strong>
        {r?.status === "available" && r.regular && r.regular > r.amount && (
          <del>{money(r.regular, p.currency)}</del>
        )}
      </div>
      <div className="price-classification">
        <span className={"quality " + v.tone}>{v.label}</span>
        {v.discount !== null && (
          <span className="discount">
            −{v.discount.toLocaleString("pt-BR")}% anunciado pela loja
          </span>
        )}
      </div>
      {p.currency === "USD" && r && (
        <div className="converted">
          ≈ {money(convert(r.amount, rates), "BRL")}{" "}
          <span>
            com {rates.fee}% e {rates.extra}%
          </span>
        </div>
      )}
      {r ? (
        <div className="deal">
          <div className="store-name">
            <Store size={16} />
            <span>{r.store}</span>
          </div>
          <div className="deal-date">
            <Clock size={14} />
            {formatCheck(r.checkedAt)}
          </div>
        </div>
      ) : (
        <div className="deal">Sem preço verificado ainda</div>
      )}
      {code && <Coupon code={code} />}
      <div className="metrics">
        <div>
          <span>Meta de compra</span>
          <strong>
            {p.target === null
              ? "A definir"
              : goal + money(p.target, p.currency)}
          </strong>
        </div>
        <div>
          <span>Menor preço histórico</span>
          <strong className="best-price">
            {best ? money(best.amount, p.currency) : "Sem registro"}
          </strong>
          {best && <small>{displayDate(best)}</small>}
        </div>
      </div>
      <div className="decision">
        <div className="decision-main">
          <span className={"decision-icon " + v.tone}>
            {hit ? <Check size={17} /> : <Clock size={17} />}
          </span>
          <strong>{v.recommendation}</strong>
          {p.target !== null && r?.status === "available" && comparable(r) && (
            <span className="decision-delta">
              {hit
                ? "Na meta"
                : delta > 0
                  ? "Falta " + money(delta, p.currency)
                  : "Na meta"}
            </span>
          )}
        </div>
        <p>{v.detail}</p>
      </div>

      {editing && (
        <form
          className="entry goal"
          onSubmit={(e) => {
            e.preventDefault();
            const price = new FormData(e.currentTarget).get("price");
            setGoal(price ? Number(price) : null);
            setEditing(false);
          }}
        >
          <label>
            Meta em {p.currency} (vazio para remover)
            <input
              name="price"
              type="number"
              min=".01"
              max="9999999.99"
              step=".01"
              autoFocus
              defaultValue={p.target ?? ""}
            />
          </label>
          <button type="submit" className="buy">
            Salvar meta
          </button>
        </form>
      )}
      <div className="actions">
        <button
          className="buy"
          onClick={() => setEditing(!editing)}
          aria-expanded={editing}
        >
          <Pencil size={15} />
          {editing
            ? "Cancelar"
            : p.target === null
              ? "Definir meta"
              : "Editar meta"}
        </button>
        <button className="history" onClick={() => show(p)}>
          <History size={16} /> Histórico <span>{history.length}</span>
        </button>
      </div>
      {r?.url && r.status === "available" && (
        <a
          className="official"
          target="_blank"
          rel="noopener noreferrer"
          href={r.url}
        >
          Ver oferta <ExternalLink size={14} />
        </a>
      )}
    </article>
  );
}
