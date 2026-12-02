# KLE-CAD

Keyboard layout editor in the browser, with corner markers for splitting a board into separate plate modules for CAD.

- Editor: [avaviel.com/kle-cad](https://avaviel.com/kle-cad) ([GitHub Pages](https://avaviel.github.io/kle-cad/))
- Companion CAD builder (YACB): [avaviel.com/yacb](https://avaviel.com/yacb) ([GitHub Pages](https://avaviel.github.io/yacb/))

## What's different from kle-ng

- Drop corner markers (`Add Corner`) around each separate plate section (split halves, numpad, macropads) and adjust offset, corner rounding, and outline mode in the Modules tab.
- One-click **Send to YACB**, **Copy**, and **Paste** buttons to move layouts straight into [YACB](https://avaviel.com/yacb) for DXF/SVG plate generation.
- Keeps standard KLE JSON, QMK, VIA, Ergogen, PNG, SVG, and HTML import/export.

## Development

```bash
npm install
npm run dev
```

Checks:

```bash
npm run type-check
npx vitest run
npm run lint
npm run build-only
```

## License

MIT. Forked from [adamws/kle-ng](https://github.com/adamws/kle-ng) (MIT), based on the original [Keyboard Layout Editor](https://www.keyboard-layout-editor.com/).
