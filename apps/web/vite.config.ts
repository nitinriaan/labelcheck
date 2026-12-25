import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { truelabelApiPlugin } from './vite-api-plugin.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, '../..');

function truelabelKbPlugin(): Plugin {
  const VIRTUAL_ID = 'virtual:truelabel-kb';
  const RESOLVED_ID = '\0' + VIRTUAL_ID;

  return {
    name: 'truelabel-kb-virtual',
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const dataDir = existsSync(resolve(REPO_ROOT, 'data'))
        ? resolve(REPO_ROOT, 'data')
        : resolve(process.cwd(), 'data');
      const readJson = (file: string) => readFileSync(resolve(dataDir, file), 'utf8');
      return [
        `export const additives = ${readJson('additives.json')};`,
        `export const ingredients = ${readJson('ingredients.json')};`,
        `export const sugarAliases = ${readJson('sugar_aliases.json')};`,
        `export const fatAliases = ${readJson('fat_aliases.json')};`,
      ].join('\n');
    },
  };
}

function preloadInterFontPlugin(): Plugin {
  return {
    name: 'labelcheck-preload-inter',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return [];
        const interLatin = Object.keys(bundle).find((key) =>
          /^assets\/inter-latin-opsz-normal-.*\.woff2$/.test(key),
        );
        if (!interLatin) return [];
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
              href: `/${interLatin}`,
            },
            injectTo: 'head',
          },
        ];
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, THIS_DIR, '');
  const pickEnv = (...keys: string[]): string => {
    for (const key of keys) {
      const value = (process.env[key] ?? fileEnv[key] ?? '').trim();
      if (value) return value;
    }
    return '';
  };

  // Expose ONLY public Supabase URL and anon/publishable key to the client bundle.
  // Supports Vercel's Supabase integration vars (SUPABASE_URL / SUPABASE_ANON_KEY)
  // alongside VITE_* and NEXT_PUBLIC_* names. Never expose SUPABASE_SERVICE_ROLE_KEY.
  const rawPublicUrl = pickEnv('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL');
  const publicSupabaseUrl = rawPublicUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const rawPublicAnonKey = pickEnv(
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
  );
  const publicSupabaseAnonKey = rawPublicAnonKey.startsWith('sb_secret_') ? '' : rawPublicAnonKey;

  return {
    define: {
      ...(publicSupabaseUrl
        ? { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(publicSupabaseUrl) }
        : {}),
      ...(publicSupabaseAnonKey
        ? { 'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(publicSupabaseAnonKey) }
        : {}),
    },
    plugins: [
      react(),
      tailwindcss(),
      truelabelKbPlugin(),
      preloadInterFontPlugin(),
      truelabelApiPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'LabelCheck — Food Health Scanner',
          short_name: 'LabelCheck',
          description:
            'Transparent, deterministic packaged food health scanner for India with offline caching.',
          theme_color: '#0B6B4F',
          background_color: '#F7F7F5',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          categories: ['food', 'health', 'shopping'],
          icons: [
            {
              src: '/icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          globIgnores: [
            '**/zxing-worker*',
            '**/kb-worker*',
            '**/esm-*',
            '**/_virtual_truelabel-kb*',
            '**/dist-*',
            '**/inter-cyrillic*',
            '**/inter-greek*',
            '**/inter-vietnamese*',
            '**/inter-latin-ext*',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' && url.pathname.startsWith('/assets/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'labelcheck-lazy-assets-v1',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' && url.pathname.startsWith('/api/v1/product/'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'labelcheck-scanned-products-v1',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    worker: {
      format: 'es',
      plugins: () => [truelabelKbPlugin()],
    },
    build: {
      rollupOptions: {
        output: {
          experimentalMinChunkSize: 20_000,
          manualChunks(id) {
            if (
              id.includes('/node_modules/react/') ||
              id.includes('\\node_modules\\react\\') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('\\node_modules\\react-dom\\') ||
              id.includes('/node_modules/scheduler/') ||
              id.includes('\\node_modules\\scheduler\\') ||
              id.includes('/node_modules/react-router') ||
              id.includes('\\node_modules\\react-router')
            ) {
              return 'vendor-react';
            }
            if (
              id.includes('/node_modules/i18next') ||
              id.includes('\\node_modules\\i18next') ||
              id.includes('/node_modules/react-i18next') ||
              id.includes('\\node_modules\\react-i18next')
            ) {
              return 'vendor-i18n';
            }
            if (
              id.includes('/node_modules/lucide-react/') ||
              id.includes('\\node_modules\\lucide-react\\')
            ) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      port: 5173,
      allowedHosts: true,
    },
    preview: {
      port: 4173,
      allowedHosts: true,
    },
  };
});
