/* E2E: on a German page the filters speak German, in the editor's sidebar and
 * to a visitor. The matrix in README.md names the step that covers a cell.
 *
 *  1. The sidebar's Filters fieldset, results per page with its hint, each
 *     filter's heading, fields and actions, the allowed values with theirs,
 *     the notes of a filter with and without allowed values, and Add filter
 *     are German.
 *  2. A visitor reads the filters' group, the default search label and its
 *     button, the pager and its pages, and reset in German. A counted
 *     option keeps its size and its label stays clear of the count.
 *
 * The site allows German while the script runs, and serves a page in its
 * own language.
 *
 * Run through tests/test_e2e.py (`invoke e2e -s listing-filters-german`).
 */
const { api, BASE, login, newContext, remove, run } = require('@blicca/aurora-e2e/smoke-helpers');
const { createFolder, createPage, expectEqual, injectReady, listingBlock, pagerText, PUBLIC_ITEMS, swapOrLoad, until } = require('./support');

const VIEWPORT = { viewport: { width: 1400, height: 1000 }, locale: 'de-DE' };
const FOLDER = 'listingfilters-e2e-german';
const PAGE = 'seite';
// Restored as they were found.
const RECORDS = ['plone.available_languages', 'plone.use_content_negotiation', 'plone.use_request_negotiation'];

let found;

async function speakGerman() {
  found = {};
  for (const record of RECORDS) found[record] = (await api('GET', `/@registry/${record}`)).body;
  await api('PATCH', '/@registry', {
    'plone.available_languages': [...new Set([...found['plone.available_languages'], 'de'])],
    'plone.use_content_negotiation': true,
    'plone.use_request_negotiation': true,
  });
}

async function buildFixture() {
  await speakGerman();
  await createFolder(FOLDER, 'Auflistungsfilter', PUBLIC_ITEMS);
  await createPage(
    FOLDER,
    PAGE,
    'Auflistungsfilter',
    [
      listingBlock('gefiltert', FOLDER, {
        filters: [
          { field: 'SearchableText', title: '', allowList: [] },
          { field: 'Subject', title: 'Farbe', allowList: ['red', 'green'] },
          { field: 'portal_type', title: '', allowList: [] },
        ],
        batchSize: 2,
      }),
    ],
    { language: 'de' },
  );
}

async function cleanup() {
  await remove(FOLDER);
  if (found) await api('PATCH', '/@registry', found);
}

async function sidebar(page) {
  await login(page);
  await page.goto(`${BASE}/${FOLDER}/${PAGE}/@@aurora-edit`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-slate-editor]', { timeout: 90000 });
  const block = page.locator('[data-slate-editor] [data-block-id="gefiltert"]');
  await block.locator('.listing-items').waitFor({ timeout: 15000 });
  await block.locator('.headline').click();
  const side = page.locator('#sidebar');
  const toggle = side.getByRole('button', { name: 'Filter', exact: true });
  await toggle.waitFor({ timeout: 15000 });
  const batchSize = side.getByRole('textbox', { name: 'Ergebnisse pro Seite' });
  expectEqual(await batchSize.isVisible(), true, 'results per page is German');
  expectEqual(
    await side.getByText('Filter und Suche erfassen alle Seiten.', { exact: false }).count(),
    1,
    'its hint is German',
  );
  await toggle.click();
  const widget = side.getByRole('group', { name: 'Ergebnisse filtern nach' });
  const add = widget.getByRole('button', { name: 'Filter hinzufügen' });
  await add.waitFor({ timeout: 15000 });
  const named = async (role, names) => {
    const counts = [];
    for (const name of names) counts.push(await widget.getByRole(role, { name, exact: true }).count());
    return counts;
  };
  await until(
    () => widget.locator('.aurora-group-title').allTextContents().then((titles) => titles[0]),
    '1. Textsuche',
    'the text search is headed in German',
    15000,
  );
  expectEqual(
    await named('combobox', ['Eigenschaft von Filter 1', 'Eigenschaft von Filter 2', 'Erlaubten Wert zu Filter 2 hinzufügen']),
    [1, 1, 1],
    "a filter's property and its allowed values are labelled in German",
  );
  expectEqual(await named('textbox', ['Titel von Filter 1']), [1], "a filter's title is labelled in German");
  expectEqual(
    await named('button', ['Filter 2 nach oben verschieben', 'Filter 2 nach unten verschieben', 'Filter 2 entfernen']),
    [1, 1, 1],
    "a filter's actions are German",
  );
  expectEqual(
    await named('button', ['red nach oben verschieben', 'green nach unten verschieben', 'red entfernen']),
    [1, 1, 1],
    "an allowed value's actions are German",
  );
  expectEqual(
    [
      await widget.getByText('Erlaubte Werte', { exact: true }).count() > 0,
      await widget.getByText('Ist keiner gewählt, werden alle Werte angeboten', { exact: false }).count() > 0,
      await widget.getByText('Jeder erlaubte Wert wird angeboten, auch wenn er nichts findet.', { exact: true }).count() > 0,
      await widget.getByText('Eigenschaft', { exact: true }).count() > 0,
      await widget.getByText('Titel', { exact: true }).count() > 0,
    ],
    [true, true, true, true, true],
    "the filters' labels and the notes with and without allowed values are German",
  );
}

