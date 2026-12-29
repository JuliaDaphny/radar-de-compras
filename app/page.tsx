"use client";
import { useEffect, useRef, useState, lazy, Suspense } from "react";

import {
  Bell,
  Clock,
  ShoppingBag,
  RefreshCw,
  Target,
  Info,
  ChevronDown,
} from "lucide-react";
import { PRODUCTS, INITIAL } from "../lib/demo";
import {
  type PriceRecord,
  type Product,
  expire,
  defaults,
  formatCheck,
} from "../lib/prices";
import { type Settings, settingsSchema, recordSchema } from "../lib/validation";
import { dashboard } from "../lib/opportunities";
import ProductCard from "../components/product-card";
import RateSettings from "../components/rates";

const HistoryDialog = lazy(() => import("../components/history-dialog"));

const KEY = "radar.demo.v1";
const initial: Settings = { goals: {}, local: [], rates: defaults };
export default function Home() {
  const [source, setSource] = useState(INITIAL);
  const [prefs, setPrefs] = useState<Settings>(initial);
  const [warning, setWarning] = useState(false);
  const [offline, setOffline] = useState(false);
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("opportunity");

  const busy = useRef(false);
  async function refresh() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const res = await fetch("/api/prices", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { records: unknown };
      setSource(recordSchema.array().max(5000).parse(data.records));
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      busy.current = false;
      setLoading(false);
      setNow(Date.now());
    }
  }
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setPrefs(settingsSchema.parse(JSON.parse(saved)));
    } catch {
      setWarning(true);
    }
    void refresh();
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  function update(next: Settings) {
    setPrefs(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setWarning(false);
    } catch {
      setWarning(true);
    }
  }
  const products = PRODUCTS.map((p) =>
    Object.hasOwn(prefs.goals, p.id) ? { ...p, target: prefs.goals[p.id] } : p,
  );
  const records = expire([...prefs.local, ...source], now);
  const { count, latest, sorted } = dashboard(products, records, filter, sort);
  function add(row: PriceRecord) {
    if (prefs.local.length >= 500) return false;
    update({ ...prefs, local: [recordSchema.parse(row), ...prefs.local] });
    return true;
  }
  return (
    <main className="shell">
      <header className="masthead">
        <div className="identity">
          <span className="logo">
            <ShoppingBag size={23} />
          </span>
          <span>
            Radar <strong>de Compras</strong>
          </span>
        </div>
        <span className="demo-label">
          <span className="dot" /> Dados demonstrativos
        </span>
      </header>
      <section className="intro">
        <div>
          <h1>Compre na hora certa.</h1>
          <p className="lead">
            Compare o último preço com o histórico e veja quanto falta para a
            sua meta.
          </p>
        </div>
        <button className="refresh" onClick={refresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? "spin" : ""} />{" "}
          {loading ? "Atualizando…" : "Atualizar painel"}
        </button>
      </section>
      <section className="summary" aria-label="Resumo">
        <div>
          <span className="summary-icon">
            <Bell size={19} />
          </span>
          <div>
            <small>Produtos acompanhados</small>
            <strong>
              {PRODUCTS.length} <span>produtos</span>
            </strong>
          </div>
        </div>
        <div>
          <span className="summary-icon green">
            <Target size={19} />
          </span>
          <div>
            <small>Ofertas na meta</small>
            <strong>
              {count} <span>{count === 1 ? "disponível" : "disponíveis"}</span>
            </strong>
          </div>
        </div>
        <div>
          <span className="summary-icon">
            <Clock size={19} />
          </span>
          <div>
            <small>Última atualização</small>
            <strong className="summary-date">
              {latest ? formatCheck(latest.checkedAt) : "—"}
            </strong>
          </div>
        </div>
      </section>

      {offline && (
        <p className="connection-warning" role="status">
          <Info size={18} /> Fonte indisponível. Os dados exibidos podem estar
          desatualizados.
        </p>
      )}
      {warning && (
        <p className="connection-warning" role="alert">
          Não foi possível acessar as preferências locais. As alterações podem
          durar apenas nesta sessão.
        </p>
      )}
      <div className="section-head">
        <h2>Produtos</h2>
        <div className="filter-controls">
          <div className="filters" aria-label="País">
            <button
              aria-pressed={filter === "all"}
              className={filter === "all" ? "selected" : ""}
              onClick={() => setFilter("all")}
            >
              Todos
            </button>
            <button
              aria-pressed={filter === "USD"}
              className={filter === "USD" ? "selected" : ""}
              onClick={() => setFilter("USD")}
            >
              EUA
            </button>
            <button
              aria-pressed={filter === "BRL"}
              className={filter === "BRL" ? "selected" : ""}
              onClick={() => setFilter("BRL")}
            >
              Brasil
            </button>
          </div>
          <label className="select-wrap">
            <select
              aria-label="Ordenar produtos"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="opportunity">Melhores oportunidades</option>
              <option value="closest">Mais próximos da meta</option>
              <option value="recent">Mais recentes</option>
              <option value="original">Ordem original</option>
            </select>
            <ChevronDown size={16} />
          </label>
        </div>
      </div>
      <section className="grid">
        {sorted.map((entry) => (
          <ProductCard
            key={entry.p.id}
            entry={entry}
            show={setSelected}
            rates={prefs.rates}
            setGoal={(goal) =>
              update({
                ...prefs,
                goals: { ...prefs.goals, [entry.p.id]: goal },
              })
            }
          />
        ))}
      </section>
      <footer>
        <div className="footer-top">
          <Info size={16} />
          <span>
            Catálogo fictício. As simulações manuais e as metas ficam neste
            navegador.
          </span>
        </div>
        <RateSettings
          rates={prefs.rates}
          save={(rates) => update({ ...prefs, rates })}
        />
        <details className="method">
          <summary>Como os preços são classificados</summary>
          <p>
            A referência é a mediana dos menores preços diários sem promoção em
            pelo menos três dias anteriores. Consideramos apenas o mesmo produto
            em condições de compra equivalentes. Uma oferta expirada pode servir
            como registro histórico.
          </p>
          <p>
            Mais de 10% abaixo da mediana indica boa promoção. Se também atingir
            a meta, a oferta é excelente. Na faixa de ±10%, o preço é normal.
            Acima dessa faixa, é alto. Sem estoque, sem confirmação ou sem base
            suficiente, a recomendação é aguardar.
          </p>
          <p>
            O percentual anunciado compara o preço ao valor informado pela loja.
            Esse número sozinho não comprova economia. A ordenação prioriza a
            classificação e depois a distância até a meta.
          </p>
        </details>
      </footer>
      {selected && (
        <Suspense fallback={<p role="status">Carregando histórico…</p>}>
          <HistoryDialog
            selected={selected}
            records={records}
            close={() => setSelected(null)}
            add={add}
          />
        </Suspense>
      )}
    </main>
  );
}
