export const LadyGoTheme = Object.freeze({
  colors: {
    brand: { primary: '#13834B', pressed: '#0E6D3D', deep: '#0A5632', soft: '#E8F5EC' },
    text: { primary: '#15231B', secondary: '#68766D', muted: '#8A958E', inverse: '#FFFFFF' },
    surface: { base: '#FFFFFF', subtle: '#F7F4EC', elevated: '#FFFFFF', tinted: '#EEF4E9' },
    border: { subtle: '#E3EAE5', strong: '#CDD8D0' },
    state: { success: '#16834B', warning: '#B7791F', danger: '#B42318', info: '#2563EB' },
    map: { route: '#13834B', routeOutline: '#FFFFFF', pickup: '#13834B', destination: '#15231B' }
  },
  spacing: { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, section: 28 },
  radius: { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 },
  sizes: { touch: 48, button: 50, input: 52, iconButton: 48, sheetHandle: 36 },
  typography: { family: 'System', size: { caption: 11, footnote: 12, body: 14, bodyLarge: 16, title: 20, heading: 24, display: 32 }, weight: { regular: '400', medium: '600', semibold: '700', bold: '800', heavy: '900' } },
  elevation: { card: { elevation: 2, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }, sheet: { elevation: 8, shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: -6 } } },
  motion: { fast: 140, standard: 220, sheet: 300, spring: { speed: 16, bounciness: 2 } }
});
export const LadyGoLayout = Object.freeze({ screenHorizontalPadding: 20, sectionGap: 18, cardPadding: 16, minimumTouchTarget: 48 });
