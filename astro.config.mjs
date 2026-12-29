import { defineConfig } from 'astro/config';
import localAdmin from './admin/plugin.mjs';
export default defineConfig({ output: 'static', integrations: [localAdmin()] });
