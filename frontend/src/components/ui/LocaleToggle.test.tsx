import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LocaleProvider } from '../../i18n/LocaleProvider';
import { useLocale } from '../../i18n/locale';
import { LocaleToggle } from './LocaleToggle';

function TextInTheCurrentLanguage() {
  const { t } = useLocale();
  return <p>{t.tagline}</p>;
}

describe('LocaleToggle', () => {
  it('switches the app between English and Amharic and back', async () => {
    render(
      <LocaleProvider>
        <LocaleToggle />
        <TextInTheCurrentLanguage />
      </LocaleProvider>,
    );

    expect(screen.getByText(/Digital Wedding Invitation/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'አማርኛ' }));
    expect(screen.getByText('ዲጂታል የሰርግ ጥሪ እና የበዓል አስተዳደር መድረክ')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText(/Digital Wedding Invitation/)).toBeInTheDocument();
  });
});
