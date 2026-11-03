import { defineConfig, lazyPlugins } from 'vite-plus'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'url'

const target = process.env.ASPNETCORE_HTTPS_PORT
    ? `https://localhost:${process.env.ASPNETCORE_HTTPS_PORT}`
    : process.env.ASPNETCORE_URLS
      ? process.env.ASPNETCORE_URLS.split(';')[0]
      : 'https://localhost:5001'

const isProd = process.env.NODE_ENV === 'production'
const buildLocal = process.env.MODE === 'local'

// Define DEPLOY_API first
const DEPLOY_API = process.env.KAMAL_DEPLOY_HOST ? `https://${process.env.KAMAL_DEPLOY_HOST}` : target

// Now use it for API_URL
const API_URL = isProd ? DEPLOY_API : buildLocal ? '' : target

// Generated files, never lint or format:
// dtos.ts by `npm run dtos` (and on .NET startup), routeTree.gen.ts by TanStack Router on `vp dev`/`vp build`
const generated = ['src/lib/dtos.ts', 'src/routeTree.gen.ts']

// Paths served by .NET (ServiceStack APIs & UIs, Identity Razor Pages), never prerendered
const serverPaths = ['/api', '/ui', '/admin-ui', '/locode', '/metadata', '/types', '/auth', '/Identity']
const isServerPath = (path: string) => serverPaths.some((p) => path === p || path.startsWith(p + '/'))

// Vitest renders components directly, it doesn't need the TanStack Start plugin
const isTest = !!process.env.VITEST

export default defineConfig({
    define: { apiBaseUrl: `"${API_URL}"` },
    // lazyPlugins skips loading plugins for `vp check/lint/fmt`
    plugins: lazyPlugins(() => [
        !isTest &&
            tanstackStart({
                // Static export: prerender every route to MyApp.Client/dist/client, which is served from MyApp/wwwroot
                prerender: {
                    enabled: true,
                    crawlLinks: true, // prerender every page linked from a prerendered page
                    autoSubfolderIndex: false, // /about => about.html, served by MapCleanUrls() in Program.cs
                    filter: ({ path }) => !isServerPath(path), // skip links to .NET pages
                },
                // Also write _shell.html, the fallback page for routes not prerendered (e.g. /posts/$id)
                spa: {
                    enabled: true,
                    // Keep the shell off `/` so index.html is still prerendered, see src/routes/spa-shell.tsx
                    maskPath: '/spa-shell',
                },
            }),
        react(),
        tailwindcss(),
    ]),
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    build: {
        target: 'baseline-widely-available',
    },
    server: {
        host: true, // Listen on all interfaces (both IPv4 and IPv6)
        port: 5173,
        strictPort: true, // .NET's NodeProxy expects port 5173, fail instead of silently picking another
        open: false,
    },
    test: {
        environment: 'happy-dom',
        include: ['src/**/*.test.{ts,tsx}'],
    },
    lint: {
        ignorePatterns: ['dist/**', 'public/**', ...generated],
        plugins: ['oxc', 'typescript', 'unicorn', 'react'],
        categories: {
            correctness: 'error', // ~ eslint:recommended
        },
        env: { browser: true, builtin: true },
        rules: {
            // typescript-eslint recommended
            'typescript/ban-ts-comment': 'error',
            'typescript/no-duplicate-enum-values': 'error',
            'typescript/no-empty-object-type': 'error',
            'typescript/no-explicit-any': 'error',
            'typescript/no-extra-non-null-assertion': 'error',
            'typescript/no-misused-new': 'error',
            'typescript/no-namespace': 'error',
            'typescript/no-non-null-asserted-optional-chain': 'error',
            'typescript/no-require-imports': 'error',
            'typescript/no-this-alias': 'error',
            'typescript/no-unnecessary-type-constraint': 'error',
            'typescript/no-unsafe-declaration-merging': 'error',
            'typescript/no-unsafe-function-type': 'error',
            'typescript/no-wrapper-object-types': 'error',
            'typescript/prefer-as-const': 'error',
            'typescript/prefer-namespace-keyword': 'error',
            'typescript/triple-slash-reference': 'error',
            // eslint-plugin-react-hooks recommended
            'react/rules-of-hooks': 'error',
            'react/exhaustive-deps': 'warn',
            // eslint-plugin-react-refresh
            'react/only-export-components': ['warn', { allowConstantExport: true }],
            // new in Oxlint's correctness category, not in the previous ESLint config
            'typescript/no-floating-promises': 'warn',
            'react/purity': 'warn',
        },
        overrides: [
            // TanStack Router route files export `Route`, the router plugin code-splits their components for HMR
            { files: ['src/routes/**'], rules: { 'react/only-export-components': 'off' } },
        ],
        options: {
            typeAware: true,
            typeCheck: true, // replaces `tsc -b`
        },
    },
    fmt: {
        semi: false,
        singleQuote: true,
        tabWidth: 4,
        printWidth: 160,
        ignorePatterns: ['dist/**', 'public/**', ...generated],
        overrides: [
            { files: ['**/*.json'], options: { tabWidth: 2 } }, // match npm's package.json indent
        ],
    },
})
