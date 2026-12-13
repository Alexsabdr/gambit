import { createHashRouter, RouterProvider } from 'react-router';
import { GameProvider } from '@/game/GameProvider';
import { AppError } from '@/screens/AppError';
import { Home } from '@/screens/Home';
import { NotFound } from '@/screens/NotFound';
import { Play } from '@/screens/Play';
import { ThemeProvider } from '@/ui/theme';
import { Shell } from './Shell';

// Hash routes: GitHub Pages serves one index.html and knows nothing of client-side paths.
const router = createHashRouter([
  {
    element: <Shell />,
    errorElement: <AppError />,
    children: [
      { index: true, element: <Home /> },
      { path: 'play', element: <Play /> },
      // the screens one opens less often come in their own chunks, so the first load stays small
      { path: 'analysis', lazy: () => import('@/screens/Analysis').then((m) => ({ Component: m.Analysis })) },
      { path: 'archive', lazy: () => import('@/screens/Archive').then((m) => ({ Component: m.Archive })) },
      { path: 'editor', lazy: () => import('@/screens/Editor').then((m) => ({ Component: m.Editor })) },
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
