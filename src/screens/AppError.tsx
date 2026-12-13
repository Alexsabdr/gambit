import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { saveCurrent } from '@/lib/persist';

/**
 * Something broke while drawing a screen. The page stays usable: the header remains, and if a damaged
 * saved game is the cause, one button clears it.
 */
export function AppError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error);

  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 12, maxWidth: 520, margin: '10vh auto 0', padding: 16 }}>
      <p className="eyebrow">Ошибка</p>
      <h1 style={{ font: '700 32px/1.1 var(--serif)' }}>Что-то пошло не так</h1>
      <p style={{ margin: 0, color: 'var(--muted)' }}>
        Экран не смог открыться. Партии в архиве не пострадали. Если ошибка повторяется, сбросьте текущую партию.
      </p>
      <code style={{ font: '12px var(--mono)', color: 'var(--faint)', overflowWrap: 'anywhere' }}>{message}</code>
      <div style={{ display: 'flex', gap: 8 }}>
        <Link to="/" className="btn btn-go" reloadDocument>
          На главную
        </Link>
        <button
          type="button"
          className="btn"
          onClick={() => {
            saveCurrent(null);
            window.location.reload();
          }}
        >
          Сбросить текущую партию
        </button>
      </div>
    </div>
  );
}
