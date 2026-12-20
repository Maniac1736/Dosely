import { createContext, use } from 'react';

import type { ThemeColor } from '@/constants/theme';

/**
 * What a control sits on: the white page (or the floating white card), or a soft tile.
 * Cards set 'tile' for everything inside them, so buttons, fields and chips there switch
 * to a white fill (deep navy in dark mode) and stay visible against the tile.
 */
export type Surface = 'page' | 'tile';

export const SurfaceContext = createContext<Surface>('page');

export function useSurface(): Surface {
  return use(SurfaceContext);
}

/** The soft fill for a control: `onPage` on the page, the tile's contrast fill on a tile. */
export function useControlFill(onPage: ThemeColor): ThemeColor {
  return useSurface() === 'tile' ? 'onTile' : onPage;
}
