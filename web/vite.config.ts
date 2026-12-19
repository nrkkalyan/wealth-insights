import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Libraries go into chunks of their own, each under Vite's 500 kB warning limit. They change less often than the
// app's own code, so browsers keep them cached across releases.
const vendor = (pattern: string) => new RegExp(`[\\\\/]node_modules[\\\\/](${pattern})[\\\\/]`)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The Spring Boot API (../api) runs on 8080 in development; the end-to-end tests start one elsewhere (API_URL).
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:8080' },
  },
  build: {
    // The charts chunk (Recharts and d3) is about 506 kB minified, 141 kB gzipped; every other chunk is far below.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: vendor('react|react-dom|scheduler') },
            { name: 'mantine', test: vendor('@mantine|@floating-ui') },
            // Recharts with what it builds on (d3, redux): a chunk takes in its modules' imports, so they cannot be split.
            { name: 'charts', test: vendor('recharts') },
            { name: 'grid', test: vendor('react-grid-layout|react-resizable|react-draggable') },
            { name: 'vendor', test: vendor('.+?') },
          ],
        },
      },
    },
  },
})
