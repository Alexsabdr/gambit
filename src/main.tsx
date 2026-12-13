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

function Sandbox() {
  const [state, setState] = useState({ fen: START_FEN, last: null as Move | null });
  const pos = Position.fromFen(state.fen);
  return (
    <div style={{ width: 560, margin: 40 }}>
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
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sandbox />
  </StrictMode>,
);
