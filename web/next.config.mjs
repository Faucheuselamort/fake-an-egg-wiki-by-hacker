import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
// Sur GitHub Pages le site vit dans /fake-an-egg (le nom du dépôt)
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** @type {import('next').NextConfig} */
export default {
  output: 'export',
  basePath: base,
  trailingSlash: true,
  images: { unoptimized: true },
  outputFileTracingRoot: path.join(ici, '..'),
  experimental: { externalDir: true },
  // Numéro de version changé à chaque publication : force les navigateurs à recharger les images des pets
  env: { NEXT_PUBLIC_VERSION: String(Date.now()) },
};
