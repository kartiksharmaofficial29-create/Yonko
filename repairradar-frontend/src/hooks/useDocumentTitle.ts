import { useEffect } from 'react';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title
      ? `${title} | WAPOL`
      : 'WAPOL | Industrial Maintenance Intelligence';
    return () => {
      document.title = previous;
    };
  }, [title]);
}
