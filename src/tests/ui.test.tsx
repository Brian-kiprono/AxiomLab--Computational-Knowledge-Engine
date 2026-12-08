import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';

describe('AxiomLab UI Integration', () => {
  it('renders the central computational input and computes a live expression', async () => {
    render(<App />);

    const input = screen.getByLabelText('Computational query input');
    expect(input).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'solve 2x + 5 = 17' } });
    const submitBtn = screen
      .getAllByRole('button', { name: /^compute$/i })
      .find((btn) => btn.getAttribute('type') === 'submit');
    expect(submitBtn).toBeDefined();
    fireEvent.click(submitBtn!);

    await waitFor(() => {
      expect(screen.getByText(/Linear Equation Solver/i)).toBeInTheDocument();
      expect(screen.getAllByText(/x = 6/i).length).toBeGreaterThan(0);
    });
  });

  it('navigates between primary workspace sections without dead controls', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Explore' }));
    expect(screen.getByText(/Computational Capabilities & Reference Library/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Datasets' }));
    expect(screen.getByText(/Datasets & Statistical Analysis/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/Engine Preferences & Cloud Account/i)).toBeInTheDocument();
  });
});
