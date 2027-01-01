import react from '@vitejs/plugin-react';

export default { root: import.meta.dirname, base: './', publicDir: false as const, plugins: [react()], logLevel: 'error' as const, build: { emptyOutDir: true, chunkSizeWarningLimit: 2000 } };
