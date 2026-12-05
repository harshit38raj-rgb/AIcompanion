# AI Learning Companion – Teach, Don’t Tell

Socratic Binary Search learning companion powered by server-side Gemini evaluation, a strict 3-turn / 2-hint state machine, interactive array scratchpad, flashcards, session progress dashboard, AI concept chat, and a presentational 3D Search Stage.

## Running & Testing

```bash
npm install
npm run dev      # Starts Express + Vite on port 3000
npm test         # Runs state-machine and 3D stage unit tests
npm run lint     # Runs tsc --noEmit
npm run build    # Builds client bundle into dist/
```

## 3D visual stage

### Purpose
The **Visual stage** (`src/components/VisualStagePanel.tsx`, `src/3d/SearchStage.js`, `src/3d/traceData.js`, `src/3d/stageController.js`, `src/3d/searchStage.css`) renders the sorted array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` as proportional procedural Three.js bars with 0-based index labels below, values above, and a floating target label so learners can connect array values and indices spatially.

### Answer-leak prevention
The 3D/2D stage is purely presentational and receives only `{ runState, solutionRevealed }` from `src/App.tsx`:
- Before `solutionRevealed === true` (during `"idle"` or `"in_progress"`), `stageController.js` forces `showPointers: false`, `low: null`, `mid: null`, `high: null`, `discardedIndices: []`, and `foundIndex: null`.
- Hover tooltips only ever display `"index i, value v"`.
- The guided step replay (`LOW`, `MID`, `HIGH` pointers, discarded half dimming/sinking, and found glow/ring at index 5) unlocks **only** when the backend ends the run via `solution_revealed` or `correct_summary`.

### Fallback & performance
- **Lazy loading**: `Three.js` and `SearchStage.js` are dynamically imported via `IntersectionObserver` only when the Visual Stage enters the viewport.
- **2D fallback**: If WebGL2 is unavailable, `webglcontextlost` fires, the dynamic import fails, or the user selects **Reduce 3D / Show 2D**, the component renders a pure DOM/CSS 2D bar-and-pointer replay with identical controls.
- **Frame & GPU hygiene**: Device pixel ratio is capped at `2` (`1` on software renderers), rendering pauses automatically on `visibilitychange` and off-screen scroll, `prefers-reduced-motion` disables idle drift/auto-play and snaps steps immediately, and `dispose()` frees all geometries, materials, textures, and the WebGL renderer on unmount.

### Manual Verification Checklist
- [ ] **Reduced motion**: Enable `prefers-reduced-motion: reduce` in browser DevTools; verify idle camera drift and auto-play are disabled and step changes snap cleanly.
- [ ] **Keyboard-only navigation**: Tab through **Orbit**, **Reduce 3D / Show 2D**, **Play/Pause**, **Previous step**, **Next step**, **Restart**, and **0.5x / 1x / 2x** speed controls; confirm visible neon-green focus outlines and `aria-live="polite"` step announcements.
- [ ] **Mobile viewport**: Check 375px viewport width; confirm no horizontal overflow, `>= 40px` touch targets, and readable bar labels in both 3D and 2D modes.
- [ ] **Neon green & black theme**: Verify crisp WCAG AA contrast across `#000000` / `#070B07` surfaces, `#39FF14` accents, and `LOW` / `MID` / `HIGH` marker distinction.
- [ ] **Lighthouse performance check**: Verify Three.js stays split into a lazy chunk (`dist/assets/`) that does not block initial FCP/LCP above the fold.
