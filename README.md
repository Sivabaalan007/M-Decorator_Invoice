# M-Decorator Invoice

Full-stack TypeScript app with:

- Backend: Express + PDFKit to generate invoice PDFs.
- Frontend: React + Vite to capture invoice details and download the generated PDF.

## Quick start

1. Install dependencies at the root (this installs for both workspaces):

```
npm install
```

2. Start dev servers (runs backend on 5000 and frontend on 5173):

```
npm run dev
```

3. Open the app:

- http://localhost:5173

4. Fill the form and click "Generate PDF". The browser will download the generated invoice.

## Scripts

- `npm run dev` – run backend and frontend concurrently
- `npm run build` – build backend (tsc) and frontend (vite)
- `npm start` – start compiled backend only
- `npm run typecheck` – strict TS check for both packages
- `npm run clean` – delete build folders

## Ports

- Backend: 5000
- Frontend: 5173

## Deploying to Render

This repo is configured to deploy both frontend and backend on Render using Docker via `render.yaml`.

- Frontend: Vite build served by Nginx (Dockerfile in `frontend/`). Nginx proxies `/api/*` to your backend using the `BACKEND_URL` env var.
- Backend: Express server (Dockerfile in `backend/`). Exposes `/health` and `/api/generate-pdf`.

Steps:

1. Push the repo to GitHub.
2. In Render, create a Blueprint from this repository. Render will detect `render.yaml` and provision both services.
3. After the backend is live, Render will inject the backend URL into the frontend via the `BACKEND_URL` env var defined in `render.yaml`.
4. Deploy.

Local dev: run `npm run dev` at repo root. The frontend proxies to the backend using the Nginx config in the container at deploy time; in dev, the frontend calls the backend URL you configure in your code or `.env`.

## Notes

- Currency format is INR (en-IN). Adjust in `backend/src/pdf.ts` and `frontend/src/App.tsx`.
- CORS is enabled on backend; frontend posts to `http://localhost:5000/api/generate-pdf`.

### Fonts (business-safe, bundled TTF)

For consistent, professional typography across any host machine, bundle your own TTF/OTF font files (don’t rely on OS fonts). The backend prefers business fonts placed under `backend/assets/fonts/business`.

Steps:

1. Create (if not present) the folder `backend/assets/fonts/business`.
2. Add two weights for a clean sans-serif family (Regular + SemiBold/Bold). Recommended families:
   - Inter: `Inter-Regular.ttf` and `Inter-SemiBold.ttf`
   - Noto Sans: `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf`
   - Source Sans 3: `SourceSans3-Regular.ttf` and `SourceSans3-Semibold.ttf`
   - IBM Plex Sans: `IBMPlexSans-Regular.ttf` and `IBMPlexSans-SemiBold.ttf`
   - Manrope: `Manrope-Regular.ttf` and `Manrope-SemiBold.ttf`
   - Lato: `Lato-Regular.ttf` and `Lato-Bold.ttf`

Notes:

- The app auto-detects these fonts and uses Regular for body text and SemiBold/Bold for headings.
- If no business fonts are found, it falls back to any fonts in `backend/assets/fonts`, then to built-ins (`Helvetica`/`Helvetica-Bold`).
- Ensure you have the proper licenses to distribute any font files you commit.
- The Rupee symbol (₹) is supported by all the recommended families above; with built-in Helvetica fallback the code draws a vector ₹ to ensure correct display.

### Custom icons in PDFs

You can add your own PNG/JPG icons and reference them by name in the PDF templates:

1. Put images in one of these folders (first match wins):
   - `backend/assets/icons`
   - `assets/icons`
   - `public/icons`
   - `icons`
2. Name your file like `logo.png` or `logo.jpg`.
3. In code, call `drawIcon(doc, 'logo', x, y, size)` from `backend/src/pdf_parts/utils.ts`.

If an icon isn’t found, the helper falls back to a simple vector shape. There are also vector fallbacks for names like `rupee`, `check`, and `card`.

### Configure environment (.env)

Copy `backend/.env.example` to `backend/.env` and adjust:

- `PORT` – backend port (default 5000)

The server automatically loads `.env` via `dotenv` on startup.
