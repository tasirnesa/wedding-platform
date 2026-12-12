import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('shows the brand and switches between English and Amharic', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: 'WEDORA' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'አማርኛ' }));
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('button', { name: 'አማርኛ' })).toBeInTheDocument();
  });
});
