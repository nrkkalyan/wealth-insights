import '@mantine/core/styles.css';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import './styles.css';

import {
  ActionIcon,
  Badge,
  Button,
  Chip,
  MantineProvider,
  createTheme,
  type MantineColorsTuple,
} from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

// Visual language after nordea.se: deep navy text, a strong blue for actions, light-blue surfaces,
// pill-shaped buttons and a warm grey page. Shade 6 is the action blue, shade 9 the navy.
const brand: MantineColorsTuple = [
  '#eef5ff',
  '#dcedff',
  '#c2dfff',
  '#a6d1ff',
  '#6f9cf0',
  '#3346d0',
  '#0000a0',
  '#00008a',
  '#000074',
  '#00005e',
];

const FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';

const theme = createTheme({
  colors: { brand },
  primaryColor: 'brand',
  primaryShade: 6,
  black: '#00005e',
  defaultRadius: 'md',
  fontFamily: FONT,
  headings: { fontFamily: FONT, fontWeight: '700' },
  components: {
    Button: Button.extend({ defaultProps: { radius: 'xl' } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'xl' } }),
    Chip: Chip.extend({ defaultProps: { radius: 'xl' } }),
    Badge: Badge.extend({ defaultProps: { radius: 'xl' } }),
  },
});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
);
