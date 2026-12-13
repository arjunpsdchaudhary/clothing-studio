# Editor shell — visual QA evidence

Screenshots captured from the running playground (`pnpm --filter
@clothing-studio/playground dev`) with a headless Chromium build, after the
shell redesign. Captured 2026-12-13 against commit `cb9529a`.

They are evidence, not a design reference: they exist so a reviewer can confirm
what was actually rendered at each breakpoint without rebuilding the browser
tooling.

## Breakpoint coverage

| File | Viewport | State |
| --- | --- | --- |
| `desktop-1440x900-default.png` | 1440×900 | Full four-column layout, print-area artboard + rulers |
| `desktop-1440x900-selected.png` | 1440×900 | Shape selected, inspector populated |
| `tablet-900x800-default.png` | 900×800 | Rail + canvas, sheet panels closed, artboard fitted |
| `tablet-900x800-selected.png` | 900×800 | Selection driven from the canvas |
| `phone-390x844-default.png` | 390×844 | Canvas-first, bottom navigation bar |
| `phone-390x844-selected.png` | 390×844 | Selected object with transform handles |
| `phone-narrow-320x700-default.png` | 320×700 | Narrowest supported width, no horizontal overflow |
| `phone-narrow-320x700-selected.png` | 320×700 | Narrow width with a selection |

## Interaction states

| File | State |
| --- | --- |
| `d-elements.png` | Elements panel, shape presets |
| `d-text.png` | Text panel, typography presets |
| `d-uploads.png` | Uploads panel, honest disabled state |
| `d-library.png` | Library, session-only note |
| `d-library-filled.png` | A customized ellipse saved to the session library |
| `d-library-inserted.png` | The saved ellipse reinserted: same fill/stroke/size, new ID, top-most |
| `r-library-saved.png` | Library entry saved from the artboard |
| `r-rotated-insert.png` | Reinserted element rotated to 40°, still inside the safe zone |
| `d-draw.png` | Draw, planned-feature panel |
| `d-layers.png` | Layers tab, stacking order + reorder footer |
| `d-text-selected.png` | Typography inspector for a text object |
| `d-add-heading.png` | A heading inserted from the Text panel |
| `d-add-circle.png` | A circle inserted from the Elements panel |
| `d-rename.png` | Object rename in the Layers tab |
| `d-rename-doc.png` | Document rename applied through `rename_document` |
| `t-elements-sheet.png` | Tablet resource sheet (no duplicate heading) |
| `t-inspector-sheet.png` | Tablet inspector sheet |
| `p-elements-sheet.png` | Phone Elements bottom sheet |
| `p-inspector-sheet.png` | Phone inspector sheet, empty selection |
| `p-inspector-selected.png` | Phone inspector sheet, nothing-selected guidance |
| `p-narrow-text.png` | Narrow phone with the Text sheet open |

## Defects found and fixed during this pass

1. **Purple frame around the canvas** — a transparent `outline: 2px solid
   transparent` on the drop-zone wrapper, not a focus ring. Replaced with an
   inset `box-shadow`.
2. **Duplicate panel titles** in sheets (sheet header + panel heading). Panels
   now suppress their own heading when rendered inside a sheet.
3. **Ruler/artboard scale mismatch** — "fit" framed the whole (undrawn) garment
   frame while painting was scoped to the print area. Fit now uses the print
   area rectangle, including its offset inside the frame.
4. **Top-bar overflow at 320 px** — the zoom stepper and percentage are dropped
   below 380 px, keeping zoom out of the horizontal overflow region.
5. **Overlapping status pill** — moved out of the artboard label and given an
   explicit z-index above the rulers.

## Corrections after code review

6. **Library insertion replaced the saved object** — `Insert` created a generic
   rectangle or body-text preset, discarding the user's styling. It now clones
   the saved object, keeps every property, and only regenerates the ID,
   z-index and placement.
7. **`pnpm -r typecheck` and `pnpm -r test` failed on a clean checkout** — both
   resolved workspace packages through built `dist` output, so CI could not run
   them before a build. Type resolution now uses `paths` to package sources and
   Vitest aliases them to source entry points.
8. **`allowedHosts: true` disabled host-header protection** — replaced with an
   explicit allowlist (`.e2b.app` plus an opt-in env list). Verified that Arena
   preview hosts return 200 while unrelated hosts return 403.
9. **Rotated objects were placed using unrotated width/height** — library
   inserts now clamp on the rotated bounding box from the canonical
   `getObjectBoundingBoxMm` helper, and refuse with a clear message when the
   rotated footprint cannot fit without resizing.
