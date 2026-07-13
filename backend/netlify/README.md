# Netlify backend functions

This folder contains serverless function entrypoints used when deploying the backend to Netlify.

Functions:

- generate-pdf: POST /.netlify/functions/generate-pdf (also proxied to /api/generate-pdf via redirects)
- health: GET /.netlify/functions/health (also proxied to /health)

Implementation notes:

- We import from `backend/src` and use Netlify's esbuild bundler to compile TypeScript on the fly.
- Binary PDF data is returned as base64 with `isBase64Encoded: true`.
- Assets under `backend/assets/**` are included via `included_files` in `netlify.toml` so PDFKit can load fonts and images at runtime.
