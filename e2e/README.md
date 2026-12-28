# Browser scripts

Each script drives a real browser against a throwaway Plone that the harness
in `tests/test_e2e.py` starts. Run all of them with
`uv run --frozen --extra test invoke e2e`, or one with
`invoke e2e -s <script name without .e2e.js>`. Only one suite runs on a
machine at a time; the task waits for a running one.

| Script | What it covers |
|---|---|
| `listing-filters.e2e.js` | The story: staff add filters in the editor, visitors use them, layout measured in the browser. |
| `listing-filters-matrix.e2e.js` | Every block configuration under every visitor interaction that applies, with the page script and without JavaScript. |
| `listing-filters-editor.e2e.js` | Rearranging stored filters in the sidebar, and the canvas preview of each change. |
| `listing-filters-german.e2e.js` | The sidebar and the public page in German. |
| `support.js` | Shared assertions, fixture builders and the swap-or-load wait. |

## Coverage matrix

Coverage must stay at 100%: every option the add-on offers appears in a row
below with the script and step that exercise it in a browser. A change that
adds an option or an interaction adds its row and its browser case.

"Matrix" is `listing-filters-matrix.e2e.js`, "story" is
`listing-filters.e2e.js`, "editor" is `listing-filters-editor.e2e.js`,
"German" is `listing-filters-german.e2e.js`; the number is the step in the
script's header. JS means with the page script and pat-inject, no-JS means a
context without JavaScript, where every link and search loads the page.

The matrix pairs each configuration with each interaction that applies to
it, rather than taking the full product of all dimensions: an option is
exercised under every interaction that reads it, and an interaction under
every kind of configuration that offers it.

### Block configuration

| Configuration | Listing in the matrix | Covered by |
|---|---|---|
| No filters, no results per page: the core block | `core` | Matrix 1 |
| A filter on a property without a catalog column is ignored | `unusable`, `unusable-paged` | Matrix 1, 3 (JS, no-JS) |
| One option filter, default title from the querystring | `one` | Matrix 1, 3 (JS, no-JS) |
| Several option filters, a title set by staff | `several` | Matrix 1, 3 (JS, no-JS) |
| Text search only, title set by staff | `search` | Matrix 1, 3, 5 |
| Text search with option filters, default search title | `both`, `counted` | Matrix 1, 3, 4, 6 |
| Allow list sets the options and their order: every allowed value, also one without results or a stale one, no counts | `both` | Matrix 1, 3, 4; story 2; editor 1–2, 4 |
| No allow list: options from the results, alphabetical by title, case-insensitive | `one` (`Zinc` last) | Matrix 1 |
| No allow list: each option shows its count of results | `one`, `counted` | Matrix 1, 3; editor 4 |
| A property with a vocabulary shows its titles (`Document` as "Page") | `several` | Matrix 1, 3; editor 4 |
| Results per page set, no filters: the pager | `paged` | Matrix 1, 3; story 9; editor 7 |
| Results per page wins over the query's batch size | `wins` | Matrix 1, 3 |
| Results per page invalid or negative: the default page size | `junk`, `negative` | Matrix 1 |
| A property repeated in the filters is offered once | `twice` | Matrix 1 |
| The query's batch size pages a filtered listing | `both` | Matrix 1, 3 |
| Maximum results caps the whole listing, options included | `capped` | Matrix 1, 3 |
| Results fit one page: no pager | `one`, `search` | Matrix 1, 3 |
| Variation default: links, no images | variations page | Matrix 9 |
| Variation summary and grid: links, images, also after a swap | variations page | Matrix 9; story 8 |
| An image result links to its view | variations page | Matrix 9 |
| Several listings on a page: filtered, filtered + plain, paged without filters | matrix page | Matrix 3, 8; story 7 |
| Private results and their tag values: staff only | `one` | Matrix 1 (visitor), 2 (staff), 4 (crafted) |

### Visitor interactions

