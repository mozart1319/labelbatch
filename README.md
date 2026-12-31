# LabelBatch — Barcode Label Maker

Offline barcode label maker for small batches: import a CSV or a plain list, generate Code128, QR, EAN-13 and UPC-A codes, preview full label sheets, then print them or save them as PDF from the print dialog.

**Price: USD 6.99 one-time purchase** (Microsoft Store listing). No subscription, no in-app purchases, no account.

## What it does

- Manual entry, CSV import (by header name: `value`, `title`, `sub`, `qty`, `type`) or pasted list import
- Code128, QR code, EAN-13 and UPC-A — EAN-13/UPC-A accept the number without a check digit and append it, or verify a full number with check digit
- Copies per item, sheet presets (Letter 30-up, Letter 10-up, A4 21-up) plus custom rows/columns, label size, gaps and margins in mm
- Blank-label offset for partly used sheets ("Start at label #")
- Whole-page print layout with `@page` size — Print / Save as PDF from the browser print dialog (margins: None, scale 100%)
- Local autosave and JSON backup export/restore
- Works offline after first load (service worker). Nothing is uploaded; codes are generated on your device.

Deliberately narrow: this is an import → generate → print tool. It has no drag-and-drop label designer and no cloud accounts.

## Local run

Serve this folder with any static server, for example:

```bash
python3 -m http.server 8765
```

then open <http://127.0.0.1:8765/>.

## Privacy

See [PRIVACY.md](PRIVACY.md). No account, no analytics, no tracking, no uploads.

## Credits

Bundled libraries (offline copies in `assets/vendor/`): JsBarcode 3.11.6 (MIT) and QR Code Generator for JavaScript by Kazuhiko Arase (MIT). See the license headers in those files.

USD 6.99 is the planned Microsoft Store one-time purchase price for LabelBatch.
