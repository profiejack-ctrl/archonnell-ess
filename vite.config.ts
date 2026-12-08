import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import https from 'https';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const gateway = env.VITE_GATEWAY_URL || 'https://api.archonnellincorporated.com';

    return {
        base: '/',
        plugins: [react()],
        build: {
            outDir: 'dist',
            emptyOutDir: true,
            sourcemap: false,
            rollupOptions: {
                input: {
                    // Public Website + Job Postings + Applicant Portal: /
                    main: 'index.html',
                    // Employee Self-Service (ESS): /ess.html (and /ess on Vercel)
                    ess: 'ess.html',
                },
            },
        },
        server: {
            port: 5174,
            strictPort: true,
            proxy: {
                '/api': {
                    target: gateway,
                    changeOrigin: true,
                    secure: false,
                    agent: new https.Agent({ family: 4, keepAlive: true }),
                },
            },
        },
    };
});
