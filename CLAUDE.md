# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Hebrew (RTL) whiteboard for private math/physics/probability tutoring. The teacher uses it alone (mouse + keyboard) and screen-shares it over Zoom. Lessons are notebooks of pages that combine Excalidraw drawing, LaTeX equations, Hebrew paragraphs with formulas, Desmos graphs, ready-made figures, and tools that compute with GeoGebra's CAS. Every student has a profile (5-unit Bagrut, linear algebra, calculus 1, calculus 2, differential equations, probability) that decides what the knowledge panel shows. Plans and decisions are in `docs/PHASE-U5.md` (done), `docs/PHASE-C1.md` (calculus 1, done), `docs/PHASE-PS.md` (probability and statistics, done) and `docs/PHASE-AL.md` (linear algebra, done except quadratic forms). `docs/PHASE-NX.md` is done: Bagrut topics in steps, line and surface integrals, Laplace and systems, Markov chains. `docs/PHASE-SC.md` is done: formula sheets (done), step-by-step solving (done), the rest of linear algebra (done), calculus 2 (done) and differential equations (done). The live site is https://math-lessons-xi.vercel.app. It is a static site with no backend: all data lives in the browser's IndexedDB. The owner knows only Python, so UI text and the README are in Hebrew. The README stays short; the full user guide is `docs/GUIDE.md`, and a change in how something is used is written there.

## Commands

```bash
npm run dev            # Vite dev server on http://localhost:5173 (strictPort — see below)
npm run build          # tsc -b && vite build (also generates the PWA service worker)
npm test               # vitest run (all unit tests)
npx vitest run src/solve/solve.test.ts      # one test file
npx vitest run -t "two-way table"           # tests matching a name
npx tsc --noEmit -p .  # type-check only
npm run e2e            # Playwright tests of the production build (run `npm run build` first)
npm run deploy         # manual fallback: npx vercel --prod (needs an interactive Vercel login by the user)
```

- `predev`/`prebuild` run `scripts/copy-assets.mjs`, which copies the MathLive and Excalidraw fonts, and the PDF.js decoders and fonts, from `node_modules` into `public/` (gitignored). The app needs them to work offline.
- `start.bat` is the double-click launcher for the owner.
- The port is fixed at 5173 on purpose. IndexedDB is per origin, including the port, so a different port means the lessons seem to "disappear".
- `e2e/*.e2e.ts` are the browser tests, with a fake Desmos. They cover what the unit tests can't reach, mainly `BoardScreen`. GitHub Actions (`.github/workflows/ci.yml`) runs both kinds on every push.
- Unit tests run in Node. Anything that imports `@excalidraw/excalidraw` at runtime fails under Vitest (JSON import error), so pure logic is kept in separate modules: `probability/{tree,venn,table,fraction,shapes}.ts`, `sim/*.ts`, `graph/{fromLatex,list,ready}.ts`, `geo/*.ts`, `draw/*.ts`, `investigate/*.ts`, `analysis/*.ts`, `stats/*.ts`, `linalg/*.ts`, `multi/*.ts`, `fields/*.ts`, `ode/*.ts`, `laplace/*.ts`, `systems/*.ts`, `markov/*.ts`, `steps/*.ts`, `{induction,words,optimum,analytic,trig,progression,complex,spatial,study,parameter,tangent,chance,plane,letters,proofs,fprime,revolve,growth}/*.ts`, `solve/{latexToGgb,ggbToLatex,quickSolve}.ts`, `storage/searchText.ts`, `home/backupFiles.ts`, `para/{parse,slashInsert}.ts`, `board/{placement,photo}.ts`, `pdf/crop.ts`, `library/sheets/*.ts`, `export/{pdfLayout,png}.ts`. `library/library.test.ts` renders every formula of the built-in content. `storage/db.test.ts` uses `fake-indexeddb`.

## Architecture

