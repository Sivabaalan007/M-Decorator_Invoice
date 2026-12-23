<div align="center">

<img src="./frontend/public/mlogo.png" alt="M Decorater" width="180" />

# M-Decorator Invoice

### A premium invoice, quotation, receipt & event-document platform

Create elegant business documents, preview them instantly, save customer history, and deliver polished PDF proposals from one modern workspace.

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=000000)](https://firebase.google.com/)
[![PDFKit](https://img.shields.io/badge/PDFKit-E32E2E?style=for-the-badge&logo=adobeacrobatreader&logoColor=white)](https://pdfkit.org/)
[![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

[Features](#-features) · [Screenshots](#-preview) · [Architecture](#-architecture) · [Getting Started](#-getting-started) · [Deployment](#-deployment)

</div>

---

## 🎯 What This Project Does

**M-Decorator Invoice** is a complete document-management web app for M Decorater.

It lets the team:

- Build **invoices, quotations, and receipts**
- Create **Elite and Premium event packages**
- Preview documents with a live desktop/mobile-style workspace
- Generate professional PDF layouts with premium themes
- Save, reopen, organize, and delete document history
- Sign in securely with email/password or Google
- Install the application as a PWA on supported devices
- Deliver generated documents through download or share workflows

---

## ✨ Features

<table>
<tr>
<td width="50%">

### 🧾 Document Builder

- Invoice, quote, and receipt modes
- Tax, payment, custom total, and due-date controls
- Drag-and-drop line-item ordering
- Package entries and combined-package pricing
- Local draft autosave

</td>
<td width="50%">

### 🎨 Premium PDF Studio

- Legacy, modern, premium, and occasion themes
- Wedding, reception, floral, royal, gala, and temple styles
- Bundled fonts and event artwork
- Custom logos and service icons
- Live document preview

</td>
</tr>
<tr>
<td width="50%">

### 👤 Account & History

- Firebase email/password authentication
- Google sign-in
- Persistent session support
- Firestore-backed saved documents
- Legacy history migration

</td>
<td width="50%">

### 📱 PWA & Delivery

- Installable mobile/desktop experience
- Offline-ready application shell
- Responsive workbench
- Direct PDF download
- Device share integration

</td>
</tr>
</table>

---

## 🖼️ Preview

<table>
<tr>
<td align="center" width="33%">

### 📝 Create

Design an invoice, quotation, receipt, or event package.

</td>
<td align="center" width="33%">

### 👀 Preview

Review premium layouts in a live responsive document workspace.

</td>
<td align="center" width="33%">

### 📤 Deliver

Download or share a polished PDF with the customer.

</td>
</tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U[User] --> F[React PWA]
    F -->|Firebase Auth| A[Firebase Authentication]
    F -->|REST + Bearer Token| B[Express API]
    B -->|Validate| V[Invoice Validation]
    V -->|PDFKit| P[PDF Renderer]
    P --> L[Premium Layouts]
    P --> O[PDF Base64 Response]
    B -->|Authenticated CRUD| D[(Cloud Firestore)]
    D --> F
```

### Core Flow

1. The React workbench builds a typed invoice/package document.
2. Firebase authenticates the user and supplies an ID token.
3. The Express backend validates document data and applies rate limits.
4. PDFKit renders the selected theme, fonts, logos, and event assets.
5. The backend optionally saves the document to Firestore.
6. The browser returns the PDF for download or sharing.

---

## 🧰 Technology

| Layer | Technology | Responsibility |
|:---|:---|:---|
| UI | React 18 + Vite | Document editor and live preview |
| Routing | React Router | Login and protected application routes |
| Forms | React Hook Form | Validated document entry |
| Drag & Drop | dnd-kit | Line-item ordering |
| Components | Radix UI | Accessible interactive controls |
| Icons | Lucide React | Consistent interface iconography |
| Authentication | Firebase Auth | Email, password, Google, and session management |
| Persistence | Cloud Firestore | Saved invoice history and migrations |
| API | Express + TypeScript | Authentication, validation, CRUD, and PDF endpoints |
| PDF Engine | PDFKit | Layout, typography, assets, and PDF generation |
| Shared Types | TypeScript workspace package | Consistent frontend/backend contract |
| Hosting | Docker, Nginx, Render, Netlify, Vercel | Static, container, or serverless deployment |

---

## 📁 Project Structure

```text
M-Decorator_Invoice/
├── frontend/
│   ├── src/
│   │   ├── auth/             # Firebase authentication
│   │   ├── components/       # Editor, preview, history, themes
│   │   ├── data/             # Theme and package definitions
│   │   ├── pwa/              # PWA service worker
│   │   └── utils/            # PDF parsing and delivery
├── backend/
│   ├── api/                  # Vercel serverless handler
│   ├── assets/               # Fonts, logos, icons, event artwork
│   └── src/
│       ├── pdf_parts/        # Reusable PDF layout components
│       ├── pdf_modern.ts     # Modern document renderer
│       └── pdf_premium.ts    # Premium document renderer
├── shared/
│   └── index.ts              # Shared document and package types
├── render.yaml               # Render Blueprint
├── netlify.toml              # Netlify frontend configuration
└── vercel.json               # Vercel frontend and API configuration
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- A Firebase project
- Firebase service credentials for Firestore on the backend

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the frontend

```bash
cp frontend/.env.example frontend/.env
```

Add the Firebase web configuration:

```dotenv
VITE_API_BASE=http://localhost:5000

VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
```

### 3. Start development

```bash
npm run dev
```

| Service | Address |
|:---|:---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| API docs | http://localhost:5000/api-docs |
| Health | http://localhost:5000/health |

---

## 🔐 Environment Variables

### Backend

| Variable | Purpose |
|:---|:---|
| `PORT` | Express port. Defaults to `5000`. |
| `NODE_ENV` | Set to `production` outside local development. |
| `REQUIRE_AUTH` | Require Firebase bearer authentication. |
| `FRONTEND_URL` | Primary allowed frontend origin. |
| `ALLOWED_ORIGINS` | Comma-separated CORS origin list. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Inline Firebase service-account JSON. |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | Base64 Firebase service-account JSON. |
| `ENABLE_SWAGGER` | Enable Swagger in production. |
| `PDF_FONT_REGULAR` / `PDF_FONT_BOLD` | Optional local PDF font paths. |
| `PDF_FONT_URL_REGULAR` / `PDF_FONT_URL_BOLD` | Optional font download URLs. |
| `MD_LOGO` | Optional logo path override. |
| `MD_LOGO_ZOOM` | Optional logo scaling override. |

> ⚠️ Never commit service-account JSON or private credentials. Keep server credentials in environment variables or the hosting provider's secret store.

---

## 📡 API

| Method | Endpoint | Purpose |
|:---:|:---|:---|
| `GET` | `/health` | Service health and uptime |
| `GET` | `/api-docs` | Interactive Swagger UI |
| `POST` | `/api/generate-pdf` | Render and return a generated PDF |
| `GET` | `/api/invoices` | List authenticated-user documents |
| `POST` | `/api/invoices` | Save a document |
| `POST` | `/api/invoices/migrate` | Migrate legacy documents |
| `DELETE` | `/api/invoices/:id` | Delete a saved document |

---

## 📦 Commands

```bash
npm run dev          # Run frontend and backend
npm run build        # Build both workspaces
npm run typecheck    # Type-check both workspaces
npm run lint         # Run ESLint
npm run format       # Format source files
npm start            # Start the compiled backend
npm run clean        # Remove build directories
```

Run a workspace directly:

```bash
npm run dev -w frontend
npm run dev -w backend
npm run build -w frontend
npm run build -w backend
```

---

## 🖨️ PDF Assets

```text
backend/assets/fonts/         # PDF font families
backend/assets/fonts/business # Business fonts
backend/assets/logo.webp      # Main logo
backend/assets/mlogo.png      # Alternate logo
backend/assets/event-headers/ # Event cover artwork
backend/assets/service-icons/ # Decor and service images
```

The renderer detects bundled fonts and falls back to PDFKit built-ins. Redistribute only artwork and font files that your organization is licensed to use.

---

## ☁️ Deployment

### Render

`render.yaml` defines a frontend Nginx service and a backend Docker service.

1. Push the project to GitHub.
2. Create a Render Blueprint.
3. Add Firebase environment variables to the backend.
4. Verify `BACKEND_URL` is injected into the frontend.
5. Deploy both services.

### Netlify

- `netlify.toml` builds the React frontend.
- Set `VITE_API_BASE` to the backend URL.
- Deploy the backend separately or through the serverless layout in `backend/`.

### Vercel

`vercel.json` supports a Vite frontend and serverless API handlers under `backend/api/`. Configure Firebase credentials and allowed origins in the Vercel project.

---

## 🔒 Security

- Firebase bearer-token verification
- Origin-restricted CORS
- Per-IP and per-user rate limits
- PDF payload validation
- Firestore ownership checks
- Security response headers
- HSTS in production
- Server-side secret storage

---

<div align="center">

**Built for M Decorater — professional documents made clear, consistent, and elegant.**

</div>
