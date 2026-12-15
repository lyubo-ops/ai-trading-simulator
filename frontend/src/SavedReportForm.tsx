import { useState, type FormEvent } from 'react';
import './saved-report.css';

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Props = {
  reportId?: string;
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
      <p>ID на текущия отчет</p>
      <code>{id}</code>
      <button className="saved-report-button" type="button" onClick={copyId}>Копирай ID</button>
      <p role="status" className={copyStatus ? undefined : 'sr-only'}>{copyStatus}</p>
    </div>
  );
}

export function SavedReportForm({ reportId, loading, busy, error, onOpen }: Props) {
  const [id, setId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const message = invalid ? 'Въведи валидно ID на симулация във формат UUID.'
    : error?.id === id.trim() ? error.message : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = id.trim();
    const valid = uuidPattern.test(trimmed);
    setInvalid(!valid);
    if (valid) onOpen(trimmed);
  }

  return (
    <form className="panel settings saved-report" aria-labelledby="saved-report-title" onSubmit={submit}>
      <h2 id="saved-report-title">Записан отчет</h2>
      <label className="field">
        ID на симулация
        <input
          name="simulation_id"
          type="text"
          value={id}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={invalid || undefined}
          aria-describedby={message ? 'saved-report-error' : undefined}
          readOnly={loading}
          onChange={event => {
            setId(event.currentTarget.value);
            setInvalid(false);
          }}
        />
      </label>
      {message && <p id="saved-report-error" className="form-error" role="alert">{message}</p>}
      <button className="saved-report-button" type="submit" disabled={busy}>
        {loading ? 'Зарежда се…' : 'Отвори отчет'}
      </button>

      {reportId && <ReportIdentifier key={reportId} id={reportId} />}
    </form>
  );
}
