// Bundles the API into ONE self-contained file for Vercel so no module resolution happens at runtime.
import { build } from 'esbuild'
await build({
  entryPoints: ['server/vercel.ts'], outfile: 'api/index.js', bundle: true, platform: 'node', target: 'node22', format: 'esm',
  external: ['bufferutil', 'utf-8-validate'], logLevel: 'info', legalComments: 'none',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
})
