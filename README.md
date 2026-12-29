# derico.blicca.listingfilters

**Listing filters** for the Listing block of the Aurora editor in [Plone](https://plone.org) Blicca.
Blicca is the former Plone Classic UI. Staff add filters to a listing they
already have, and visitors narrow it by tags, other properties or a text
search. The options come from that listing's own results, each with its
number of results, or from an allow list staff choose from every tag on the
site.

Typical uses:

- a news or event listing narrowed by topic;
- a publications page narrowed by type and a text search;
- a tag filter limited to the few topics an editor wants to offer, in their
  chosen order.

The add-on replaces the Listing block's rendering and adds a setting to its
sidebar. Staff keep a single listing block, one query serves the results and
the options, and a listing with no filters renders exactly as it did.

## Screenshots

A listing without filters:

![A grid listing of six degree programmes](https://raw.githubusercontent.com/derico-de/derico.blicca.listingfilters/main/docs/screenshots/listing.png)

The same listing with a text search and a tag filter, narrowed to one tag:

![The listing with a search field and tag buttons with result counts above it, the tag Bachelor selected and three results left](https://raw.githubusercontent.com/derico-de/derico.blicca.listingfilters/main/docs/screenshots/listing-filters.png)

## Features

- **Options from the listing's own results**, each with the number of
  results it finds. A value that finds nothing is not offered, unless it is
  selected, so a visitor can deselect it. Under each filter, the options and
  their counts reflect the other filters' selections, and a filter ignores its
  own, so a visitor can widen the selection again.
- **Properties with values to choose from**, such as the Tag, the type or the
  state, and a **text search**.
- **An allow list per filter.** Staff choose from all the site's values. The
  filter then offers exactly these values in their order, also those that
  find nothing, without counts. The results are not scanned for its options.
- **Narrows without loading the page.** Options, the pager and reset swap the
  results in place with `pat-inject`. The search does the same as you type,
  from the third letter, and keeps its focus.
- **Links underneath.** Every option is a link, the search is a plain form.
  The selection is in the URL, per block, so several listings on one page
  stay independent and a narrowed listing can be bookmarked. Without
  JavaScript the same links load the page.
- **A pager over the narrowed results**, with a results-per-page setting for
  the block. Filters and the search cover every page.
- **Translated** into German, on the page and in the editor's **Filters**
  setting.

## Requirements

- Plone 6.2 or later, Blicca only
- [plone.blicca.auroraeditor](https://github.com/derico-de/plone.blicca.auroraeditor)
  later than 1.0.0a6, for its listing seams

The JavaScript bundle is committed to the package. No Node is needed at
install time.

## Installation

Add the package to your project's dependencies:

```toml
# pyproject.toml
dependencies = [
    "derico.blicca.listingfilters",
]
```

Then install **Derico Blicca Listingfilters** from Plone's Add-ons control
panel, or apply the `derico.blicca.listingfilters:default` profile.

Only one add-on can own the Listing block. This one declares
`overrides: ["listing"]`, so it cannot be combined with another add-on that
does the same.

## Using the filters

Select a Listing block in the editor and open **Filters** in the sidebar.

- **Add filter** adds a filter, a framed group numbered in the order visitors
  see them. Choose its property, and optionally a title in place of the
  property's own.
- **Allowed values** is the allow list. With none chosen, every value found
  in the results is offered, with its number of results. With some chosen,
  each of them is offered, whether it finds anything or not.
- The arrows and the cross in a filter's heading move and remove the filter,
  those beside an allowed value that value.
- **Results per page** sets the pager's page size, for example 6 for a grid of
  3 × 2. Left empty, the listing's own `b_size` applies, otherwise 25. It is
  stored as `batchSize` in the block's data. **Maximum results** still caps the
  whole listing, so a filter or search finds nothing beyond it. A listing with
  no filters gets the pager too, which turns its pages in place.
- The canvas narrows like a public page: options, the search from the third
  letter, the pager and reset all work, and stay in the editor. What you
  narrow it by is not saved.

A property is offered when it has a catalog index configured for
`plone.app.querystring` with values to choose from, or a vocabulary. To be
narrowed by, it also needs a catalog metadata column. Without one the filter
stays hidden from visitors, and `@querystring` doesn't tell the sidebar which
properties have a column, so it still offers them.

## Rendered markup

Filters render above the results, the pager below them:

```html
<div class="listing-filters" id="listing-<block id>" role="group"
     data-listing-block="<block id>">
  <form class="listing-filters-search pat-inject" role="search">
    <fieldset>
      <label>
        <span class="listing-filter-label">Search</span>
        <input type="search" name="<block id>.SearchableText">
      </label>
      <div id="listing-<block id>-state" hidden><!-- the selection --></div>
      <button type="submit">Search</button>
    </fieldset>
  </form>
  <div class="listing-filter" id="listing-<block id>-filter-Subject">
    <p class="listing-filter-title">Topic</p>
    <ul class="listing-filter-options" data-listing-filter="Subject">
      <li><a class="btn btn-sm btn-outline-primary pat-inject" href="…" data-listing-value="News" aria-current="true">News<span class="listing-filter-count">3</span></a></li>
    </ul>
  </div>
  <div id="listing-<block id>-reset" class="listing-filters-reset-region">
    <span class="listing-results-count" role="status">3 results</span>
    <a class="listing-filters-reset pat-inject" href="…">Reset filters</a>
  </div>
</div>
<div class="listing-results" id="listing-<block id>-results"
     data-listing-block="<block id>">
  <!-- the listing's items -->
  <nav class="listing-pager" aria-label="Result pages">
    <a class="pat-inject" rel="prev" href="…" data-listing-start="0">Previous</a>
    <span>Page 2 of 3</span>
    <a class="pat-inject" rel="next" href="…" data-listing-start="4">Next</a>
  </nav>
</div>
```

The total below the filters counts matching results across all pages. The
reset link appears beside it only when a visitor selects an option or enters
a search term. Individual options show counts only without an allow list.
A filter with nothing to offer keeps its region `hidden`. The search field
stays out of every region an injection swaps, so typing carries on while the
results change.

## How it works

The add-on registers its own `aurora-block-listing` view on a browser layer
that extends the core block's. It takes the base results from the core
listing's query, then narrows them in Python over the brains' metadata. That
way a filter narrows even on an index the listing's own query already uses.
The text search goes through the catalog, limited to the base results by UID.

A filter's options ignore its own selection. Results and options are cached
together with
`plone.memoize.ram`, keyed by the context, the block's query and selection,
the user's allowed roles, the language and the catalog's counter, and for at
most five minutes, as effective ranges and relative dates move on without the
catalog changing.

Selections travel as `<block id>.<property>` parameters. Parameters of other
blocks are kept in every link.

On a public page, `pat-inject` from Plone's bundle swaps each region on its
own, and its `history: record` keeps the URL on the current selection and page.
`static/listing-filters-live.js` adds what it has no option for: waiting 300ms
and for the third letter before submitting the search, and keeping the keyboard
on the option or pager link a swap replaced.

On the canvas, the add-on wraps the core block's edit component and passes the
preview state as `filtersPreview` in the block's data. The core block's own
preview request carries it to the server, and it is never stored. There, a
view without a block id reads its selection from this state, never from the
request.

Known limits:

- Each injection renders the whole page on the server and takes the regions
  from it, though the results come from the cache.
- Each searched term is one history entry, and Back reloads the page.
- `pat-inject` reads a link's URL when it is set up. With two filtered listings
  on a page, once one has been narrowed, a link in the other loads the whole
  page, to keep both selections.
- The core block's serializer still resolves its `items` for a filtered
  listing. That is one capped query the view does not use.

Disabling the block override's registry record gives the editor back the core
block, while pages keep rendering this one. Uninstalling leaves `filters` in
stored blocks, which the core block ignores, so reinstalling brings them back.

## Theming

The stylesheet is `@scope`-wrapped to the editor and the public blocks view.
Its rules descend from `.listing-filters`, `.listing-pager` or
`.listing-results`. Options use Plone's keyword button styles, with the
listing's text size and the same minimum height as the search controls.
A theme can override these custom properties on an ancestor:

| Custom property | Default | Sets |
| --- | --- | --- |
| `--listing-filters-gap` | `1.5rem` | the space between filter columns, below the filters and above the pager |
| `--listing-filters-column` | `16rem` | the narrowest a filter gets before it moves to a new row; it grows into the rest |
| `--listing-filters-search-width` | `30ch` | the width of the search |
| `--listing-filters-radius` | `--bs-btn-border-radius` | an option's corners |
| `--listing-filters-accent` | the active button colors for options, `--bs-primary` for search | a selected option and the search button |
| `--listing-filters-accent-contrast` | `#fff` | text on the search button and on selected, hovered or keyboard-focused options |

While a request runs, `.listing-results` is dimmed. On a public page it has the
class `injecting`, on the canvas an ancestor has `aria-busy="true"`.

## Using the block in Aurora

The editor half lives in `bundle-src/` as the npm package
`@derico/aurora-listingfilters-block` (not yet published). In Aurora today it
only adds the **Filters** setting to the Listing block, its labels
translated from the package's `locales/`:

- **Nothing narrows yet.** Aurora renders its own Listing view, which shows no
  filters, and the narrowing lives in this package's Blicca view.
- **The stylesheet does not apply.** It is scoped to the Blicca roots.
- This has been checked against a registry without an `edit` component, not
  inside a running Aurora application.

## Development

```bash
uv run --extra test pytest
```

`bundle-src/` holds the editor half and the public page's script as Vite
library builds. Their output is committed to
`src/derico/blicca/listingfilters/static/`:

```bash
cd bundle-src
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

`e2e/` drives the add-on in a browser with playwright-core: every block
configuration under every visitor interaction, with the page script and
without JavaScript, the sidebar and the canvas preview in the editor, and both
in German. `e2e/README.md` lists the scripts and the coverage matrix, which
names the browser step for each option; coverage stays at 100%. The test
starts its own Plone through a plone.app.testing layer (`E2E_TESTING` in
`testing.py`, on plone.blicca.auroraeditor's browser layer) and builds and
removes its fixture there. It never talks to a running instance.

```bash
uv run --frozen --extra test invoke e2e
uv run --frozen --extra test invoke e2e -s listing-filters-matrix
```

The task installs `e2e/`'s dependencies, writes its output to
`var/test-logs/` and waits for the machine-wide lock when another e2e suite
runs. `AURORA_E2E_CHROMIUM` (a Chromium executable) and `AURORA_E2E_ARTIFACTS`
(a directory for screenshots) are optional; plone.blicca.auroraeditor's
`e2e/README.md` lists the rest.

Every change to a GenericSetup profile XML file needs an upgrade step, even
in an alpha release. Scaffold it with `plonecli add upgrade_step`.

## License

GPL-2.0-or-later

## Author

Maik Derstappen, [derico.de](https://derico.de), <md@derico.de>
