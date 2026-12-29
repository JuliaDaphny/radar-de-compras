"use client";
import { useRef, useEffect, useState } from "react";
import { X, Plus, Check, Info, ExternalLink, CalendarDays } from "lucide-react";
import {
  type Product,
  type PriceRecord,
  money,
  currentFor,
  displayDate,
  formatCheck,
  labels,
  today,
} from "../lib/prices";
import { visibleHistory } from "../lib/opportunities";
import { observation } from "../lib/validation";
import PriceChart from "./price-chart";
export default function HistoryDialog({
  selected,
  records,
  close,
  add,
}: {
  selected: Product;
  records: PriceRecord[];
  close: () => void;
  add: (row: PriceRecord) => boolean;
}) {
  const [manual, setManual] = useState(false);
  const [historyFilter, setHistoryFilter] = useState("all");
  const [error, setError] = useState("");
  const modal = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const selectedHistory = selected ? visibleHistory(records, selected) : [];
  const displayedHistory = selectedHistory.filter(
    (r) =>
      historyFilter === "all" ||
      (historyFilter === "promo" && r.isPromo) ||
      (historyFilter === "available" && r.status === "available") ||
      (historyFilter === "closed" && r.status !== "available"),
  );

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const raw = {
      productId: selected.id,
      amount: Number(f.get("amount")),
      regular: Number(f.get("regular")) || undefined,
      date: f.get("date"),
      store: f.get("store"),
      url: f.get("url") || undefined,
      status: f.get("status"),
      note: f.get("note"),
      isPromo: f.get("promo") === "on",
      current: f.get("current") === "on",
      coupon: f.get("coupon") || undefined,
      comparable: f.get("comparable") === "on",
    };
    const result = observation.safeParse(raw);
    if (!result.success) {
      setError(
        "Verifique o valor, a data, o link HTTPS e o cupom. Marque promoção se houver cupom.",
      );
      return;
    }
    if (
      !add({
        ...result.data,
        id: crypto.randomUUID(),
        checkedAt: new Date().toISOString(),
      })
    ) {
      setError("Limite de registros locais atingido.");
      return;
    }
    setManual(false);
    setHistoryFilter("all");
  }
  return (
    <dialog
      aria-label="Histórico de preços"
      ref={modal}
      onClose={close}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
    >
      {selected && (
        <div className="dialog-content">
          <div className="modal-header">
            <div>
              <p className="eyebrow">
                {selected.brand} ·{" "}
                {selected.currency === "USD" ? "EUA" : "Brasil"} · Demonstração
              </p>
              <h2>Histórico · {selected.name}</h2>
              <p>
                {selected.target === null
                  ? "Meta de preço a definir"
                  : "Meta: " +
                    (selected.strict ? "abaixo de " : "até ") +
                    money(selected.target, selected.currency)}
              </p>
            </div>
            <button
              aria-label="Fechar histórico"
              className="close"
              onClick={close}
            >
              <X size={23} />
            </button>
          </div>
          <PriceChart product={selected} records={records} />
          <div className="modal-toolbar">
            <span>
              {displayedHistory.length} de {selectedHistory.length} registros
            </span>
            <button className="history" onClick={() => setManual(!manual)}>
              <Plus size={16} /> {manual ? "Cancelar" : "Registrar preço"}
            </button>
          </div>
          <div className="history-filters" aria-label="Filtrar histórico">
            {[
              ["all", "Todos"],
              ["promo", "Promoções"],
              ["available", "Disponíveis"],
              ["closed", "Encerrados / pendentes"],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={historyFilter === id}
                className={historyFilter === id ? "selected" : ""}
                onClick={() => setHistoryFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {manual && (
            <form className="entry" onSubmit={save}>
              <small>Simulação salva apenas neste navegador.</small>
              <div className="form-grid">
                <label>
                  Valor ({selected.currency})
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                  />
                </label>
                <label>
                  Preço anterior (opcional)
                  <input name="regular" type="number" min="0.01" step="0.01" />
                </label>
                <label>
                  Data
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={today()}
                    max={today()}
                  />
                </label>
                <label>
                  Loja
                  <input name="store" required />
                </label>
                <label>
                  Status
                  <select name="status">
                    <option value="available">Disponível</option>
                    <option value="backorder">Sob encomenda</option>
                    <option value="unavailable">Sem estoque</option>
                    <option value="expired">Expirada</option>
                    <option value="unconfirmed">Não confirmada</option>
                  </select>
                </label>
              </div>
              <label>
                Link da oferta ou fonte
                <input
                  name="url"
                  type="url"
                  placeholder="https://… (opcional)"
                />
              </label>
              <label>
                Cupom (opcional)
                <input name="coupon" maxLength={32} />
              </label>
              <label>
                Observações
                <input
                  name="note"
                  maxLength={320}
                  placeholder="Condições ou versão"
                />
              </label>
              <label className="check">
                <input type="checkbox" name="promo" /> Promoção anunciada
              </label>
              <label className="check">
                <input type="checkbox" name="comparable" defaultChecked /> Mesmo
                modelo e condições de compra
              </label>
              <label className="check">
                <input type="checkbox" name="current" /> Atualizar também o
                preço atual
              </label>
              {error && (
                <p role="alert" className="warning">
                  {error}
                </p>
              )}
              <button className="buy" type="submit">
                <Check size={16} /> Salvar registro
              </button>
            </form>
          )}
          <div className="records">
            {displayedHistory.length === 0 && (
              <p className="guidance">Nenhum registro neste filtro.</p>
            )}
            {displayedHistory.map((r) => (
              <div className="record" key={r.id}>
                <div className="record-top">
                  <div className="record-badges">
                    <span className={"record-status " + r.status}>
                      {labels[r.status]}
                    </span>
                    {r.isPromo && (
                      <span className="record-status promo-mark">
                        Promoção anunciada
                      </span>
                    )}
                    {r.id === currentFor(records, selected.id)?.id && (
                      <span className="record-status current-mark">
                        Último registro
                      </span>
                    )}
                  </div>
                  <span>
                    <CalendarDays size={14} /> {displayDate(r)}
                  </span>
                </div>
                <div className="record-main">
                  <div>
                    <strong>{money(r.amount, selected.currency)}</strong>
                    <span>{r.store}</span>
                  </div>
                  {r.url && (
                    <a
                      className="source"
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {r.status === "available"
                        ? "Acessar oferta"
                        : "Ver registro"}{" "}
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                {r.current && (
                  <div className="record-check">
                    Registrado em {formatCheck(r.checkedAt)}
                  </div>
                )}
                <p>{r.note}</p>
              </div>
            ))}
          </div>
          <p className="modal-note">
            <Info size={15} /> Dados demonstrativos. Uma oferta histórica pode
            ter expirado. Valores não confirmados são identificados
            separadamente.
          </p>
        </div>
      )}
    </dialog>
  );
}
