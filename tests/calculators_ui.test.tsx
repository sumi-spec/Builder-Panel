import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CalculatorsPage } from '../src/features/ai/CalculatorsPage';

describe('CalculatorsPage UI', () => {
  it('renders tile calculator and updates box count when area changes', () => {
    render(<CalculatorsPage />);
    expect(screen.getByText('Construction Quantity Calculators')).toBeInTheDocument();
    expect(screen.getByText('Estimated Tile Output')).toBeInTheDocument();

    const inputs = screen.getAllByRole('spinbutton');
    // First numeric input is areaSqFt (default 500)
    fireEvent.change(inputs[0], { target: { value: '1000' } });
    // 1000 sq.ft at 600x1200mm (7.75 sq.ft/tile), 10% wastage, 2/box -> 72 boxes
    expect(screen.getByText('72')).toBeInTheDocument();
  });
});