**Routing and screens.** `App.tsx` is a tiny hash router: `#/board/<id>` (or `#/board/<id>/<page>`) shows `BoardScreen`, `#/student/<id>` shows `StudentPage`, `#/teacher/<board id>` shows `TeacherScreen`, anything else shows `HomeScreen` (students, lessons, templates). The screens other than home are loaded lazily (`screen()`), and the board is fetched in the background right after the home screen shows. Nothing that the home screen imports may import Excalidraw or MathJax. Backup/restore is in `SettingsDialog`.

**Storage (`storage/db.ts`, Dexie, schema version 3).** There are four tables:
- `boards` holds light metadata for the library list.
- `contents` holds `pages[]` (each page has Excalidraw elements and a saved view) plus a single board-level `files` map that all pages share. Saving prunes files that no page references.
- `students` holds name, profile, pinned item ids, topic progress and notes.
- `snippets` holds the teacher's own library items.

Two released versions of the app both used schema number 2: the October 2026 site (no students, snippets sorted by course) and the U5 branch. Version 2 therefore declares the tables of both, and the version 3 upgrade must work from either one and from version 1: it creates students from the free-text names and converts old snippets (`library/legacy.ts`). `db.test.ts` covers all the starting points. Any further change needs version 4, except an optional field without an index (`text`, `deletedAt`, `trash`).

- **Trash:** `deletedAt` on a board (every list and `getBoard` skip it) and `trash` in the contents for deleted pages. Both are purged after `TRASH_DAYS`, and neither goes into a backup.
- **Search:** `searchText.ts` (pure) writes the words of every page to `boards.text` when a lesson is saved; `indexOldBoards` fills it for older lessons.
- **Automatic backup** (`home/autoBackup.ts`): writes to a folder through the File System Access API. The folder handle is in a separate database, `math-lessons-local`, because it belongs to the browser and not to the lessons. The status is a small store (`useAutoBackup`). `backupFiles.ts` (pure) has the names of the files, which are in Latin letters on purpose: without a UTF-8 locale Chrome on Linux can't create a file with a Hebrew name, and says "the path supplied exists".

Templates are boards with `isTemplate: true`. Backup and restore is a JSON dump of all tables (files of versions 1 and 2 still load, old snippets included). `backupFile.ts` (pure) checks a file and compares it with this computer; `RestoreDialog` shows the result, and a record that is newer here is replaced only when the teacher asks. Per-browser preferences are in `settings.ts` (localStorage).

**Board (`board/BoardScreen.tsx`).**
- `BoardScreen` holds the state, saving, pages and insertions. Around it: `TopBar`, `PresentBar` and `BoardWelcome` (what is shown), `useShortcuts`, `usePresenting`, `useRightEdge` and `useTeacherWindow` (behaviour), `contextActions.ts` (buttons of the selected item), `boardItems.ts` and `boardDefaults.ts`.
- Each page is its own Excalidraw scene. The `<Excalidraw key={page.id}>` remounts on every page switch, so `initialData` is only read at mount.
- Before switching, `saveNow()` copies the live scene into `contentRef`. The API is set to `null` while remounting so nothing reads the old scene.
- A lesson is open in one tab at a time (`useBoardLock.ts`, Web Locks). `BoardScreen` is only the lock, and `Board` inside it is the real screen. Taking the lesson to another tab makes the first one save and let go.
- The last save runs in a `useLayoutEffect` cleanup, before Excalidraw is taken down. Later its scene is empty, and saving it would erase the page. `saveNow` writes nothing when nothing changed.
- With a Hebrew keyboard `useShortcuts` replaces the letter of the event by the English one of the same key (`latinKey`), so Excalidraw's own shortcuts work too.
- Autosave is debounced from `onChange`, which compares `hashElementsVersion`.
- Tool settings (`CARRIED_KEYS`) carry over between pages.
- While presenting (the button: full screen, Alt+C: inside the window) an open tool and the knowledge panel stay mounted but hidden, so they come back as they were (`hiddenTool`).
- `excalidrawSetup.ts` force-registers the `he-IL` locale. Excalidraw hides locales below 85% translated, and Hebrew is about 77%.

