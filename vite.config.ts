import { sveltekit } from '@sveltejs/kit/vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const { VERCEL_ENV } = loadEnv('', '.', 'VERCEL_ENV');

export default defineConfig({
	plugins: [sveltekit()],
	define: {
		'import.meta.env.VITE_SAMPLE_SOLVES': JSON.stringify(VERCEL_ENV === 'preview')
	},
	worker: {
		format: 'es'
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