| Interaction | JS | no-JS |
|---|---|---|
| Plone keyword styling, height and alignment with search, whole-tag hover without an underline, search button text color on hover and selection, stable width and visible keyboard focus on selection | Story 2–3 | Same stylesheet |
| Selecting a counted option keeps its size and leaves space between the label and count | German 2 | Same stylesheet |
| Pick and unpick an option | Matrix 3 (`one`, `several`, `both`) | Matrix 3 |
| Values of one filter widen, different filters narrow | Matrix 3 (`one`, `several`) | Matrix 3 |
| Other filters' options and counts follow a selection | Matrix 3 (`several`) | Matrix 3 |
| Options and counts without an allow list follow the search | Matrix 3 (`counted`) | Matrix 3 |
| An allow list's options stay whatever narrows the results | Matrix 3 (`both`, the search for `zzzz`); story 4 | Matrix 3 |
| A filter with nothing to offer hides and keeps its region | Matrix 3 (`counted`, the search for `zzzz`) | Matrix 3 |
| Search by Enter, the term echoed in the field, markup in it inert | Matrix 3 (`search`, `both`) | Matrix 3 |
| Search by the button | Matrix 3 (`search`) | Matrix 3 |
| An unparseable term shows no results and no error | Matrix 3 (`search`) | Matrix 3 |
| Search within a selection keeps the selection | Matrix 3 (`both`) | Matrix 3 |
| Live search waits for the third letter, one request per pause | Matrix 5; story 4 | does not apply |
| Live search holds a term while a request is in flight | Matrix 5 | does not apply |
| Live search waits for an IME composition to end | Matrix 5 | does not apply |
| Emptying the live search restores the results | Matrix 5 | does not apply |
| Live search within a selection on a later page keeps the selection, returns to page 1 and sends the state other listings reached since the page loaded | Matrix 5 (`both`) | does not apply |
| Total across pages follows the selection, search and reset, including zero and one result | Matrix 3 (`both`), German 2 | Matrix 3 (`both`) |
| Reset shows only with a selection or a term | Matrix 1, 3 | Matrix 3 |
| Reset empties the search and the listing's parameters | Matrix 3; story 4 | Matrix 3 |
| Pager next and previous, last page without next | Matrix 3 (`paged`, `both`, `wins`, `capped`) | Matrix 3 |
| A selection is kept across pages | Matrix 3 (`both`) | Matrix 3 |
| Changing a filter or the search returns to page 1 | Matrix 3 (`both`, `capped`) | Matrix 3 |
| A start past the end, crafted or negative | Matrix 4 | Matrix 4 (a plain load) |
| A selection outside the allow list or of a private tag is ignored | Matrix 4 | Matrix 4 |
| An allowed value without results can be picked: no results, reset offered | Matrix 4 | Matrix 4 |
| The URL holds the state; a bookmark restores it | Matrix 3, 4; story 6 | Matrix 3, 4 |
| Back returns to the last state | Matrix 3 (`one`); story 6 | Matrix 3 (`one`) |
| Another page's parameter survives every step | Matrix 3 | Matrix 3 |
| Other listings are left alone by a step | Matrix 3 | Matrix 3 |
| No link carries pat-inject's cache buster | Matrix 3 | does not apply |
| A swap does not load the page | Matrix 3; story 3, 9 | does not apply |
| A stale option, pager or reset link loads the page with every listing's state | Matrix 8 | does not apply |
| One listing's search keeps another's selection | Matrix 8 | Matrix 3 (others' params) |
| A modified click opens the selection elsewhere | Matrix 7 | browser default |
| Keyboard stays on an option across its swap | Matrix 6; story 3 | does not apply |
| Keyboard stays on the pager link, falls back to the other one, with and without filters | Matrix 6; story 9 | does not apply |
| Keyboard moves to the filters after reset | Matrix 6 | does not apply |
| Anonymous never sees private results or their tag values | Matrix 1, 4 | the same server render |
| Keyboard on an option that is gone after its swap | cannot happen: a filter keeps offering its own selected values | does not apply |

### Editor canvas (`@@aurora-edit`)

| Behaviour | Covered by |
|---|---|
| Filters fieldset starts collapsed, results per page above maximum results | Story 1 |
| Add a filter, set its property, title and allowed values | Story 1 |
| A filter's property offers the text search and the indexes with values that no other filter uses | Editor 1 |
| Move an allowed value, remove one, the first cannot move up | Editor 2 |
| Move a filter, the first cannot move up | Editor 3 |
| Remove a filter | Editor 6 |
| Changing a filter's property clears its allow list | Editor 5, 9 |
| Filters framed, headed, readable | Story 1 |
| Canvas narrows by one filter, live search, pager, reset | Story 1 |
| Canvas narrows by two filters, options and counts follow, an allow list stays, reset only with a selection | Editor 4 |
| Canvas searches after a filter changed to the text search | Editor 5 |
| Canvas pages a listing with results per page and no filters | Editor 7 |
| Canvas shows a card variation's images, also once narrowed | Editor 8 |
| Nothing the canvas previewed is stored | Story 1; editor 9 |
| The note under the allowed values: with none, options from the results and their counts; with some, every allowed value | German 1 |
| Sidebar in German | German 1 |
| Public page in German: filters, search, pager, reset | German 2 |
