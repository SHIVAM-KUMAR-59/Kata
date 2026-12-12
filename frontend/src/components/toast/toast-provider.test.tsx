import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useToast } from './ToastContext.js';
import { ToastProvider } from './ToastProvider.js';

function Demo() {
  const toast = useToast();
  return (
    <div>
      <button onClick={() => toast.success('Saved!')}>show success</button>
      <button onClick={() => toast.error('Boom')}>show error</button>
      <button onClick={() => toast.info('FYI')}>show info</button>
    </div>
  );
}

const setup = () =>
  render(
    <ToastProvider>
      <Demo />
    </ToastProvider>,
  );

describe('ToastProvider', () => {
  it('shows a success toast as a status message', () => {
    setup();
    fireEvent.click(screen.getByText('show success'));

    expect(screen.getByRole('status')).toHaveTextContent('Saved!');
  });

  it('announces error toasts as alerts', () => {
    setup();
    fireEvent.click(screen.getByText('show error'));

    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
  });

  it('dismisses a toast with its close button', () => {
    setup();
    fireEvent.click(screen.getByText('show error'));

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

    expect(screen.queryByText('Boom')).not.toBeInTheDocument();
  });

  it('dismisses itself after 5 seconds', () => {
    vi.useFakeTimers();
    setup();
    fireEvent.click(screen.getByText('show success'));
    expect(screen.getByText('Saved!')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText('Saved!')).not.toBeInTheDocument();
  });

  it('pauses the countdown while hovered', () => {
    vi.useFakeTimers();
    setup();
    fireEvent.click(screen.getByText('show error'));
    const toast = screen.getByRole('alert');

    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByText('Boom')).toBeInTheDocument();

    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Boom')).not.toBeInTheDocument();
  });

  it('does not stack identical messages', () => {
    setup();
    fireEvent.click(screen.getByText('show error'));
    fireEvent.click(screen.getByText('show error'));

    expect(screen.getAllByText('Boom')).toHaveLength(1);
  });

  it.each([
    ['show success', 'success', 'Success'],
    ['show error', 'error', 'Error'],
    ['show info', 'info', 'Info'],
  ])('presents the "%s" toast as its own kind with a label', (button, kind, label) => {
    setup();
    fireEvent.click(screen.getByText(button));

    const toast = screen.getByText(label).closest('[data-kind]');

    expect(toast).toHaveAttribute('data-kind', kind);
  });

  it('gives every kind a visibly different style', () => {
    setup();
    fireEvent.click(screen.getByText('show success'));
    fireEvent.click(screen.getByText('show error'));
    fireEvent.click(screen.getByText('show info'));

    const styles = Array.from(document.querySelectorAll('[data-kind]')).map((toast) => toast.className);

    expect(new Set(styles).size).toBe(3);
  });
});
