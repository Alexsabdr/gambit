import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { GameProvider } from '@/game/GameProvider';
import { ThemeProvider } from '@/ui/theme';

/** Renders screens with the real providers and an in-memory router, starting at `path` (query included). */
export function renderApp(routes: RouteObject[], path = '/', state?: unknown) {
  const [pathname, query] = path.split('?');
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname, search: query ? `?${query}` : '', state }],
  });
  render(
    <ThemeProvider>
      <GameProvider>
        <RouterProvider router={router} />
      </GameProvider>
    </ThemeProvider>,
  );
  return router;
}
