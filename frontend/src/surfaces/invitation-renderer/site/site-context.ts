import { createContext, useContext } from 'react';

/**
 * Whether the site is being shown in the studio while the couple fills in the invitation. A
 * preview sends nothing, loads no map, and shows everything at once instead of as it scrolls.
 */
export const SitePreviewContext = createContext(false);

export function useSitePreview(): boolean {
  return useContext(SitePreviewContext);
}
