/* E2E: staff rearrange stored filters in the editor's sidebar, and the canvas
 * previews each change. The matrix in README.md names the step that covers a
 * cell; listing-filters.e2e.js adds filters from scratch.
 *
 *  1. The sidebar shows the stored filters, headed by number and property,
 *     with the allowed values in their order, and the canvas offers them. A
 *     filter's property offers the text search and the indexes with values
 *     that no other filter uses, never a disabled index or a criterion such
 *     as show_inactive.
 *  2. An allowed value moves up or is removed, and the canvas follows; the
 *     first value cannot move further up.
 *  3. A filter moves up, and the canvas shows the filters in the new order;
 *     the first filter cannot move further up.
 *  4. On the canvas, two filters narrow each other: the options of the one
 *     without an allow list follow with their counts, those of the one with
 *     an allow list stay. Reset, offered only with a selection, brings
 *     everything back.
 *  5. A filter changed to another property loses its allow list; changed to
 *     the text search, the canvas searches.
 *  6. A filter is removed, and the canvas drops it.
 *  7. A listing with results per page and no filters pages on the canvas.
 *  8. A card variation shows its images on the canvas, also once narrowed.
 *  9. Saved, the rearranged filters are stored, and nothing the canvas
 *     previewed is.
 *
 * Run through tests/test_e2e.py (`invoke e2e -s listing-filters-editor`).
 */
const { api, BASE, login, remove, run } = require('@blicca/aurora-e2e/smoke-helpers');
const {
  ALL,
  createFolder,
  createPage,
  expectEqual,
  listingBlock,
  optionCounts,
  optionNames,
  pagerText,
  PUBLIC_ITEMS,
  shownTitles,
  until,
} = require('./support');

const VIEWPORT = { viewport: { width: 1400, height: 1000 } };
const FOLDER = 'listingfilters-e2e-editor';
const PAGE = 'page';

async function buildFixture() {
  await createFolder(FOLDER, 'Listing filters editor', PUBLIC_ITEMS);
  await createPage(FOLDER, PAGE, 'Listing filters editor', [
    listingBlock('edit', FOLDER, {
      filters: [
        { field: 'Subject', title: '', allowList: ['red', 'green', 'blue'] },
        { field: 'portal_type', title: '', allowList: [] },
      ],
    }),
    listingBlock('paged', FOLDER, { batchSize: 2 }),
    listingBlock('cards', FOLDER, { variation: 'grid', filters: [{ field: 'Subject', title: '', allowList: [] }] }),
  ]);
}

async function cleanup() {
  await remove(FOLDER);
}

const canvasBlock = (page, id) => page.locator(`[data-slate-editor] [data-block-id="${id}"]`);

/* What the sidebar and the canvas show of the filters. */
async function shown(widget, block) {
  return {
    headings: await widget.locator('.aurora-group-title').allTextContents(),
    allowed: (await widget.locator('.listing-filters-widget-value > span').allTextContents()).map((text) => text.trim()),
    labels: (await block.locator('.listing-filter-title, .listing-filter-label').allTextContents()).map((text) => text.trim()),
    options: await optionNames(block.locator('[data-listing-filter="Subject"] a')),
  };
}

async function openFilters(page, id) {
  const block = canvasBlock(page, id);
  await block.locator('.listing-items').waitFor({ timeout: 15000 });
  await block.locator('.headline').click();
  const sidebar = page.locator('#sidebar');
  const toggle = sidebar.getByRole('button', { name: 'Filters', exact: true });
  await toggle.waitFor();
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  const widget = sidebar.getByRole('group', { name: 'Filter the results by' });
  await widget.getByRole('button', { name: 'Add filter' }).waitFor({ timeout: 15000 });
  return { block, widget };
}

async function rearrange(page) {
  const { block, widget } = await openFilters(page, 'edit');
  const expectShown = (expected, what) => until(() => shown(widget, block), expected, what, 15000);

  await expectShown(
    { headings: ['1. Tag', '2. Type'], allowed: ['red', 'green', 'blue'], labels: ['Tag', 'Type'], options: ['red', 'green', 'blue'] },
    'the sidebar and the canvas show the stored filters',
  );
  const properties = (number) =>
    widget
      .getByRole('combobox', { name: `Filter ${number} property` })
      .locator('option')
      .evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
  expectEqual(
    [await properties(1), await properties(2)],
    [
      ['Creator', 'Subject', 'review_state', 'SearchableText'],
      ['Creator', 'portal_type', 'review_state', 'SearchableText'],
    ],
    'a filter offers the text search and the indexes with values the other filters leave',
  );

  expectEqual(await widget.getByRole('button', { name: 'Move red up' }).isDisabled(), true, 'the first value cannot move up');
  await widget.getByRole('button', { name: 'Move green up' }).click();
  await expectShown(
    { headings: ['1. Tag', '2. Type'], allowed: ['green', 'red', 'blue'], labels: ['Tag', 'Type'], options: ['green', 'red', 'blue'] },
    'a value moved up moves on the canvas',
  );
  await widget.getByRole('button', { name: 'Remove blue' }).click();
  await expectShown(
    { headings: ['1. Tag', '2. Type'], allowed: ['green', 'red'], labels: ['Tag', 'Type'], options: ['green', 'red'] },
    'a removed value leaves the canvas',
  );

  expectEqual(await widget.getByRole('button', { name: 'Move filter 1 up' }).isDisabled(), true, 'the first filter cannot move up');
  await widget.getByRole('button', { name: 'Move filter 2 up' }).click();
  await expectShown(
    { headings: ['1. Type', '2. Tag'], allowed: ['green', 'red'], labels: ['Type', 'Tag'], options: ['green', 'red'] },
    'a filter moved up moves on the canvas',
  );

  await previewTwoFilters(page, block);

  await widget.getByRole('combobox', { name: 'Filter 2 property' }).selectOption('SearchableText');
  await expectShown(
    { headings: ['1. Type', '2. Text search'], allowed: [], labels: ['Type', 'Search'], options: [] },
    'a filter changed to the text search drops its allowed values',
  );
  const search = block.locator('.listing-filters-search input[type=search]');
  await search.fill('needle');
  await search.press('Enter');
  await until(() => shownTitles(block), ['Gamma'], 'the canvas searches with the new filter');
  await block.locator('.listing-filters-reset').click();
  await until(() => shownTitles(block), ALL, 'reset brings the results back');

  await widget.getByRole('button', { name: 'Remove filter 1' }).click();
  await expectShown(
    { headings: ['1. Text search'], allowed: [], labels: ['Search'], options: [] },
    'a removed filter leaves the canvas',
  );
}

