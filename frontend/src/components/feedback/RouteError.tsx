import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { ErrorScreen } from './ErrorScreen';

/** Router-level safety net: shown if a page crashes while rendering. */
export function RouteError() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScreen
      fullPage
      title="Something went wrong"
      message="An unexpected error occurred. Reloading the page usually fixes it."
      retryLabel="Reload page"
      onRetry={() => window.location.reload()}
    />
  );
}
