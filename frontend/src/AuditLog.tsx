import { useId, useState } from 'react';
import { date, percent, price, probability, quantity } from './format';
import type { AuditAction, AuditLogEntry, AuditStatus } from './types';

const actions: Record<AuditAction, string> = {
  BUY: 'Покупка',
  SELL: 'Продажба',
  FORCE_SELL: 'Принуд. продажба',
  FORCE_SELL_AT_OPEN: 'Принуд. продажба при отваряне',
};
const pageSize = 5;
type Filter = 'all' | AuditStatus | 'FORCE_SELL' | 'FORCE_SELL_AT_OPEN';

export function AuditLog({ entries, winRate }: { entries: readonly AuditLogEntry[]; winRate: number | null }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);
  const filterId = useId();
  const recentFirst = [...entries].sort((first, second) => second.signal_date.localeCompare(first.signal_date));
  const filtered = filter === 'all'
    ? recentFirst
    : recentFirst.filter(entry => entry.status === filter || entry.action === filter);
  const pageStart = page * pageSize;
  const visible = filtered.slice(pageStart, pageStart + pageSize);

  return (
    <details className="panel report-disclosure">
      <summary className="report-disclosure-summary">
        <span>Дневник на сделките</span>
        <span className="report-disclosure-meta">{entries.length === 1 ? '1 поръчка' : entries.length + ' поръчки'}</span>
      </summary>
      <div className="audit-panel">
        <div className="panel-heading audit-heading">
          <p>
            {filtered.length === 1 ? '1 поръчка' : filtered.length + ' поръчки'}
            {winRate !== null && ' · Печеливши сделки ' + percent(winRate)}
          </p>
          <div className="audit-filter">
            <label htmlFor={filterId}>Филтър</label>
            <select id={filterId} value={filter} onChange={event => {
              setFilter(event.currentTarget.value as Filter);
              setPage(0);
            }}>
              <option value="all">Всички</option>
              <option value="EXECUTED">Изпълнени</option>
              <option value="REJECTED_BY_RISK">Блокирани</option>
              <option value="FORCE_SELL">{actions.FORCE_SELL}</option>
              <option value="FORCE_SELL_AT_OPEN">{actions.FORCE_SELL_AT_OPEN}</option>
            </select>
          </div>
        </div>

        {visible.length ? (
          <table className="audit-table">
            <thead>
              <tr>
                <th scope="col">Действие</th>
                <th scope="col">Сигнал</th>
                <th scope="col">Изпълнение</th>
                <th scope="col">Цена</th>
                <th scope="col">Статус</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((entry, index) => {
                const executed = entry.status === 'EXECUTED';
                return (
                  <tr key={entry.signal_date + entry.action + (pageStart + index)}>
                    <td className="audit-action">
                      <details>
                        <summary>{actions[entry.action]}</summary>
                        <div className="audit-details">
                          <p>{entry.reason}</p>
                          {entry.prob_up !== null && <p>Вероятност за ръст {probability(entry.prob_up)}</p>}
                          {executed && <p>Количество {quantity(entry.units)} · Такса {price(entry.fee_paid)}</p>}
                        </div>
                      </details>
                    </td>
                    <td data-label="Сигнал">{date(entry.signal_date)}</td>
                    <td data-label="Изпълнение">{executed ? date(entry.execution_date) : '—'}</td>
                    <td data-label="Цена">{executed ? price(entry.execution_price) : '—'}</td>
                    <td><span className="status-chip" data-tone={executed ? 'positive' : 'warning'}>
                      {executed ? 'Изпълнена' : 'Блокирана'}
                    </span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p role="status" className="audit-empty">Няма поръчки за избрания филтър.</p>
        )}

        {filtered.length > pageSize && (
          <div className="audit-pagination">
            <span aria-live="polite">{pageStart + 1}–{pageStart + visible.length} от {filtered.length}</span>
            <div>
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Назад</button>
              <button type="button" disabled={pageStart + pageSize >= filtered.length} onClick={() => setPage(page + 1)}>Напред</button>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
