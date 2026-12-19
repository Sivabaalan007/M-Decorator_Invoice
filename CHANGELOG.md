# Changelog

All notable changes to this project will be documented in this file.

## [0.5.0] - 2026-12-19

### Added
- **Packages Tab & Tiered Package Builder**: Added a top-level **Packages** tab supporting **Elite** (`elitePackage`) and **Premium** (`premiumPackage`) set-based Quote, Invoice, and Receipt PDFs (`generatePackagePdf`) with customizable badges, combined or itemized package entries, tax and custom total overrides, and a catalog picker modal (`PackageCatalogModal`).
- **Upload & Edit M Decorator PDF Templates**: Added strict M Decorator PDF upload and parsing (`pdfjs-dist`) in `DecoratorTemplateAccordion` using embedded `MDECORATOR_V1` document metadata with text-layout fallback across Legacy, Modern, and Premium templates, plus row origin badges (`Edited`, `Added`) and `Add to Existing` / `Replace Items` controls.
- **Draft Autosave for Packages**: Extended `useDraftAutosave` to persist and restore Packages tab state alongside standard form fields.
- **Service Icons & Caching**: Expanded service icon assets (`iconLibrary66.ts`), added Express `compression` middleware, and added in-memory font and icon buffer caching for faster PDF rendering.

### Changed
- **Frontend Performance & Code Splitting**: Added route- and component-level lazy loading (`App`, `AuthGate`, `InvoiceHistory`, `DecoratorTemplateAccordion`, `PackagesBuilder`), Vite `manualChunks` splitting, and deferred `firebase/analytics` initialization.
- **Logo Optimization & Line Item Calculation**: Optimized `mlogo.png` assets and computed line item amounts directly in `InvoiceItemRow` without redundant effect-based state synchronization.
- **UI Consistency & Accessibility**: Unified design tokens, refined authentication, accordion, and form styles, and improved input accessibility attributes across components.

### Removed
- **Legacy Client-Side PDF & Unused Template Components**: Removed unused `@react-pdf/renderer`, `@tanstack/react-table`, and `@dnd-kit/modifiers` dependencies along with obsolete components (`DecoratorTemplate`, `DecoratorTemplateCompact`, `InvoiceDocument`, `LegacyDocument`, `App.ts`, `useTemplates.ts`).

## [0.4.0] - 2026-07-19

### Added
- **Apple iOS Inter Font**: Downloaded and integrated the 'Inter' font to be used as the default for modern themes (Corporate, Modern Minimal, Contemporary Event).
- **Wedding & Reception Theme**: Introduced a new combined theme with deep plum and warm rose-gold accents, tailored specifically for "Wedding & Reception" events.
- **Event-Specific Luxury Quotes**: Added 10 unique, elegant typography quotes to replace the previous vector centerpiece drawings on the cover page.
- **White Background for Logo**: Conditionally added a white circular badge with a gold border behind the logo on dark theme headers to ensure visibility.

### Changed
- **Date Formatting**: Restructured date formatting to enforce clean `DD-MM-YYYY` formats globally on PDFs.
- **Thank You Page Adjustments**: Fixed text overlap issues with the centerpiece on the final "Thank You" page by repositioning and resizing elements.
- **Table Formatting**: Adjusted the table layout by center-aligning the "QUANTITY" column for better proportions and presentation.

### Removed
- **Vector Artwork Centerpiece**: Removed the vector drawings (circle, mandala, tick lines) from the cover page centerpiece due to inconsistent visual quality, replacing them with clean event-specific typography quotes.

## [0.3.0] - 2026-07-13

### Added
- Feature to hide specific line item prices and amounts from the generated PDF.
- A bracket `]` indicator that spans hidden line items to visualize grouped costs.
- Custom Total feature allowing users to override the automatically calculated total sum.
- Empty item rows (quantity and unit price) now render entirely blank by default instead of zero.
- Added a row-level toggle button (`-`) to explicitly render a hyphen for blank fields when desired.

### Changed
- Adjusted font styles for hidden amount groupings to seamlessly integrate with regular item data.


## [0.2.0] - 2026-06-08

### Changed

- Set the default invoice design style to "Legacy" on application load.
- Hidden the document number field from the UI to save vertical space.
- The document number is now automatically generated in the background when the app loads.
