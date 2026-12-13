/** Saves text as a file through a temporary link: no server, the browser does the rest. */
export function downloadText(name: string, text: string, type = 'application/x-chess-pgn') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** "gambit-2026-12-13.pgn": sorts by date in a downloads folder. */
export const pgnName = (at: number) => `gambit-${new Date(at).toISOString().slice(0, 10)}.pgn`;
