import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocaleProvider } from '../src/i18n/LocaleProvider';

interface Options {
  /** The address the app starts at. */
  route?: string;
  /** The route pattern the element is mounted at. Use it when the element reads parameters such as :slug. */
  path?: string;
}

/** Renders a part of the app inside the router and the language provider. */
export function renderWithProviders(ui: ReactElement, { route = '/', path = '*' }: Options = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LocaleProvider>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </LocaleProvider>
    </MemoryRouter>,
  );
}
