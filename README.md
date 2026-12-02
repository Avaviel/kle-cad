# KLE-CAD

Browser-based keyboard layout editor with multi-module plate outline markers for CAD workflows.

- **Editor:** [avaviel.com/kle-cad](https://avaviel.com/kle-cad) ([GitHub Pages](https://avaviel.github.io/kle-cad/))
- **Companion DXF/CAD builder (YACB):** [avaviel.com/yacb](https://avaviel.com/yacb) ([GitHub Pages](https://avaviel.github.io/yacb/))

## What it adds

- **Multi-module outlines:** Place corner markers (`Add Corner`) to split a board into separate plate modules, adjust per-module offset, corner rounding, and outline mode in the **Modules** tab, and preview the dashed plate outlines directly on the canvas.
- **YACB handoff:** One-click **Send to YACB**, **Copy**, and **Paste** toolbar buttons for moving KLE JSON (including module metadata) straight into [YACB](https://avaviel.com/yacb) to generate DXF files for CAD and 3D printing.
- **Standard KLE compatibility:** Imports and exports KLE JSON, QMK, VIA, Ergogen, PNG (with embedded layout), SVG, and HTML.

## Development

```bash
npm install
npm run dev
```

Run checks:

```bash
npm run type-check
npx vitest run
npm run lint
npm run build-only
```

## License & Attribution

MIT License. Based on [adamws/kle-ng](https://github.com/adamws/kle-ng) (MIT) and the original [Keyboard Layout Editor](https://www.keyboard-layout-editor.com/).
