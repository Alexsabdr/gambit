import { createHashRouter, RouterProvider } from 'react-router';
import { GameProvider } from '@/game/GameProvider';
import { Analysis } from '@/screens/Analysis';
import { Archive } from '@/screens/Archive';
import { Editor } from '@/screens/Editor';
import { Home } from '@/screens/Home';
import { NotFound } from '@/screens/NotFound';
import { Play } from '@/screens/Play';
import { ThemeProvider } from '@/ui/theme';
import { Shell } from './Shell';

// Hash routes: GitHub Pages serves one index.html and knows nothing of client-side paths.
const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <Home /> },
      { path: 'play', element: <Play /> },
      { path: 'analysis', element: <Analysis /> },
      { path: 'archive', element: <Archive /> },
      { path: 'editor', element: <Editor /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <ThemeProvider>
      <GameProvider>
        <RouterProvider router={router} />
      </GameProvider>
    </ThemeProvider>
  );
}
