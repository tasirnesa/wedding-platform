import type { ReactElement } from 'react';
import type { AuthUser } from '@wedora/shared';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/auth/AuthProvider';
import { LocaleProvider } from '../src/i18n/LocaleProvider';

interface Options {
  /** The address the app starts at. */
  route?: string;
  /** The route pattern the element is mounted at. Use it when the element reads parameters such as :slug. */
  path?: string;
  /** Pre-seeded authenticated user for tests (defaults to signed-out when omitted). */
  initialUser?: AuthUser | null;
}

/** Renders a part of the app inside the router and the language provider. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', path = '*', initialUser = null }: Options = {},
) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LocaleProvider>
        <AuthProvider initialUser={initialUser}>
          <Routes>
            <Route path={path} element={ui} />
          </Routes>
        </AuthProvider>
      </LocaleProvider>
    </MemoryRouter>,
  );
}
