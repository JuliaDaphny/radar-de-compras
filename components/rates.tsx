"use client";
import { useState } from "react";
import { type Rates } from "../lib/prices";
export default function RateSettings({
  rates,
  save,
}: {
  rates: Rates;
  save: (rates: Rates) => void;
}) {
  const [message, setMessage] = useState("");
  return (
    <form
      className="rate"
      onChange={() => setMessage("")}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          rate: Number(f.get("rate")),
          fee: Number(f.get("fee")),
          extra: Number(f.get("extra")),
        });
        setMessage("Conversão atualizada.");
      }}
    >
      <h3>Compras internacionais</h3>
      <div className="rate-fields" key={JSON.stringify(rates)}>
        <label>
          Dólar em reais
          <input
            name="rate"
            type="number"
            step=".0001"
            min=".0001"
            max="1000"
            defaultValue={rates.rate}
            required
          />
        </label>
        <label>
          Acréscimo 1 (%)
          <input
            name="fee"
            type="number"
            min="0"
            max="1000"
            step=".01"
            defaultValue={rates.fee}
            required
          />
        </label>
        <label>
          Acréscimo 2 (%)
          <input
            name="extra"
            type="number"
            min="0"
            max="1000"
            step=".01"
            defaultValue={rates.extra}
            required
          />
        </label>
        <button className="buy">Aplicar conversão</button>
        <span role="status">{message}</span>
      </div>
      <span>
        Estimativa em reais com dois acréscimos sucessivos. O preço de
        referência e a meta continuam em dólares.
      </span>
    </form>
  );
}
