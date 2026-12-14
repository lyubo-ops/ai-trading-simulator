import { useState, type FormEvent } from 'react';
import { probability } from './format';
import type { Asset, SimulationRequest } from './types';

type Props = {
  assets: readonly Asset[];
  defaults: SimulationRequest;
  commission: number;
  running: boolean;
  busy: boolean;
  error: string | null;
  onRun: (request: SimulationRequest) => void;
};

export function SimulationForm({ assets, defaults, commission, running, busy, error, onRun }: Props) {
  const [validation, setValidation] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const request: SimulationRequest = {
      ticker: String(values.get('ticker')),
      start_date: String(values.get('start_date')),
      end_date: String(values.get('end_date')),
      initial_capital: Number(values.get('initial_capital')),
      t_buy: Number(values.get('t_buy')) / 100,
      t_sell: Number(values.get('t_sell')) / 100,
      max_position_pct: Number(values.get('max_position_pct')) / 100,
      max_drawdown_limit: Number(values.get('max_drawdown_limit')) / 100,
    };

    if (request.start_date >= request.end_date) {
      setValidation('Крайната дата трябва да е след началната.');
      return;
    }
    if (request.t_sell >= request.t_buy) {
      setValidation('Прагът за продажба трябва да е по-нисък от прага за покупка.');
      return;
    }
    if (request.initial_capital <= 0) {
      setValidation('Началният капитал трябва да е над 0.');
      return;
    }
    if (request.max_position_pct <= 0) {
      setValidation('Максималната позиция трябва да е над 0%.');
      return;
    }
    setValidation(null);
    onRun(request);
  }

  const groups = [
    { type: 'CRYPTO', label: 'Криптовалути' },
    { type: 'STOCK', label: 'Акции' },
  ] as const;
  const message = validation ?? error;

  return (
    <form className="panel settings" aria-labelledby="settings-title" onSubmit={submit}>
      <h2 id="settings-title">Настройки</h2>
      <label className="field">
        Актив
        <select name="ticker" defaultValue={defaults.ticker} required>
          {groups.map(group => (
            <optgroup key={group.type} label={group.label}>
              {assets.filter(asset => asset.asset_type === group.type).map(asset => (
                <option key={asset.ticker} value={asset.ticker}>{asset.ticker} · {asset.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <fieldset>
        <legend>Период на данните</legend>
        <div className="date-fields">
          <label className="field">
            От
            <input type="date" name="start_date" min="2021-01-01" max="2025-12-30" defaultValue={defaults.start_date} required />
          </label>
          <label className="field">
            До
            <input type="date" name="end_date" min="2021-01-02" max="2025-12-31" defaultValue={defaults.end_date} required />
          </label>
        </div>
      </fieldset>

      <label className="field">
        Начален капитал
        <span className="unit-input">
          <input aria-label="Начален капитал в долари" type="number" name="initial_capital" min="0" max="1000000000000" step="any" defaultValue={defaults.initial_capital} required />
          <span aria-hidden="true">USD</span>
        </span>
      </label>

      <fieldset>
        <legend>Прагове за сигнал</legend>
        <div className="field-pair">
          <label className="field">
            Покупка ≥
            <span className="unit-input">
              <input aria-label="Праг за покупка в проценти" type="number" name="t_buy" min="50" max="99" step="any" defaultValue={defaults.t_buy * 100} required />
              <span aria-hidden="true">%</span>
            </span>
          </label>
          <label className="field">
            Продажба ≤
            <span className="unit-input">
              <input aria-label="Праг за продажба в проценти" type="number" name="t_sell" min="1" max="50" step="any" defaultValue={defaults.t_sell * 100} required />
              <span aria-hidden="true">%</span>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Управление на риска</legend>
        <div className="field-pair">
          <label className="field">
            Макс. позиция
            <span className="unit-input">
              <input aria-label="Максимална позиция в проценти" type="number" name="max_position_pct" min="0" max="25" step="any" defaultValue={defaults.max_position_pct * 100} required />
              <span aria-hidden="true">%</span>
            </span>
          </label>
          <label className="field">
            Лимит за спад
            <span className="unit-input">
              <input aria-label="Лимит за спад в проценти" type="number" name="max_drawdown_limit" min="1" max="99" step="any" defaultValue={defaults.max_drawdown_limit * 100} required />
              <span aria-hidden="true">%</span>
            </span>
          </label>
        </div>
      </fieldset>

      {message && <p className="form-error" role="alert">{message}</p>}
      <button className="run-button" type="submit" disabled={busy}>
        <span className={running ? 'spinner' : 'play-mark'} aria-hidden="true" />
        {running ? 'Изпълнява се…' : 'Стартирай симулация'}
      </button>
      <p className="form-note">Комисионна <b>{probability(commission)}</b> на сделка</p>
    </form>
  );
}
