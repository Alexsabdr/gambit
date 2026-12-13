import '@fontsource-variable/manrope';
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/global.css';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Position, START_FEN, type Move } from './chess';
import { Board } from './ui/board';
import { ThemePicker, ThemeProvider } from './ui/theme';

function Sandbox() {
  const [state, setState] = useState({ fen: START_FEN, last: null as Move | null });
  const pos = Position.fromFen(state.fen);
  return (
    <div style={{ display: 'flex', gap: 40, padding: 40, minHeight: '100vh', background: 'var(--table)' }}>
      <div style={{ width: 480 }}>
        <Board
          fen={state.fen}
          orientation={0}
          moves={pos.legalMoves()}
          lastMove={state.last}
          onMove={(m) => {
            pos.make(m);
            setState({ fen: pos.toFen(), last: m });
          }}
        />
      </div>
      <div style={{ width: 520 }}>
        <ThemePicker />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <Sandbox />
    </ThemeProvider>
  </StrictMode>,
);
