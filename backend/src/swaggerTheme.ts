export const SWAGGER_SITE_TITLE = 'M-Decorator Invoice API';

const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23241b14'/%3E%3Crect x='3' y='3' width='58' height='58' rx='13' fill='none' stroke='%23c9a227' stroke-width='2.5'/%3E%3Ctext x='32' y='43' text-anchor='middle' font-family='Georgia,serif' font-size='34' font-weight='600' fill='%23f5f1e8'%3EM%3C/text%3E%3C/svg%3E";

export const SWAGGER_THEME_CSS = `/* Hallmark · redesign: api docs · genre: modern-minimal · tone: luxury
 * theme: custom "Brass & Ivory" (shared with frontend/src/styles/variables.css, anchor #C9A227)
 * paper: oklch(96% 0.013 85) warm ivory · accent: oklch(64% 0.135 82) brass gold
 * display: Fraunces 600 roman · body: system-ui sans · code: ui-monospace
 * P: 9 · H: 9 · E: 8 · S: 9 · R: 9 · V: 9
 */
:root {
  --font-ui: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
  --font-display: 'Fraunces', 'Iowan Old Style', Georgia, 'Times New Roman', serif;
  --font-mono: ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, 'Liberation Mono', monospace;

  --color-paper: oklch(96% 0.013 85);
  --color-paper-2: oklch(98.5% 0.006 85);
  --color-surface: oklch(99% 0.004 86);
  --color-topbar: oklch(99% 0.004 86 / 0.9);
  --color-surface-soft: oklch(94.8% 0.012 82);
  --color-surface-hover: oklch(92.8% 0.015 82);
  --color-ink: oklch(23% 0.025 50);
  --color-ink-2: oklch(34% 0.022 50);
  --color-muted: oklch(44% 0.022 50);
  --color-rule: oklch(86.5% 0.016 78);
  --color-rule-strong: oklch(78% 0.02 78);

  --color-accent: oklch(64% 0.135 82);
  --color-accent-ink: oklch(23% 0.025 50);
  --color-accent-soft: oklch(93.5% 0.036 82);
  --color-accent-border: oklch(72% 0.11 82);
  --color-focus: oklch(45% 0.11 82);
  --color-focus-ring: 0 0 0 3px oklch(45% 0.11 82 / 0.36);

  /* Accessible HTTP method accents aligned to Brass & Ivory */
  --method-get-fg: oklch(34% 0.088 158);
  --method-get-bg: oklch(94.5% 0.028 158);
  --method-get-border: oklch(78% 0.062 158);
  --method-post-fg: oklch(34% 0.092 70);
  --method-post-bg: oklch(94.5% 0.038 82);
  --method-post-border: oklch(74% 0.105 80);
  --method-put-fg: oklch(35% 0.08 248);
  --method-put-bg: oklch(94.5% 0.022 248);
  --method-put-border: oklch(78% 0.055 248);
  --method-patch-fg: oklch(36% 0.085 198);
  --method-patch-bg: oklch(94.5% 0.025 198);
  --method-patch-border: oklch(78% 0.058 198);
  --method-delete-fg: oklch(40% 0.135 25);
  --method-delete-bg: oklch(95.2% 0.026 25);
  --method-delete-border: oklch(80% 0.08 25);

  /* Status colors */
  --status-ok-fg: oklch(34% 0.092 152);
  --status-ok-bg: oklch(94.8% 0.026 152);
  --status-ok-border: oklch(79% 0.068 152);
  --status-err-fg: oklch(42% 0.138 25);
  --status-err-bg: oklch(95.5% 0.024 25);
  --status-err-border: oklch(80% 0.075 25);
  --status-warn-fg: oklch(36% 0.09 72);
  --status-warn-bg: oklch(94.5% 0.036 82);
  --status-warn-border: oklch(76% 0.095 80);

  /* Code panel (deep roasted espresso) */
  --code-bg: oklch(20% 0.018 50);
  --code-surface: oklch(24.5% 0.02 50);
  --code-border: oklch(31% 0.022 50);
  --code-fg: oklch(93% 0.012 85);
  --code-muted: oklch(71% 0.016 78);
  --code-key: oklch(83% 0.095 84);
  --code-str: oklch(81% 0.085 152);
  --code-num: oklch(81% 0.078 232);
  --code-bool: oklch(80% 0.092 48);

  --backdrop: oklch(18% 0.018 50 / 0.56);
  --shadow-card: 0 1px 2px oklch(23% 0.025 50 / 0.04), 0 8px 24px oklch(23% 0.025 50 / 0.04);
  --shadow-pop: 0 18px 48px oklch(23% 0.025 50 / 0.16), 0 2px 8px oklch(23% 0.025 50 / 0.08);

  --space-3xs: 0.25rem;
  --space-2xs: 0.5rem;
  --space-xs: 0.75rem;
  --space-sm: 1rem;
  --space-md: 1.5rem;
  --space-lg: 2rem;
  --space-xl: 3rem;

  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-xl: 18px;
  --radius-pill: 999px;

  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --dur-short: 160ms;
  --dur-med: 240ms;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  overflow-x: clip;
  background: linear-gradient(180deg, var(--color-paper) 0%, var(--color-paper-2) 100%);
  color: var(--color-ink);
  font-family: var(--font-ui);
  font-size: 16px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  min-height: 100dvh;
}

.api-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

/* Top masthead */
.api-topbar {
  background: var(--color-topbar);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--color-rule);
  position: sticky;
  top: 0;
  z-index: 40;
}

.api-topbar__inner {
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-block: var(--space-xs);
  padding-inline: max(var(--space-xs), env(safe-area-inset-left)) max(var(--space-xs), env(safe-area-inset-right));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2xs);
}

.api-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  text-decoration: none;
  color: var(--color-ink);
}

.api-brand__mark {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  display: grid;
  place-items: center;
  background: var(--color-ink);
  border: 1.5px solid var(--color-accent);
  color: var(--color-paper);
  font-family: var(--font-display);
  font-size: 1.08rem;
  font-weight: 600;
  line-height: 1;
}

.api-brand__name {
  font-family: var(--font-display);
  font-size: 0.96rem;
  font-weight: 600;
  font-style: normal;
  letter-spacing: -0.015em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.api-brand__tag {
  display: none;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-muted);
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-rule);
  background: var(--color-surface-soft);
  white-space: nowrap;
}

.api-topbar__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  flex-shrink: 0;
}

.api-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 36px;
  padding-inline: 0.6rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  color: var(--color-ink);
  text-decoration: none;
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
  transition: background-color var(--dur-short) var(--ease-out), border-color var(--dur-short) var(--ease-out);
}

.api-link:hover {
  background: var(--color-surface-soft);
  border-color: var(--color-rule-strong);
}

.api-link:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

/* Compact hero header */
.api-hero {
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-block: var(--space-md) var(--space-sm);
  padding-inline: max(var(--space-sm), env(safe-area-inset-left)) max(var(--space-sm), env(safe-area-inset-right));
}

.api-hero__rule {
  width: 44px;
  height: 3px;
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  margin-bottom: var(--space-xs);
}

.api-hero__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.75rem, 3.6vw + 0.6rem, 2.65rem);
  font-weight: 600;
  font-style: normal;
  line-height: 1.12;
  letter-spacing: -0.025em;
  color: var(--color-ink);
  overflow-wrap: anywhere;
  min-width: 0;
}

.api-hero__desc {
  margin: var(--space-2xs) 0 0;
  max-width: 58ch;
  font-size: 0.98rem;
  color: var(--color-muted);
}

.api-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2xs);
  margin-top: var(--space-sm);
}

.api-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.65rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  color: var(--color-ink-2);
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
}

.api-chip--auth-required {
  background: var(--status-warn-bg);
  border-color: var(--status-warn-border);
  color: var(--status-warn-fg);
}

.api-chip--auth-optional {
  background: var(--status-ok-bg);
  border-color: var(--status-ok-border);
  color: var(--status-ok-fg);
}

.api-chip__dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-pill);
  background: currentColor;
}

/* Main workspace container */
.api-main {
  flex: 1 0 auto;
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-block: 0 var(--space-xl);
  padding-inline: max(var(--space-sm), env(safe-area-inset-left)) max(var(--space-sm), env(safe-area-inset-right));
}

.api-status {
  padding: var(--space-md);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  color: var(--color-muted);
  font-size: 0.92rem;
}

.api-status--error {
  border-color: var(--status-err-border);
  background: var(--status-err-bg);
  color: var(--status-err-fg);
}

/* Footer */
.api-footer {
  border-top: 1px solid var(--color-rule);
  background: var(--color-surface);
}

.api-footer__inner {
  width: 100%;
  max-width: 72rem;
  margin-inline: auto;
  padding-block: var(--space-sm);
  padding-inline: max(var(--space-sm), env(safe-area-inset-left)) max(var(--space-sm), env(safe-area-inset-right));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2xs);
  font-size: 0.82rem;
  color: var(--color-muted);
}

.api-footer__link {
  color: var(--color-ink);
  font-weight: 600;
  text-decoration: none;
  border-bottom: 1px solid var(--color-rule-strong);
  white-space: nowrap;
}

.api-footer__link:hover {
  border-bottom-color: var(--color-accent);
}

.api-footer__link:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

/* =====================================================================
 * Swagger UI 5 — Brass & Ivory overrides
 * ===================================================================== */
.swagger-ui {
  color: var(--color-ink);
  font-family: var(--font-ui);
}

.swagger-ui .topbar,
.swagger-ui .information-container {
  display: none;
}

.swagger-ui .wrapper {
  width: 100%;
  max-width: none;
  padding: 0;
  margin: 0;
}

/* Toolbar: Servers + Authorize */
.swagger-ui .scheme-container {
  margin: 0 0 var(--space-sm);
  padding: var(--space-xs) var(--space-sm);
  background: var(--color-surface);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}

.swagger-ui .scheme-container .schemes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xs);
  padding: 0;
}

.swagger-ui .scheme-container .schemes > div:first-child {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
}

.swagger-ui .scheme-container .schemes > label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2xs);
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--color-muted);
  min-width: 0;
}

.swagger-ui .servers > label {
  margin: 0;
  font-family: var(--font-ui);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-muted);
}

.swagger-ui .servers > label select {
  min-width: 0;
  max-width: 100%;
  min-height: 40px;
  padding: 0.4rem 2.1rem 0.4rem 0.75rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-rule-strong);
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 0.88rem;
  margin: 0;
}

.swagger-ui .servers-title {
  font-family: var(--font-ui);
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-muted);
}

.swagger-ui .auth-wrapper {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0;
  flex-shrink: 0;
}

/* Filter input */
.swagger-ui .filter-container {
  margin: 0 0 var(--space-md);
}

.swagger-ui .filter-container .filter {
  margin: 0;
  padding: 0;
}

.swagger-ui .filter .operation-filter-input {
  width: 100%;
  min-height: 44px;
  margin: 0;
  padding: 0.6rem 0.9rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-rule-strong);
  background: var(--color-surface);
  color: var(--color-ink);
  font-family: var(--font-ui);
  font-size: 16px;
  box-shadow: none;
  transition: border-color var(--dur-short) var(--ease-out);
}

.swagger-ui .filter .operation-filter-input::placeholder {
  color: var(--color-muted);
}

.swagger-ui .filter .operation-filter-input:focus-visible {
  outline: none;
  border-color: var(--color-focus);
  box-shadow: var(--color-focus-ring);
}

/* Tag sections */
.swagger-ui .opblock-tag-section {
  margin-bottom: var(--space-md);
}

.swagger-ui .opblock-tag {
  margin: 0 0 var(--space-xs);
  padding: var(--space-2xs) var(--space-3xs) var(--space-xs);
  border-bottom: 1px solid var(--color-rule);
  font-family: var(--font-display);
  font-size: 1.45rem;
  font-weight: 600;
  font-style: normal;
  letter-spacing: -0.015em;
  color: var(--color-ink);
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2xs) var(--space-xs);
  transition: border-color var(--dur-short) var(--ease-out);
}

.swagger-ui .opblock-tag:hover {
  background: transparent;
  border-bottom-color: var(--color-accent-border);
}

.swagger-ui .opblock-tag a.nostyle {
  color: var(--color-ink);
  text-decoration: none;
}

.swagger-ui .opblock-tag small {
  font-family: var(--font-ui);
  font-size: 0.88rem;
  font-weight: 400;
  color: var(--color-muted);
  padding: 0;
  flex: 1 1 auto;
}

.swagger-ui .opblock-tag svg {
  fill: var(--color-muted);
}

.swagger-ui .no-margin {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

/* Operation cards */
.swagger-ui .opblock {
  margin: 0;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  overflow: hidden;
  transition: border-color var(--dur-short) var(--ease-out);
}

.swagger-ui .opblock:hover {
  border-color: var(--color-rule-strong);
}

.swagger-ui .opblock.opblock-get {
  border-left: 3.5px solid var(--method-get-border);
}

.swagger-ui .opblock.opblock-post {
  border-left: 3.5px solid var(--method-post-border);
}

.swagger-ui .opblock.opblock-put {
  border-left: 3.5px solid var(--method-put-border);
}

.swagger-ui .opblock.opblock-patch {
  border-left: 3.5px solid var(--method-patch-border);
}

.swagger-ui .opblock.opblock-delete {
  border-left: 3.5px solid var(--method-delete-border);
}

.swagger-ui .opblock .opblock-summary {
  padding: var(--space-xs) var(--space-sm);
  border-bottom: 1px solid transparent;
  background: var(--color-surface);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2xs);
}

.swagger-ui .opblock.is-open .opblock-summary {
  border-bottom-color: var(--color-rule);
  background: var(--color-paper-2);
}

.swagger-ui .opblock .opblock-summary-control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2xs);
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  background: transparent;
  border: none;
  text-align: left;
  cursor: pointer;
}

.swagger-ui .opblock .opblock-summary-control:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 4px;
  border-radius: var(--radius-sm);
}

.swagger-ui .opblock .opblock-summary-method {
  min-width: 66px;
  padding: 0.28rem 0.65rem;
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-align: center;
  text-shadow: none;
  border: 1px solid transparent;
  white-space: nowrap;
}

.swagger-ui .opblock.opblock-get .opblock-summary-method {
  background: var(--method-get-bg);
  color: var(--method-get-fg);
  border-color: var(--method-get-border);
}

.swagger-ui .opblock.opblock-post .opblock-summary-method {
  background: var(--method-post-bg);
  color: var(--method-post-fg);
  border-color: var(--method-post-border);
}

.swagger-ui .opblock.opblock-put .opblock-summary-method {
  background: var(--method-put-bg);
  color: var(--method-put-fg);
  border-color: var(--method-put-border);
}

.swagger-ui .opblock.opblock-patch .opblock-summary-method {
  background: var(--method-patch-bg);
  color: var(--method-patch-fg);
  border-color: var(--method-patch-border);
}

.swagger-ui .opblock.opblock-delete .opblock-summary-method {
  background: var(--method-delete-bg);
  color: var(--method-delete-fg);
  border-color: var(--method-delete-border);
}

.swagger-ui .opblock .opblock-summary-path,
.swagger-ui .opblock .opblock-summary-path__deprecated {
  font-family: var(--font-mono);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-ink);
  padding: 0;
  max-width: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.swagger-ui .opblock .opblock-summary-path a.nostyle {
  color: var(--color-ink);
  text-decoration: none;
}

.swagger-ui .opblock .opblock-summary-description {
  flex: 1 1 100%;
  min-width: 0;
  font-family: var(--font-ui);
  font-size: 0.88rem;
  color: var(--color-muted);
  padding: 0;
}

.swagger-ui .opblock-summary .view-line-link {
  display: none;
}

.swagger-ui .authorization__btn {
  padding: 0.35rem;
  min-width: 36px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  opacity: 0.85;
}

.swagger-ui .authorization__btn svg {
  fill: var(--color-muted);
}

.swagger-ui .authorization__btn.locked svg {
  fill: var(--status-ok-fg);
}

.swagger-ui .opblock-control-arrow svg {
  fill: var(--color-muted);
}

/* Expanded operation body */
.swagger-ui .opblock-body {
  background: var(--color-paper-2);
}

.swagger-ui .opblock-body .opblock-description-wrapper,
.swagger-ui .opblock-body .opblock-external-docs-wrapper,
.swagger-ui .opblock-body .opblock-title_normal {
  padding: var(--space-sm);
  color: var(--color-ink-2);
  font-size: 0.92rem;
}

.swagger-ui .opblock-body .opblock-description-wrapper p,
.swagger-ui .opblock-body .opblock-description-wrapper li {
  color: var(--color-ink-2);
  font-family: var(--font-ui);
  line-height: 1.55;
}

.swagger-ui .opblock-section-header {
  background: var(--color-surface-soft);
  border-top: 1px solid var(--color-rule);
  border-bottom: 1px solid var(--color-rule);
  box-shadow: none;
  padding: var(--space-2xs) var(--space-sm);
  min-height: 48px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2xs);
}

.swagger-ui .opblock-section-header h4 {
  font-family: var(--font-ui);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink);
  margin: 0;
}

.swagger-ui .opblock-section-header label {
  font-family: var(--font-ui);
  font-size: 0.82rem;
  color: var(--color-muted);
  margin: 0;
}

.swagger-ui .parameters-container,
.swagger-ui .responses-inner,
.swagger-ui .table-container {
  padding: var(--space-sm);
  overflow-x: auto;
  max-width: 100%;
}

.swagger-ui .opblock-body .table-container {
  padding: 0;
}

.swagger-ui table {
  border-collapse: collapse;
}

.swagger-ui table thead tr td,
.swagger-ui table thead tr th {
  font-family: var(--font-ui);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-muted);
  border-bottom: 1px solid var(--color-rule);
  padding: var(--space-2xs) var(--space-xs);
}

.swagger-ui .response-col_status,
.swagger-ui .parameter__name {
  font-family: var(--font-mono);
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--color-ink);
}

.swagger-ui .response-col_description__inner p,
.swagger-ui .markdown p {
  font-family: var(--font-ui);
  color: var(--color-ink-2);
  margin: 0;
}

.swagger-ui .markdown code,
.swagger-ui .renderedMarkdown code {
  font-family: var(--font-mono);
  font-size: 0.85em;
  padding: 0.1rem 0.35rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-soft);
  border: 1px solid var(--color-rule);
  color: var(--color-ink);
}

/* Controls & buttons */
.swagger-ui .btn {
  font-family: var(--font-ui);
  font-size: 0.84rem;
  font-weight: 600;
  min-height: 38px;
  padding: 0.45rem 0.9rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-rule-strong);
  background: var(--color-surface);
  color: var(--color-ink);
  box-shadow: none;
  white-space: nowrap;
  transition: background-color var(--dur-short) var(--ease-out), border-color var(--dur-short) var(--ease-out), transform 100ms var(--ease-out);
}

.swagger-ui .btn:hover {
  background: var(--color-surface-soft);
  box-shadow: none;
}

.swagger-ui .btn:active {
  transform: translateY(1px);
}

.swagger-ui .btn:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.swagger-ui .btn.authorize {
  background: var(--color-accent-soft);
  border-color: var(--color-accent-border);
  color: var(--color-accent-ink);
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.swagger-ui .btn.authorize:hover {
  background: var(--color-surface-hover);
}

.swagger-ui .btn.authorize svg {
  fill: var(--color-accent-ink);
}

.swagger-ui .btn.try-out__btn {
  border-color: var(--color-accent-border);
  color: var(--color-ink);
  background: var(--color-surface);
}

.swagger-ui .btn.try-out__btn.cancel,
.swagger-ui .btn.cancel {
  border-color: var(--status-err-border);
  color: var(--status-err-fg);
  background: var(--status-err-bg);
}

.swagger-ui .btn.execute {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-surface);
}

.swagger-ui .btn.execute:hover {
  background: var(--color-ink-2);
  border-color: var(--color-ink-2);
}

.swagger-ui .execute-wrapper {
  padding: 0 var(--space-sm) var(--space-sm);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
}

.swagger-ui .btn-group {
  padding: 0 var(--space-sm) var(--space-sm);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
}

.swagger-ui .btn-group .btn {
  flex: 1 1 auto;
}

/* Inputs, selects & textareas */
.swagger-ui input[type='text'],
.swagger-ui input[type='password'],
.swagger-ui input[type='search'],
.swagger-ui input[type='email'],
.swagger-ui select,
.swagger-ui textarea {
  font-family: var(--font-mono);
  font-size: 16px;
  color: var(--color-ink);
  background-color: var(--color-surface);
  border: 1px solid var(--color-rule-strong);
  border-radius: var(--radius-md);
  box-shadow: none;
}

.swagger-ui textarea.body-param__text {
  background: var(--code-bg);
  color: var(--code-fg);
  border-color: var(--code-border);
  padding: var(--space-sm);
  min-height: 220px;
  line-height: 1.5;
  font-size: 0.86rem;
}

.swagger-ui input:focus-visible,
.swagger-ui select:focus-visible,
.swagger-ui textarea:focus-visible {
  outline: none;
  border-color: var(--color-focus);
  box-shadow: var(--color-focus-ring);
}

.swagger-ui select {
  padding: 0.35rem 2.1rem 0.35rem 0.65rem;
  min-height: 38px;
}

/* Code blocks & live responses */
.swagger-ui .highlight-code {
  position: relative;
  border-radius: var(--radius-md);
  overflow: hidden;
  border: 1px solid var(--code-border);
  background: var(--code-bg);
}

.swagger-ui .highlight-code pre,
.swagger-ui pre.microlight,
.swagger-ui .curl-command pre {
  background: var(--code-bg);
  color: var(--code-fg);
  font-family: var(--font-mono);
  font-size: 0.82rem;
  line-height: 1.55;
  padding: var(--space-sm);
  margin: 0;
  border-radius: var(--radius-md);
  overflow-x: auto;
  max-width: 100%;
}

.swagger-ui .microlight span[style*='rgb(162, 252, 162)'],
.swagger-ui .microlight span[style*='#a2fca2'] {
  color: var(--code-str);
}

.swagger-ui .microlight span[style*='rgb(252, 194, 140)'],
.swagger-ui .microlight span[style*='#fcc28c'] {
  color: var(--code-key);
}

.swagger-ui .microlight span[style*='rgb(211, 99, 99)'],
.swagger-ui .microlight span[style*='#d36363'] {
  color: var(--code-num);
}

.swagger-ui .highlight-code .copy-to-clipboard,
.swagger-ui .download-contents {
  background-color: var(--code-surface);
  color: var(--code-fg);
  border: 1px solid var(--code-border);
  border-radius: var(--radius-sm);
  font-family: var(--font-ui);
  font-size: 0.74rem;
  font-weight: 600;
  min-height: 30px;
}

.swagger-ui .request-url pre {
  background: var(--code-bg);
  color: var(--code-fg);
  border-radius: var(--radius-md);
  padding: var(--space-xs) var(--space-sm);
  font-family: var(--font-mono);
  font-size: 0.82rem;
  overflow-x: auto;
}

.swagger-ui .body-param-options {
  margin-top: var(--space-2xs);
}

.swagger-ui .tab {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
  padding: 0;
  margin-bottom: var(--space-2xs);
}

.swagger-ui .tab li {
  font-family: var(--font-ui);
  font-size: 0.82rem;
  color: var(--color-muted);
  padding: 0;
}

.swagger-ui .tab li:first-of-type::after {
  display: none;
}

.swagger-ui .tab li button.tablinks {
  padding: 0.25rem 0.65rem;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  color: var(--color-muted);
  font-family: var(--font-ui);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.swagger-ui .tab li.active button.tablinks {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-surface);
}

/* Models / Schemas */
.swagger-ui section.models {
  margin-top: var(--space-lg);
  border: 1px solid var(--color-rule);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.swagger-ui section.models h4 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 600;
  font-style: normal;
  color: var(--color-ink);
  padding: var(--space-xs) var(--space-sm);
  margin: 0;
  border-bottom: 1px solid var(--color-rule);
  background: var(--color-paper-2);
}

.swagger-ui section.models h4 button {
  color: var(--color-ink);
}

.swagger-ui section.models h4 svg {
  fill: var(--color-muted);
}

.swagger-ui section.models .model-container {
  margin: var(--space-xs) var(--space-sm);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-rule);
  background: var(--color-paper-2);
  padding: var(--space-2xs) var(--space-xs);
  overflow-x: auto;
}

.swagger-ui .model {
  font-family: var(--font-mono);
  font-size: 0.84rem;
  color: var(--color-ink);
}

.swagger-ui .model-title {
  font-family: var(--font-mono);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-ink);
}

.swagger-ui .prop-type {
  color: var(--method-put-fg);
  font-weight: 600;
}

.swagger-ui .prop-format {
  color: var(--color-muted);
}

.swagger-ui .model-box-control:focus-visible,
.swagger-ui .models-control:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/* Authorize dialog */
.swagger-ui .dialog-ux .backdrop-ux {
  background: var(--backdrop);
  backdrop-filter: blur(4px);
}

.swagger-ui .dialog-ux .modal-ux {
  width: min(560px, calc(100% - 24px));
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-rule);
  background: var(--color-surface);
  box-shadow: var(--shadow-pop);
}

.swagger-ui .dialog-ux .modal-ux-header {
  border-bottom: 1px solid var(--color-rule);
  padding: var(--space-sm) var(--space-md);
}

.swagger-ui .dialog-ux .modal-ux-header h3 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 600;
  font-style: normal;
  color: var(--color-ink);
  margin: 0;
}

.swagger-ui .dialog-ux .modal-ux-content {
  padding: var(--space-md);
}

.swagger-ui .dialog-ux .modal-ux-content h4,
.swagger-ui .dialog-ux .modal-ux-content p,
.swagger-ui .dialog-ux .modal-ux-content label {
  font-family: var(--font-ui);
  color: var(--color-ink-2);
}

.swagger-ui .dialog-ux .modal-ux-content input[type='text'] {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 0.5rem 0.75rem;
  margin-top: var(--space-2xs);
}

.swagger-ui .auth-btn-wrapper {
  gap: var(--space-2xs);
  justify-content: flex-end;
  padding-top: var(--space-sm);
}

.swagger-ui .auth-btn-wrapper .btn-done {
  background: var(--color-surface);
  border-color: var(--color-rule-strong);
  color: var(--color-ink);
}

.swagger-ui .auth-btn-wrapper .modal-btn.auth {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-surface);
}

.swagger-ui .loading-container .loading::after {
  color: var(--color-muted);
  font-family: var(--font-ui);
}

/* Tablet & desktop upgrades */
@media (min-width: 40rem) {
  .api-topbar__inner {
    padding-inline: max(var(--space-sm), env(safe-area-inset-left)) max(var(--space-sm), env(safe-area-inset-right));
    gap: var(--space-xs);
  }

  .api-brand__mark {
    width: 34px;
    height: 34px;
    font-size: 1.15rem;
  }

  .api-brand__name {
    font-size: 1.05rem;
  }

  .api-brand__tag {
    display: inline-flex;
  }

  .api-link {
    min-height: 38px;
    padding-inline: 0.75rem;
    font-size: 0.82rem;
  }

  .api-hero {
    padding-block: var(--space-lg) var(--space-md);
  }

  .swagger-ui .opblock .opblock-summary {
    flex-wrap: nowrap;
    padding: var(--space-xs) var(--space-sm);
  }

  .swagger-ui .opblock .opblock-summary-control {
    flex-wrap: nowrap;
    gap: var(--space-sm);
  }

  .swagger-ui .opblock .opblock-summary-description {
    flex: 1 1 auto;
    text-align: left;
  }

  .swagger-ui .filter .operation-filter-input {
    font-size: 0.92rem;
  }

  .swagger-ui input[type='text'],
  .swagger-ui input[type='password'],
  .swagger-ui input[type='search'],
  .swagger-ui input[type='email'],
  .swagger-ui select {
    font-size: 0.88rem;
  }
}

@media (min-width: 60rem) {
  .api-topbar__inner,
  .api-hero,
  .api-main,
  .api-footer__inner {
    padding-inline: var(--space-md);
  }
}

/* Touch hit targets */
@media (pointer: coarse) {
  .api-link,
  .swagger-ui .btn,
  .swagger-ui .authorization__btn {
    min-height: 44px;
    min-width: 44px;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
`;

