import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../src/contexts/ThemeContext';

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      current:{theme}
    </button>
  );
}

describe('ThemeProvider', () => {
  it('toggles between light and dark themes and updates DOM attribute', () => {
    localStorage.clear();
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent('current:light');
    expect(document.documentElement.dataset.theme).toBe('light');

    fireEvent.click(btn);
    expect(btn).toHaveTextContent('current:dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