async function visitor(page) {
  await page.goto(`${BASE}/${FOLDER}/${PAGE}`, { waitUntil: 'load' });
  await injectReady(page);
  const listing = page.locator('.listing', { has: page.locator('.listing-filters') });
  expectEqual(await listing.locator('.listing-filters').getAttribute('aria-label'), 'Ergebnisse filtern', 'the filters group is German');
  expectEqual(
    [
      (await listing.locator('.listing-filter-label').textContent()).trim(),
      (await listing.locator('.listing-filters-search button').textContent()).trim(),
    ],
    ['Suchen', 'Suchen'],
    'the search and its button are German',
  );
  expectEqual(await listing.locator('.listing-pager').getAttribute('aria-label'), 'Ergebnisseiten', 'the pages are German');
  expectEqual(
    [await pagerText(listing), (await listing.locator('.listing-pager a[rel=next]').textContent()).trim()],
    ['Seite 1 von 3', 'Weiter'],
    'the pager is German',
  );
  await swapOrLoad(page, listing, () => listing.locator('.listing-pager a[rel=next]').click());
  expectEqual(
    [await pagerText(listing), (await listing.locator('.listing-pager a[rel=prev]').textContent()).trim()],
    ['Seite 2 von 3', 'Zurück'],
    'the swapped pager is German too',
  );
  const type = listing.locator('[data-listing-filter="portal_type"] a[data-listing-value="News Item"]');
  const size = () => type.evaluate((link) => [link.offsetWidth, link.offsetHeight]);
  const unselected = await size();
  await swapOrLoad(page, listing, () => type.click());
  expectEqual(await size(), unselected, 'selecting a counted option does not resize it');
  const spaced = await type.evaluate((link) => {
    const label = document.createRange();
    label.selectNodeContents(link.firstChild);
    const count = link.querySelector('.listing-filter-count').getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return label.getClientRects().length === 1 && count.left - label.getBoundingClientRect().right >= 0.5 * rem - 0.5;
  });
  expectEqual(spaced, true, 'the selected label stays on one line with half a rem before the count');
  expectEqual((await listing.locator('.listing-filters-reset').textContent()).trim(), 'Filter zurücksetzen', 'reset is German');
  const total = listing.locator('.listing-results-count');
  expectEqual((await total.innerText()).trim(), '3 Ergebnisse', 'the filtered total covers both pages in German');
  await swapOrLoad(page, listing, () => listing.locator('[data-listing-value="green"]').click());
  expectEqual((await total.innerText()).trim(), '1 Ergebnis', 'one match uses the German singular');
}

run(
  'listing-filters-german',
  async (page, { browser, seen }) => {
    await buildFixture();
    await sidebar(page);
    await visitor(await (await newContext(browser, seen, VIEWPORT)).newPage());
  },
  { cleanup, context: VIEWPORT },
);
