import { useEffect } from 'react';

/** Sets `document.title` to "<title> · Encore" while the calling page is mounted. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · Encore`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
