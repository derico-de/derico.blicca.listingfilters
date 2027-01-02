# Changelog


## 1.0.0a11 (unreleased)


- Nothing changed yet.


## 1.0.0a10 (2027-01-02)


- Repair `locales/update.py`. It runs from any directory, picks up new texts on
  the first run, and keeps the translations when i18ndude cannot read a file.


## 1.0.0a9 (2026-12-29)


- Show screenshots in the README.


## 1.0.0a8 (2026-12-29)


- Filtered and paged listings no longer use ZCatalog internals, so they also
  work with `plone.pgcatalog`.
- Show the total number of matching results across pages beside Reset filters
  and move the row closer to the filters.
- Selected, hovered and keyboard-focused filter tags now use the same text
  color as the search button.


## 1.0.0a7 (2026-12-25)

- Filter tags use Plone's keyword button styles and stay as tall as the
  search controls.
- Filter tags now have more space between them and between each label and
  its result count.
- Selecting a tag in Firefox no longer wraps a label that fits on one line
  or shifts neighboring tags.


## 1.0.0a6 (2026-12-24)


- Filter tags now highlight the whole button on hover instead of underlining
  the text. Tags line up with the search controls and keep their width when
  selected. Keyboard focus stays visible on selected tags.


## 1.0.0a5 (2026-12-03)


- A filter with an allow list offers every allowed value, in its order,
  also one that finds nothing, and no longer scans the results for its
  options. A filter without one shows each option's number of results
  beside it, in `<span class="listing-filter-count">`.


## 1.0.0a4 (2026-12-03)


- Tests and e2e fixtures store the page body the way the editor now does:
  in the `main` region with `"@type": "plate"`, not in `__somersault__`,
  and keep the region out of `blocks_layout`. Requires
  `plone.blicca.auroraeditor>=2.0.0a1`, whose upgrade step 1011 moves
  stored pages, and plone.restapi 10.3.0.


## 1.0.0a3 (2026-11-30)

- **Results per page** works on a listing without filters: it pages the
  results with the same pager, which swaps only the results in place.
- Develop and test against the `@plone/*` packages the editor ships
  (`@plone/cmsui` 1.0.0-alpha.19).
- A test fails when a component uses an editor utility class that is in none
  of those packages, since the editor's sheet then lacks it.
- The browser test starts its own Plone through a plone.app.testing layer and
  runs with `invoke e2e`. It no longer needs a running site.
- The editor half is linted: `pnpm lint` fails on literal JSX text and on a
  literal `aria-label`, `alt`, `placeholder` or `title`. A test fails when a
  sidebar word does not come from the catalog or lacks its German entry.
  Pre-commit and CI run lint, typecheck and the tests.
- Head each filter in the sidebar's **Filters** setting with its number and
  property, such as "1. Tag" and "2. Text search", instead of "Filter 1".
- The browser tests cover every option: each block configuration under each
  visitor interaction, with the page script and without JavaScript, the
  rearranging of filters in the sidebar, and the German sidebar and page.
  `e2e/README.md` maps each option to the step that covers it.


## 1.0.0a2 (2026-11-13)

- Frame each filter in the sidebar's **Filters** setting as a group of its
  own, headed by its number and its move and remove buttons, so a filter
  shows where it starts and ends. Its property gets a label, and the allowed
  values line up with the fields.
- Take the filters' frames, actions and **Add filter** slot from
  plone.blicca.auroraeditor's `aurora-group` classes, so the filters look
  like the listing block's criteria and follow their changes.
- Translate the sidebar's **Filters** and **Results per page** settings: their
  titles and hints, each filter's heading, field labels, notes and the names
  of its move, remove and add buttons follow the editor's language, with
  German shipped. The strings live in `bundle-src/locales/` and reach the
  editor as the bundle's `locales` export.


## 1.0.0a1 (2026-11-09)

- Image results link to `/view` instead of the raw image in filtered and
  unfiltered listings, through the shared Aurora listing-item renderer.

- Initial release: filters on the Listing block. Visitors narrow a listing by
  tags, other properties or a text search, with options from that listing's
  own results.
- Put the filters side by side where the listing has room for them: the
  search is 30ch wide and the other filters share the rest. Themes can set
  the search width with `--listing-filters-search-width`.
- Space the filters 1.5rem apart and keep the filters and pager 1.5rem from
  the results.
- Leave a listing without an edit component on its view instead of wrapping
  a missing component, so installing the npm package in Aurora does not
  break the editor.
- Keep compiled CSS and JavaScript out of Git diffs; the generated files
  remain tracked and ship with the package.
- Label the title field of a filter, whose placeholder read as a set value.
- Narrow without loading the page: options, the pager and reset swap the
  results with `pat-inject`, and the search does so as you type, from the third
  letter. The editor's canvas narrows the same way, without storing anything.
- Add a **Results per page** setting, so a listing can show few results at a
  time while its filters and search still cover all of them.
- Move **Results per page** directly above **Maximum results** in the default
  listing settings, outside the collapsed **Filters** section.
