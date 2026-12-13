export type ThemeId = 'espresso' | 'walnut' | 'moss' | 'slate' | 'sand';

export interface ThemeDefinition {
  id: ThemeId;
  swatches: [string, string, string];
  isLight: boolean;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'espresso',
    swatches: ['#171614', '#1E1B18', '#E58A50'],
    isLight: false,
  },
  {
    id: 'walnut',
    swatches: ['#332922', '#3D3129', '#D49B54'],
    isLight: false,
  },
  {
    id: 'moss',
    swatches: ['#151916', '#1D231E', '#8FA876'],
    isLight: false,
  },
  {
    id: 'slate',
    swatches: ['#1A1D21', '#22262B', '#8EA6BD'],
    isLight: false,
  },
  {
    id: 'sand',
    swatches: ['#E9E1D6', '#F2ECE3', '#9A5533'],
    isLight: true,
  },
];

export const DEFAULT_THEME: ThemeId = 'espresso';
