"use client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Product, PriceRecord, money, dateText } from "../lib/prices";
import { graphSeries } from "../lib/opportunities";

export default function PriceChart({
  product,
  records,
}: {
  product: Product;
  records: PriceRecord[];
}) {
  const points = graphSeries(records, product).map((r) => ({
    ...r,
    time: Date.parse(r.date + "T12:00:00Z"),
  }));
  const prices = points.flatMap((r) =>
    [r.price, r.backorder].filter((v): v is number => v !== null),
  );
  if (product.target !== null) prices.push(product.target);
  const min = prices.length ? Math.floor(Math.min(...prices) * 0.92) : 0;
  const max = prices.length ? Math.ceil(Math.max(...prices) * 1.07) : 1;
  const hasBackorder = points.some((r) => r.backorder !== null);
  const hasPrice = points.some((r) => r.price !== null);
  return (
    <section className="plot" aria-label="Evolução dos preços verificados">
      <div className="plot-heading">
        <h3>Evolução de preços</h3>
        <span>{product.currency === "USD" ? "USD" : "BRL"}</span>
      </div>
      {points.length === 0 ? (
        <p className="chart-empty">
          Ainda não há preços com data completa para o gráfico.
        </p>
      ) : (
        <>
          <div className="plot-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={points}
                margin={{ top: 12, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid stroke="#ecebf2" vertical={false} />
                <XAxis
                  dataKey="time"
                  type="number"
                  domain={
                    points.length === 1
                      ? [points[0].time - 86400000, points[0].time + 86400000]
                      : ["dataMin", "dataMax"]
                  }
                  tickFormatter={(t) =>
                    new Date(t).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      timeZone: "UTC",
                    })
                  }
                  tick={{ fontSize: 12, fill: "#67697c" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={22}
                />
                <YAxis
                  width={57}
                  domain={[min, max]}
                  tick={{ fontSize: 12, fill: "#67697c" }}
                  tickFormatter={(n) =>
                    new Intl.NumberFormat("pt-BR", {
                      maximumFractionDigits: 0,
                      notation: n >= 1000 ? "compact" : "standard",
                    }).format(n)
                  }
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value, name) => [
                    money(Number(value), product.currency),
                    name === "price"
                      ? "Menor preço registrado"
                      : "Sob encomenda",
                  ]}
                  labelFormatter={(t) =>
                    dateText(new Date(Number(t)).toISOString().slice(0, 10))
                  }
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #e5e6ed",
                    fontSize: 13,
                  }}
                />
                {product.target !== null && (
                  <ReferenceLine
                    y={product.target}
                    stroke="#218654"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                  />
                )}
                {hasPrice && (
                  <Line
                    type="linear"
                    dataKey="price"
                    stroke="#5745bf"
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: "#5745bf",
                      stroke: "white",
                      strokeWidth: 1.5,
                    }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                )}
                {hasBackorder && (
                  <Line
                    type="linear"
                    dataKey="backorder"
                    stroke="#ab741d"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{
                      r: 4,
                      fill: "#ab741d",
                      stroke: "white",
                      strokeWidth: 1.5,
                    }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            {hasPrice && (
              <span>
                <i className="legend-price" />
                Preço registrado
              </span>
            )}
            {hasBackorder && (
              <span>
                <i className="legend-backorder" />
                Encomenda
              </span>
            )}
            {product.target !== null && (
              <span>
                <i className="legend-goal" />
                Meta {product.strict ? "abaixo de " : ""}
                {money(product.target, product.currency)}
              </span>
            )}
          </div>
          <p className="chart-note">
            {product.reference
              ? "O gráfico reúne referências de modelos e condições de pagamento diferentes. "
              : "Um menor preço por dia registrado. "}
            {points.length === 1
              ? "Apenas uma data comparável até agora. "
              : ""}
            Valores sem estoque, não confirmados ou sem data completa ficam fora
            do gráfico.
          </p>
        </>
      )}
    </section>
  );
}
