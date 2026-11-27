# agent rules

- A change to a block option, a filter behaviour, a visitor interaction or an editor action updates the coverage matrix in `e2e/README.md` and adds its browser case: e2e coverage stays at 100% (`CODING_STANDARDS.md`, "Every option is covered in a browser").
- Run one script while working on it: `uv run --frozen --extra test invoke e2e -s <script name without .e2e.js>`; the full `invoke e2e` before asking to merge.
