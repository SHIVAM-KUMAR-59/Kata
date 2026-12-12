import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useDocumentTitle } from './use-document-title.js';

beforeEach(() => {
  document.title = 'Encore';
});

describe('useDocumentTitle', () => {
  it('sets the title with the app name', () => {
    renderHook(() => useDocumentTitle('My bookings'));

    expect(document.title).toBe('My bookings · Encore');
  });

  it('follows the title when it changes', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), { initialProps: { title: 'Events' } });

    rerender({ title: 'Sign in' });

    expect(document.title).toBe('Sign in · Encore');
  });

  it('restores the previous title on unmount', () => {
    const { unmount } = renderHook(() => useDocumentTitle('Events'));

    unmount();

    expect(document.title).toBe('Encore');
  });
});