**Custom element types** are plain Excalidraw elements, marked by `customData`:
- **Equations** (`math/`) are `image` elements with `customData.kind === "math"`, an SVG rendered from LaTeX by MathJax (`latexToSvg.ts`).
  - They are edited in `EquationEditor`, docked under the board, which syncs a MathLive visual field with a raw-LaTeX textarea. Shift+Enter inserts and keeps the editor open for the next line.
  - Double-click and Enter on an equation are intercepted in the capture phase, because Excalidraw would otherwise start image cropping.
  - A new item is placed under the currently selected element ("next line"), see `board/placement.ts` and `board/svgElement.ts`.
  - Hebrew inside `\text{}` is joined into one RTL `<text>` per run (`joinHebrew`).
- **Paragraphs** (`para/`) have `kind === "para"`: Hebrew text with `$...$` formulas, rendered as an SVG with `foreignObject`. `/` opens the slash menu (`slashCommands.ts`; `/3x4` is a matrix of that size).
- **Photos** (`board/photo.ts`, `photoActions.ts`) have `kind === "photo"`. A pasted or imported raster is wrapped in an SVG so that it can follow the dark board; PDF export stays light.
- **Graphs** (`graph/graphs.tsx`) are `embeddable` elements with `customData.kind === "ggb"`. The `engine` field is `geogebra` or `desmos` (missing means GeoGebra; new graphs are always Desmos, old GeoGebra ones must keep opening) and `app` is `graphing` or `3d`.
  - `renderEmbeddable` returns a same-origin iframe: `public/ggb.html` or `public/desmos.html`.
  - The iframe pages talk to the board through `window.mlGgbBridge` (`getInitial` / `onChange`). They save the engine state (`base64` for GeoGebra, `state` JSON for Desmos) plus a PNG `snapshot`.
  - "הצג בגרף" on an equation: `graph/fromLatex.ts` (pure) turns the LaTeX into Desmos expressions, and `addToGraph` adds them to the graph on the screen.
  - The panel "פונקציות וגרפים מוכנים" (`GraphsPanel`) edits a list of rows and sliders. `list.ts` (pure) turns it into a seed and back, `ready.ts` has the ready graphs. For a graph on the board, `changeGraph` changes it by expression id; an untouched row goes back exactly as Desmos wrote it, and a slider only if it was changed in the panel.
  - State updates use `CaptureUpdateAction.NEVER`, so graph edits don't fill the board's undo history.
  - The snapshot is used for thumbnails and PDF export (`export/snapshots.ts` swaps graphs for images, keeping their proportions).
- **Probability diagrams** (`probability/`): generators build Excalidraw *skeletons*. `materialize.ts` converts them, applies the text anchors from `customData.anchor`, groups the elements, and places them on the board.
- **Simulations** (`sim/`) are `embeddable` elements with `kind === "sim"`. A simulation is pure (`Sim` in `types.ts`: plain JSON state, `draw` returns SVG in light colours), so the board, the full screen and the PDF (`simPicture`) share one drawing. The live state is in `store.ts` and is written to the element after it settles; `flushSims()` must run before a page is saved. `CARD_SIMS` links library cards to simulations, `SIM_GROUPS` divides the panel. A simulation can take clicks on an empty place with `press`. The simulations of theorems have ready examples (`pickExample` in `examples.ts`), at least one of them a counterexample (`against`).
- **Dynamic geometry** (`geo/`) is one simulation, `geo`. Its state holds a construction as JSON (`doc`): a list of objects, each defined by earlier ones. `model.ts` places them, `templates.ts` has the ready figures (same ids as `draw/geometry.ts`, so a fixed figure can be opened as a dynamic one), `build.ts` the building tools. `geo.test.ts` checks each theorem while the points move.
- **Figures** (`draw/`) use the same skeletons and `materialize.ts`: geometry templates, solids, unit circle, Gauss plane, tables. A figure keeps the tool and its `useKept` settings in `customData` of its first element (`FigureData`), so "ערוך ציור" can reopen the tool and replace the group in place. A setting that isn't kept with `useKept` is therefore lost.