export interface RenderSwaggerPageOptions {
  specUrl: string;
  healthUrl: string;
  spec?: Record<string, unknown>;
  swaggerCssHref: string;
  swaggerBundleSrc: string;
  requireAuth: boolean;
  version?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSwaggerPage(opts: RenderSwaggerPageOptions): string {
  const version = opts.version ?? '1.0.0';
  const authLabel = opts.requireAuth ? 'Auth: Bearer JWT required' : 'Auth: Optional (JWT for saves)';
  const authClass = opts.requireAuth ? 'api-chip api-chip--auth-required' : 'api-chip api-chip--auth-optional';
  const inlineSpecJson = opts.spec ? JSON.stringify(opts.spec).replace(/</g, '\\u003c') : '';
  const sourceConfig = opts.spec
    ? `spec: ${inlineSpecJson},`
    : `url: ${JSON.stringify(opts.specUrl)},`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#f5f1e8" />
    <meta name="description" content="OpenAPI reference for generating M-Decorator invoice PDFs and managing saved invoice history." />
    <title>${escapeHtml(SWAGGER_SITE_TITLE)}</title>
    <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="${escapeHtml(opts.swaggerCssHref)}" />
    <style>${SWAGGER_THEME_CSS}</style>
  </head>
  <body>
    <div class="api-shell">
      <header class="api-topbar">
        <div class="api-topbar__inner">
          <a class="api-brand" href="#top">
            <span class="api-brand__mark" aria-hidden="true">M</span>
            <span class="api-brand__name">M-Decorator</span>
            <span class="api-brand__tag">API Reference</span>
          </a>
          <nav class="api-topbar__actions" aria-label="API utilities">
            <a class="api-link" href="${escapeHtml(opts.specUrl)}" target="_blank" rel="noopener">Schema</a>
            <a class="api-link" href="${escapeHtml(opts.healthUrl)}" target="_blank" rel="noopener">Health</a>
          </nav>
        </div>
      </header>

      <section class="api-hero" id="top">
        <div class="api-hero__rule" aria-hidden="true"></div>
        <h1 class="api-hero__title">M-Decorator Invoice API</h1>
        <p class="api-hero__desc">Generate quote, invoice, receipt, and package PDFs and manage saved history.</p>
        <div class="api-meta" aria-label="API details">
          <span class="api-chip">v${escapeHtml(version)}</span>
          <span class="api-chip">OpenAPI 3.0</span>
          <span class="${authClass}"><span class="api-chip__dot" aria-hidden="true"></span>${escapeHtml(authLabel)}</span>
        </div>
      </section>

      <main class="api-main">
        <div id="swagger" aria-live="polite">
          <div class="api-status">Loading API reference…</div>
        </div>
      </main>

      <footer class="api-footer">
        <div class="api-footer__inner">
          <span>M-Decorator Invoice API · v${escapeHtml(version)}</span>
          <a class="api-footer__link" href="${escapeHtml(opts.specUrl)}" target="_blank" rel="noopener">Raw schema</a>
        </div>
      </footer>
    </div>

    <script src="${escapeHtml(opts.swaggerBundleSrc)}"></script>
    <script>
      (function () {
        var root = document.getElementById('swagger');
        function showError(message) {
          if (!root) return;
          root.innerHTML = '';
          var box = document.createElement('div');
          box.className = 'api-status api-status--error';
          box.textContent = message;
          root.appendChild(box);
        }
        if (typeof window.SwaggerUIBundle !== 'function') {
          showError('Could not load Swagger UI assets. Open the raw OpenAPI JSON link above instead.');
          return;
        }
        window.ui = window.SwaggerUIBundle({
          ${sourceConfig}
          dom_id: '#swagger',
          deepLinking: true,
          docExpansion: 'list',
          defaultModelsExpandDepth: 1,
          defaultModelExpandDepth: 2,
          filter: true,
          persistAuthorization: true,
          displayRequestDuration: true,
          tryItOutEnabled: true,
          showCommonExtensions: true,
          syntaxHighlight: {
            activate: true,
            theme: 'agate',
          },
          onFailure: function () {
            showError('Could not load the OpenAPI specification. Try refreshing or open the raw JSON link.');
          },
        });
      })();
    </script>
  </body>
</html>
`;
}
