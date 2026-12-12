import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorScreen } from './ErrorScreen';

describe('ErrorScreen', () => {
  it('shows the title and message and retries on click', async () => {
    const onRetry = vi.fn();
    render(<ErrorScreen title="Could not load events" message="The server is unreachable." onRetry={onRetry} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Could not load events');
    expect(alert).toHaveTextContent('The server is unreachable.');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('omits the retry button when there is nothing to retry', () => {
    render(<ErrorScreen message="Nothing to retry here." />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('disables the retry button and marks it busy while retrying', () => {
    render(<ErrorScreen {...{ message: 'Still failing', onRetry: () => undefined, retrying: true }} />);

    const button = screen.getByRole('button', { name: 'Try again' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});
