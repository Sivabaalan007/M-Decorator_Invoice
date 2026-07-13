# Changelog

All notable changes to this project will be documented in this file.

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