- **Graphs made by tools** (`graph/GraphButton.tsx`, `linkGraph`): the button gives the graph a `link` key, and from then on sends every new seed with `update: true`. `desmos.html` applies a seed to expressions with ids `seed0`, `seed1`… (or the row's own `id`), so what the teacher added stays, and so does a slider that was moved. A seed that changes while the graph isn't loaded is marked `pending`. The bar under the graph (`slider`, `readouts` in `seed.ts`) is built by `desmos.html`. The N or δ for each ε of the slider is computed by us and sent as a list, never by Desmos.
- **Drawing on a graph:** embeds always cover the ink, so `freezeGraph` swaps the graph for a photo that keeps the graph in `customData.graph`, and `thawGraph` swaps it back.
- **Split screen** (`dockGraph`, `DockedGraph`): the iframe itself moves beside the board and its place on the board shows a note. A moved iframe reloads, so `flushGraphs()` runs first, as it does before a page is saved.

**Theme (`theme/theme.ts`).** The setting is auto/dark/light, and `resolveTheme` is the only place that says what Auto means (dark). Colours are CSS variables on `html[data-theme]`. Elements are always stored in light colours; Excalidraw and `.math-img` invert them. Graph snapshots, thumbnails and PDF are always light.

**Knowledge panel (`library/`, `profiles/profiles.ts`).** Content is stored by topic (`content/*.ts`), not by profile. `content/linalg.ts` holds linear algebra (1 and 2), `content/infi/` calculus 1, `content/calc2/` calculus 2, `content/ode/` differential equations, `content/prob/` university probability and `content/stat/` statistics. Students pin cards by id, so an id is never renamed; a card that is replaced gets a line in `library/aliases.ts`. A profile is a list of tabs, each with topics and tools, so any student can borrow any topic. The content is written by us; no exam questions are copied (copyright).

**Formula sheets (`library/sheets/`).** A sheet is a title, the profiles that show it, and groups of rows (LaTeX, with an optional Hebrew label). `types.ts` turns a row into an equation and a whole sheet into one paragraph (`groupSource`), and `export/sheetsPdf.ts` draws the same paragraphs in two columns on A4. A formula wider than a column would be cut, and `sheets.test.ts` checks for that. `SheetCard.tsx` is used in the panel and in `home/SheetsDialog.tsx`, which is loaded lazily because it needs MathJax.

**Tools (`board/tools.ts`, `board/ToolHost.tsx`).** A tool is a side panel that takes the place of the knowledge panel and acts only through `BoardActions` (paragraph, equation, diagram, graph, picture, simulation). To add one: an id in `profiles.ts`, an entry in `TOOLS` and `TOOL_GROUPS`, a panel in `ToolHost`. The tools menu puts the lesson profile's tools first (`toolGroups`). A figure on the board remembers the id of its tool, so a tool that is taken away gets a line in `board/oldTools.ts`, which opens its figures in the one that replaced it.
- `investigate/` finds domain, asymptotes, extrema and inflections with the CAS and checks each result numerically. What it can't confirm is shown as "לא אומת, בדוק ידנית".
- `analysis/` (calculus 1) works offline, without the CAS. `asymptotic.ts` expands an expression at a point or at infinity and decides limits, series, improper integrals and discontinuities; `integrate.ts` finds antiderivatives with the steps a student would write (each method has its own file: `parts.ts`, `quadratic.ts`, `waves.ts`, `roots.ts`, `hyperbolic.ts`; the shared helpers are in `factors.ts`), and every result is checked by differentiating; `nonElementary.ts` says "no elementary antiderivative" only about known families; `feynman.ts` has the ready examples with a parameter; `quadrature.ts` is the numeric cross-check. An undecided case says "לא הוכרע", never a guess from partial sums.
- `stats/` (probability) has the distributions, the density of g(X) (`transform.ts`), two variables (`region.ts` swaps the order of integration, `joint.ts`) and the exact law of a sum (`clt.ts`). Conventions: V(X), geometric from 1, exponential by its rate.
  - Statistics: `laws.ts` has Z, t, χ² and F, `means.ts` the estimate, its standard error and its law, which `intervals.ts` and `hypothesis.ts` share (`report` writes the steps that every test has). `tables.ts` explains how a critical value is read from a printed table and draws that part of it. `mle.ts` has the worked examples, `write.ts` the numbers in the answers and what is pasted from Excel. Conventions: S² with n − 1, H₀ with equality, quantiles by the area on the left (z_{1−α/2}).
- `linalg/` (linear algebra) is exact, offline and generic over a `Field` (`field.ts`: ℚ with BigInt, ℚ(i), ℤₚ, and `fractions` for one parameter). `matrix.ts` has the row operations and `nextStep`, which is what the hint and every worked reduction use. `cases.ts` finds the special values of a parameter: `casesOf` compares the canonical form of the general case with the one at each suspect value, so a panel must pass as `cores` every matrix whose reduction its answer depends on. An irrational value is calculated with in `quotient`. `answers.ts` writes the solutions as `Step`s, `ui/parts.tsx` has the grid and the step list. `eigen.ts` finds the eigenvalues (`spectrum`: when they need a square root, the matrix is lifted to `surds(d)`), diagonalizes, and writes Aⁿ and recurrences; `jordan.ts` has the chains of vectors, `orthogonal.ts` Gram–Schmidt and symmetric matrices. Conventions: p_A(λ) = det(A − λI), the ones of J above the diagonal, normalizing only at the end.
- `multi/` (calculus 2) is offline. `common.ts` reads a surface or a constraint and tidies expressions (`tidy`, `exactly`, `tex`); `pair.ts` solves a system of two equations by factoring into cases and checks with Newton's method that no point is missing; `surface.ts` has partial derivatives, the tangent plane, critical points and Lagrange multipliers; `double.ts` the double integral. "auto" tries the given order, the swapped one (`swap` in `stats/region.ts`), polar coordinates (`asPolar`), and only then a number that is marked as not verified. The simulations are `sim/surfaces.ts` (level curves by marching squares, `contour.ts`) and `sim/sweep.ts`; their function is in `f` and not in `latex`, because "החלף פונקציה" is for one variable.
- `fields/` (calculus 2, the tool "אינטגרלים קוויים ומשטחיים") is offline. `line.ts` has line integrals, the potential, and Green (`greenOpen` closes an open path and subtracts); `space.ts` the surfaces and bodies, flux, Gauss (`Lid`: a surface without its lid is closed and subtracted) and Stokes. `nested.ts` writes an integral of two or three levels. Every answer has a second, numeric calculation from the definition (`verified`). A field that isn't defined inside the region is calculated directly and the reason is written. `sim/vectorField.ts` has the two simulations, `work` and `flow`.
- `ode/` (the tool "מד״ר בצעדים") is offline. `read.ts` reads the equation and the conditions after a comma. `first.ts` lists the ways that fit (`waysOf`) and solves by each of them; `second.ts` has constant coefficients, Euler's equation, the guess (undetermined coefficients) and variation of parameters. A solution is an `Expr` with the variables `C`, or `C_1` and `C_2`. `forms.ts` (`neat`) picks the shortest of several equal forms, and the integrals come from `analysis/integrate.ts`. Every solution is put back into the equation with numbers (`verified`). `field.ts` follows a solution numerically for the simulation `sim/slope.ts`; `sim/spring.ts` is damping and resonance.
- `laplace/` (the tool "התמרת לפלס") is offline. A function of t is a list of `Term`s c·tᵏ·e^{at}·cos or sin (`terms.ts`), and everything is calculated on that list. `inverse.ts` factors the denominator and finds the partial fractions, `solve.ts` has initial value problems, the convolution and integral equations. No step function and no delta, on purpose.
- `systems/` (the tool "מערכות מד״ר") is offline. `read.ts` reads x'=…, y'=…, and `asLinear` decides which way it goes. `linear.ts` solves by eigenvalues or by elimination, `nonlinear.ts` finds the equilibria and classifies by the Jacobian; a centre is written only when a first integral proves it, otherwise "לא הוכרע". `flow.ts` follows a solution numerically for the simulation `sim/phase.ts`.
- `markov/` (the tool "שרשראות מרקוב") is offline and exact over ℚ, on top of `linalg/`. The rows of P add up to 1 and π is a row vector. `chain.ts` reads the matrix, finds the classes with their periods and the stationary distribution; `answers.ts` writes the solutions, `walk.ts` the random walks (on ℤ, on a segment, on a graph). `picture.ts` has one layout for the transition diagram, shared by the drawing on the board and the simulation `sim/markov.ts`; `sim/walk.ts` is the random walk. No absorption probabilities and no hitting times, on purpose.
- `steps/` (the tool "פתרון בצעדים") writes solutions the way they are written on a board. `read.ts` decides from the LaTeX what the exercise is, and `solverFor` which tool opens from "פתור בצעדים" on an equation. `equation.ts`, `inequality.ts`, `system.ts`, `derivative.ts` and `limit.ts` collect lines in `Notes`; a way that turns out not to work is rolled back (`attempt`). Every answer is checked with numbers (`verified`), and something that isn't solved throws `NoWay` with a message for the teacher. Limits try algebra and the known limits before L'Hôpital; the second argument of `solveLimit` asks for L'Hôpital.
- The tools of the Bagrut profile write their solutions on top of `steps/` (`Notes`, `NoWay`, `solveIt`), and check every answer with numbers. `steps/radical.ts` writes a number by hand, with one root if needed.
  - `induction/`: `claim.ts` reads the claim and `terms.ts` keeps an expression in the normal form Σ c(k)·bᵏ·(k!)ᵐ, in which the step is compared. A step that isn't finished says so (`complete: false`).
  - `words/`: word problems of six subjects (motion, work, percent, trade, mixture, area), each a table where one column is the product of the other two. `model.ts` completes the table and builds the equation, `track.ts` draws, `templates.ts` has the ready ones.
  - `optimum/`: `situations.ts` has the shapes. Each one builds its story, its function, its picture and the way back from the mouse to x, and `solve.ts` and the simulation `sim/optimum.ts` share it.
  - `analytic/`: every curve is a `Quad` (Ax² + By² + Cx + Dy + E, never xy) that `curveOf` classifies. `tasks.ts` has one function for each question, and `figure.ts` draws the axes, the curves and the points as skeletons. `letters.ts` has the questions with up to four letters, on top of `letters/`.
  - `trig/`: `angles.ts` holds an angle as a combination of letters and a shift, in degrees or radians. `solve.ts` returns families (`at` + k·`every`), and `prove.ts` compares the two sides as polynomials in sin and cos (`steps/ring.ts`), so an identity is decided and not only tried. A range after a comma is read by `splitRange`; radians are the default.
  - `progression/`: `givens.ts` reads the data and gets two equations, `solve.ts` finds a₁ and d or q, `kinds.ts` has the other questions.
  - `complex/`: `number.ts` reads and writes complex numbers (`\overline`, `cis` and `Re` go through the reader as functions that it knows), `calc.ts` calculates one operation in a line, `equation.ts` solves by a polynomial in z or by z = x + yi, and `locus.ts` identifies the curve. Angles are in degrees.
  - `draw/triangleSteps.ts` writes the way of the triangle solver.
  - `spatial/` (the tool "וקטורים ומרחב בצעדים", which replaced two tools): `common.ts` has vectors of three numbers and the steps that are shared, `space.ts` reads points, lines and planes (a plane in three forms), `vectors.ts` the questions about two vectors, a ratio and a volume, `coords.ts` points, lines and planes, where `Way` says if a normal comes from two equations or from a vector product, `solid.ts` a solid with measures, `basis.ts` the vectors u, v, w in a solid (`bodyOf` gives it its letters), and `crossing.ts` lines and planes that cross in it. `scene.ts` draws them all in an oblique projection, with the hidden edges dashed.
  - `study/` (the tool "חקירת פונקציה בצעדים"): `study.ts` returns a section for each part of the question, `base.ts` reads the function (`Fun`) and writes values, `exactly.ts` turns a number back into fractions, e, π, roots and logarithms that appear in the function, and `sketch.ts` draws (`drawSketch`; `tangent/` uses it too, with shaded areas). `ui/Covered.tsx` is a drawing that is hidden until clicked.
  - `parameter/`: `read.ts` finds the letter and a substitution that makes the equation quadratic (x², aˣ, √x, |x|, ln x), `solve.ts` has the questions (`TASKS`). The value where the coefficient of x² is zero is always a case of its own.
  - `tangent/`: `tangent.ts` and `area.ts` have the kinds of questions, `common.ts` the lines. An area is checked with thin slices.
  - `chance/`: `tree.ts` (stages, and drawing from a bag), `table.ts` (completes the 2×2 table from any givens, with x when a value is missing), `binomial.ts`. Fractions stay exact when they were typed as fractions.
  - `plane/`: `shape.ts` names the sides and the angles (`s:AB`, `a:ABC`; ∠ABD and ∠ABC are one key when D is on BC). `solve.ts` finds everything it can in rounds, then keeps only the steps that lead to the target (`way`), and measures the answer on the points of the drawing.
  - `letters/`: functions with up to four letters. `world.ts` holds what is known about the letters (typed conditions and what the case adds) and decides signs from it, `cases.ts` divides into cases when a sign isn't known, `study.ts` writes the sections, and `find.ts` and `system.ts` find the letters from given facts. An answer is checked at several values of the letters.
  - `proofs/`: `library.ts` has the ready proofs (rows of claim and reason; every claim in `claims.ts` can be measured, and the tests measure it on several drawings), `calc.ts` the calculations by a theorem.
  - `fprime/`: from f' to f. `shape.ts` builds a curve from zeros and turning points, `conclude.ts` writes what follows for f, `areas.ts` and `transform.ts` have the other two topics.
  - `revolve/`: volumes around the x-axis only, on purpose. `body.ts` draws the body.
  - `growth/combined.ts`: two quantities, a rate that changes on the way, two measurements. The question about one quantity is still `draw/growth.ts`.
  - `trig/inequality.ts` and the double inequality in `steps/inequality.ts` finish the inequalities.
  - `steps/ui/Solution.tsx` shows the answer of trig, progression, spatial and most of the tools above.
- `analysis/` and `stats/` build on the `Expr` tree of `investigate/expr.ts`. `toNotebook` writes it the way it's written by hand; `toLatex` is the form to send to Desmos.
- Answers are covered until clicked (`answersHidden()` in `settings.ts`), because the student sees the screen.

**Teacher window (`teacher/`).** Off by default (setting). It is a second window of the same site that talks to the board over a `BroadcastChannel` per board (`channel.ts`); `remoteActions` implements `BoardActions` by sending messages, so every tool panel works there unchanged. Answers are always visible in it.

**PDF import (`pdf/`).** PDF.js is loaded only when a file is opened. The marked part of a page is added as a normal photo element.

**Graph embed details.**
- Graphs are always interactive. The wrapper has `pointer-events: none` and the iframe has `auto`, so the grey header bar lets clicks fall through to the canvas (to drag or select) while the graph itself gets the mouse directly.
- Excalidraw scales embeds by the board zoom. `renderEmbeddable` counter-scales the content (`scale(uiScale / zoom)`), so the graph UI stays readable at any zoom. `uiScale` is the per-graph A−/A+ setting.
- Embeds always render above canvas content. `board/sceneUtils.placementCenter` avoids putting new items under a graph, and `ensureVisible` scrolls to new items.
- "Full screen" opens the same graph in `GraphFocus`; edits are written back when it closes.
- RTL fixes live in `styles/app.css`: embed containers need `left: 0`.

**Quick solve (`solve/`).**
- `cas.ts` lazily loads a hidden GeoGebra CAS iframe (`public/cas.html`) and keeps it for the session.
- `latexToGgb` converts the editor's LaTeX into GeoGebra syntax. Two conventions: a lone `e` becomes `ℯ`, and `\log` without a base becomes `lg` (base 10).
- `quickSolve.planSolve` builds commands, falling back to `NSolve`/`NIntegral`. `SOLVE_GROUPS` decides which rows of buttons are shown (the matrix row appears only when the editor holds a matrix).
- A matrix is a list of lists in GeoGebra: `\begin{pmatrix}` ↔ `{{1,2},{3,4}}`, `^{T}` → `Transpose`, `^{-1}` → `Invert`, bars → `Determinant`. The CAS ignores special values of a letter inside a matrix (rank, inverse), so such answers carry a note.
- `ggbToLatex` parses GeoGebra output (e.g. `{x = -2, x = 2}`, `1 / 3 x³ + c_{1}`) back into LaTeX.
- `evalCommandCAS` returns `"?"` until Giac has loaded, which is why `getCas()` polls `1+1`.

**PDF export (`export/exportPdf.ts`).** Each non-empty page is rendered once through `exportToCanvas`, and `splitOnA4` (`pdfLayout.ts`, pure) puts it on one A4 sheet, or cuts a long page between its items into several. The lesson, student and date are on the first sheet only. Hebrew text is drawn on a canvas and added as an image, because jsPDF can't render it without an embedded font.

**PWA and deploy.**
- `vite-plugin-pwa` (`vite.config.ts`) precaches the app shell, so that every tool works offline after one visit. It excludes the 13 MB Xiaolai CJK font and the chunks that only unused parts of Excalidraw need (Mermaid diagrams, other languages; `findUnusedChunks`).
- `src/pwa.ts` captures `beforeinstallprompt` for the "Install app" button.
- The GitHub repo is connected to the Vercel project `math-lessons`: a push to `main` goes live, other branches get previews. `vercel.json` and `.vercelignore` configure a Vite static deploy.
- `base` is `"./"`, so the build also works under a sub-path. Files from `public/` are addressed with `import.meta.env.BASE_URL`, or with `assetUrl()` when a library resolves the path itself (MathLive, the PDF worker). Such mistakes show up only in the production build: check with `npm run build`, then `npm run preview`.
- `scripts/make-icons.py` (standard library only) regenerates the PNG icons.

## Gotchas

- Excalidraw's stylesheet is imported in `main.tsx`, before `app.css`, which overrides it. With the lazy board it would load last and win.
- A paragraph's font must be one that is installed on the computer: an SVG picture can't load a web font, so its text would come out wider than was measured.
- GeoGebra and Desmos load from the internet. Drawing and equations work offline.
- `public/desmos.html` holds the owner's Desmos API key as the default (HANDOFF.md, section 3: a client-side key is visible anyway). A key in `localStorage["math-lessons:desmosApiKey"]` (settings dialog) replaces it. Don't copy the key into other files or into docs. The Desmos UI has no Hebrew. `Calculator3D.asyncScreenshot` throws, so `desmos.html` falls back to `screenshot()`, which keeps the dark colours and is inverted there.
- Under 500px of height Excalidraw switches to its phone layout and its buttons move. `.canvas-wrap > .excalidraw` therefore has a minimum height, and an open editor covers its bottom part (`viewBox` accounts for this).
- Excalidraw's Nunito font has no √, Greek or Hebrew; `materialize.ts` uses Helvetica for such labels.
- When generating files that contain LaTeX, don't pass it through Python or shell string literals. `\f`, `\r` and `\i` turn into control characters or warnings. Use the Edit/Write tools, or `String.raw` in TS.
- Give `useEffect` callbacks braces when they call `scrollIntoView`: newer Chrome returns a promise from it, React takes that for a cleanup function, and the whole app goes blank.
- `hi.txt` in the root belongs to the user. Leave it alone.
