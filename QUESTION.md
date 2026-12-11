# Questions for lead-brand (D-205)

1. **`leading.chrome.figure` is 1.1, outside README's "chrome at 1.3 to 1.4".** Recommendation (done in this commit): the test leaves `figure` out of the chrome range, with a comment (a metric value is one line in its own box, like `leading.solid`), and the README sentence now says "chrome at 1.3 to 1.4 (a figure 1.1)"; the test pins that 1.1 too. Alternative: leave the README alone and drop figure from the test silently (not chosen).
2. **`radius.tile` (8 px) is not in README section 6.** No prose added without lead-brand. Decide whether "tile 8 px" joins the Radii line; if so the test needs one more capture group.
3. **Sections 2 and 3** (the doll's 16 px minimum, the quarter clear space, the lockup's 12 px at 56 px): `src/brand.ts` has `CLEAR = DOLL_HEIGHT / 4` as a constant, but 12 and 56 are literals in drawing code (comments and `12 * unit`), and the 16 px is the favicon size in `PNGS`. Left out of the test; listed in D-205.
