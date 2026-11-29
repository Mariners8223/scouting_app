/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { createContext, useContext, useMemo } from 'react';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Overrides the accent colour for everything inside it, e.g. red or blue while scouting a robot of
 * that alliance (FormSchema.colorBy). Undefined = the normal accent.
 */
export const AccentContext = createContext<string | undefined>(undefined);

export function useTheme() {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? 'dark' : 'light';
  const accent = useContext(AccentContext);

  return useMemo(() => (accent ? { ...Colors[theme], accent } : Colors[theme]), [theme, accent]);
}
