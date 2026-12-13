import { useTitle } from '@/lib/useTitle';
import { Link } from 'react-router';

export function NotFound() {
  useTitle('Страница не найдена');
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 12, maxWidth: 460, margin: '10vh auto 0' }}>
      <p className="eyebrow">Ошибка 404</p>
      <h1 style={{ font: '700 34px/1.1 var(--serif)' }}>Такого поля на доске нет</h1>
      <p style={{ margin: 0, color: 'var(--muted)' }}>Ссылка устарела или в ней опечатка.</p>
      <Link to="/" className="btn btn-go">
        На главную
      </Link>
    </div>
  );
}