async function previewTwoFilters(page, block) {
  const option = (field, value) => block.locator(`[data-listing-filter="${field}"] a[data-listing-value="${value}"]`);
  const options = (field) => optionNames(block.locator(`[data-listing-filter="${field}"] a`));
  const counts = (field) => optionCounts(block.locator(`[data-listing-filter="${field}"] a`));
  const editing = page.url();
  expectEqual(await block.locator('.listing-filters-reset').count(), 0, 'reset is offered only with a selection');

  await option('Subject', 'green').click();
  await until(() => shownTitles(block), ['Epsilon', 'Gamma'], 'an option narrows the canvas');
  await until(() => counts('portal_type'), { 'News Item': '1', Page: '1' }, "the other filter's options follow with their counts");
  await option('portal_type', 'News Item').click();
  await until(() => shownTitles(block), ['Gamma'], 'a second filter narrows further');
  await until(() => counts('Subject'), { green: null, red: null }, "the allow-listed filter keeps its values, without counts");
  await block.locator('.listing-filters-reset').click();
  await until(() => shownTitles(block), ALL, 'reset brings all results back');
  await until(() => block.locator('.listing-filters-reset').count(), 0, 'and reset is gone');
  expectEqual(page.url(), editing, 'narrowing the canvas stays in the editor');
}

async function pagedWithoutFilters(page) {
  const { block } = await openFilters(page, 'paged');
  await until(() => shownTitles(block), ['Alpha', 'Beta'], 'results per page alone pages the canvas');
  expectEqual(await pagerText(block), 'Page 1 of 3', 'the canvas shows the pager');
  await block.locator('.listing-pager a[rel=next]').click();
  await until(() => shownTitles(block), ['Delta', 'Epsilon'], 'the canvas pager turns the page');
  await block.locator('.listing-pager a[rel=prev]').click();
  await until(() => shownTitles(block), ['Alpha', 'Beta'], 'and back');
}

async function cardsOnCanvas(page) {
  const block = canvasBlock(page, 'cards');
  await block.locator('.listing-items').waitFor({ timeout: 15000 });
  const images = () =>
    block.locator('.listing-items article').evaluateAll((articles) =>
      articles.filter((article) => article.querySelector('img')).map((article) => article.querySelector(':is(h2, h3, h4)').textContent.trim()),
    );
  await until(images, ['Gamma'], 'a card variation shows its image on the canvas');
  await block.locator('[data-listing-filter="Subject"] a[data-listing-value="green"]').click();
  await until(() => shownTitles(block), ['Epsilon', 'Gamma'], 'the cards narrow on the canvas');
  await until(images, ['Gamma'], 'and keep their image');
}

async function save(page) {
  await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'PATCH' && response.ok(), { timeout: 15000 }),
    page.click('.aurora-save'),
  ]);
  const saved = (await api('GET', `/${FOLDER}/${PAGE}`)).body;
  const stored = Object.fromEntries(
    saved.blocks.main.value.filter((node) => node['@type'] === 'listing').map((node) => [node.id, node]),
  );
  expectEqual(
    stored.edit.filters.map(({ field, allowList }) => ({ field, allowList })),
    [{ field: 'SearchableText', allowList: [] }],
    'the rearranged filters are stored',
  );
  expectEqual(
    [stored.edit.filtersPreview, stored.paged.filtersPreview, stored.paged.filters, stored.cards.filtersPreview],
    [undefined, undefined, undefined, undefined],
    'nothing the canvas previewed is stored',
  );
}

run(
  'listing-filters-editor',
  async (page) => {
    await buildFixture();
    await login(page);
    await page.goto(`${BASE}/${FOLDER}/${PAGE}/@@aurora-edit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-slate-editor]', { timeout: 90000 });
    await rearrange(page);
    await pagedWithoutFilters(page);
    await cardsOnCanvas(page);
    await save(page);
  },
  { cleanup, context: VIEWPORT },
);
