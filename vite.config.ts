import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/truco-retruco/',
  plugins: [react()],
});
