import { useState, type FormEvent } from 'react';
import { isSimulationId, type RecentReport } from './recentReports';
import type { Asset } from './types';
import './saved-report.css';

const reportDateFormat = new Intl.DateTimeFormat('bg-BG', { day: 'numeric', month: 'short' });
const shortIdPattern = /^[a-f0-9]{8}$/i;

function recentReportDetails({ id, createdAt }: RecentReport) {
  const shortId = id.slice(0, 8);
  const timestamp = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isNaN(timestamp) ? shortId : reportDateFormat.format(timestamp) + ' · ' + shortId;
}

type Props = {
  assets?: readonly Asset[];
  reportId?: string;
  recentReports: readonly RecentReport[];
  loading: boolean;
  busy: boolean;
  error: { id: string; message: string } | null;
  onOpen: (id: string) => void;
};

function ReportIdentifier({ id }: { id: string }) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyId() {
    try {
      await navigator.clipboard.writeText(id);
      setCopyStatus('ID е копиран.');
    } catch {
      setCopyStatus('Маркирай и копирай показаното ID.');
    }
  }

  return (
    <div className="saved-report-id">
      <div className="saved-report-id-heading">
        <p>ID на текущия отчет</p>
        <button className="saved-report-button" type="button" onClick={copyId}>Копирай ID</button>
      </div>
      <code>{id}</code>
      <p role="status" className={copyStatus ? undefined : 'sr-only'}>{copyStatus}</p>
    </div>
  );
}

export function SavedReportForm({ assets, reportId, recentReports, loading, busy, error, onOpen }: Props) {
  const [id, setId] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const [requestedId, setRequestedId] = useState<string | null>(null);
  const message = validation ?? (error && error.id === requestedId ? error.message : null);

  function open(fullId: string) {
    setValidation(null);
    setRequestedId(fullId);
    onOpen(fullId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = id.trim();
    const prefix = trimmed.toLowerCase();
    if (isSimulationId(trimmed)) {
      open(trimmed);
      return;
    }
    if (!shortIdPattern.test(prefix)) {
      setValidation('Въведи пълно ID във формат UUID или краткото ID от последните отчети.');
      return;
    }
    const matches = recentReports.filter(entry => entry.id.toLowerCase().startsWith(prefix));
    if (matches.length === 1) {
      open(matches[0].id);
      return;
    }
    setValidation(matches.length === 0
      ? 'Няма последен отчет с това кратко ID. Въведи пълното ID.'
      : 'Краткото ID съвпада с няколко отчета. Въведи пълното ID.');
  }

  function openRecent(recentId: string) {
    setId(recentId);
    open(recentId);
  }

  return (
    <form className="panel saved-report" id="saved-reports" aria-label="Записан отчет" onSubmit={submit}>
      <section className="recent-reports" aria-labelledby="recent-reports-title">
        <h2 id="recent-reports-title">Последни отчети</h2>
        {recentReports.length === 0 ? <p className="recent-reports-empty">Няма скорошни отчети.</p> : (
          <ul>
            {recentReports.map(entry => {
              const current = entry.id === reportId?.toLowerCase();
              const name = assets?.find(asset => asset.ticker === entry.ticker)?.name;
              return (
                <li key={entry.id}>
                  <button
                    className="recent-report-button"
                    type="button"
                    title={entry.id}
                    aria-current={current || undefined}
                    disabled={busy}
                    onClick={() => openRecent(entry.id)}
                  >
                    <span className="recent-report-ticker">{entry.ticker}</span>
                    <span className="recent-report-details">
                      {name && <strong>{name}</strong>}
                      <small>{recentReportDetails(entry)}</small>
                    </span>
                    {current ? <span className="recent-report-current">Отворен</span>
                      : <span className="recent-report-arrow" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="saved-report-lookup">
        <label htmlFor="saved-report-field">Отвори по ID</label>
        <div className="saved-report-lookup-row">
          <input
            id="saved-report-field"
            name="simulation_id"
            type="text"
            value={id}
            placeholder="Кратко или пълно ID"
            spellCheck={false}
            autoComplete="off"
            aria-label="ID на симулация"
            aria-invalid={validation !== null || undefined}
            aria-describedby={message ? 'saved-report-error' : undefined}
            readOnly={loading}
            onChange={event => {
              setId(event.currentTarget.value);
              setValidation(null);
              setRequestedId(null);
            }}
          />
          <button className="saved-report-button" type="submit" disabled={busy}>
            {loading ? 'Зарежда се…' : 'Отвори отчет'}
          </button>
        </div>
        {message && <p id="saved-report-error" className="form-error" role="alert">{message}</p>}
      </div>

      {reportId && <ReportIdentifier key={reportId} id={reportId} />}
    </form>
  );
}
