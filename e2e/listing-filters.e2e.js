/* E2E: staff set up filters on a listing, visitors narrow it.
 *
 *  1. In the editor, results per page stays visible above maximum results
 *     with Filters collapsed. Filters adds a Tag filter with an allow list
 *     and a text search. Each is a framed group around its own fields and
 *     actions, headed by its number and property, apart from the next, with
 *     readable values. The canvas narrows like a public page:
 *     options, the live search from the third letter, the pager and reset
 *     all work, stay in the editor, and none of it is stored.
 *  2. Saved, a visitor sees the allow list's options, in its order, without
 *     counts. An allowed tag only found outside the listing's results is
 *     offered too, and stays while the search narrows. Options use Plone's
 *     keyword style, align with search and highlight without an underline.
 *  3. An option narrows the results and the other filters' options, and
 *     shows as selected without changing width or losing keyboard focus.
 *  4. The search narrows from the third letter while the field keeps its
 *     focus, and reset brings all results back.
 *  5. The pager walks the results.
 *  6. The URL holds the selection and the page, and Back returns to the last
 *     one.
 *  7. The listing without filters on the same page is left alone.
 *  8. A result image takes its box before it has loaded, with no background,
 *     and keeps it once loaded, on the page's first load and after a swap.
 *  9. A listing with results per page and no filters gets the pager, which
 *     turns its pages in place and keeps the keyboard on it.
 *
 * Run through tests/test_e2e.py (`invoke e2e`): the harness serves a throwaway
 * Plone with this add-on and sets AURORA_E2E_BASE, AURORA_E2E_USER and
 * AURORA_E2E_PASSWORD. AURORA_E2E_ARTIFACTS names a directory for screenshots.
 */
const { api, BASE, login, newContext, remove, run } = require('@blicca/aurora-e2e/smoke-helpers');
const { expectEqual, IMAGE, listingBlock, shownTitles, until } = require('./support');

const VIEWPORT = { viewport: { width: 1400, height: 1000 } };
const PAGE_TYPE = 'Article';
const SHOTS = process.env.AURORA_E2E_ARTIFACTS;

const FOLDER_ID = 'listingfilters-e2e';
const ELSEWHERE_ID = 'listingfilters-e2e-elsewhere';
const PAGE_ID = 'page';
const BLOCK_ID = 'filtered';
const SECOND_ID = 'second';
const PAGED_ID = 'paged';
const RED = 'e2e-red';
const BLUE = 'e2e-blue';
const GREEN = 'e2e-green';
const ELSEWHERE_TAG = 'e2e-elsewhere';

const ITEMS = [
  { id: 'alpha', title: 'Alpha', subjects: [RED, BLUE], description: 'First' },
  { id: 'beta', title: 'Beta', subjects: [RED], description: 'Second' },
  { id: 'gamma', title: 'Gamma', subjects: [GREEN], description: 'Holds the needle', image: IMAGE },
];

async function cleanup() {
  await remove(`${FOLDER_ID}/${PAGE_ID}`);
  await remove(FOLDER_ID);
  await remove(ELSEWHERE_ID);
}

const NEWS = ['News Item'];

async function buildFixture() {
  await cleanup();
  await api('POST', '/', { '@type': 'Folder', id: FOLDER_ID, title: 'Listing filters e2e' });
  await api('POST', `/${FOLDER_ID}/@workflow/publish`);
  for (const { subjects, ...item } of ITEMS) {
    await api('POST', `/${FOLDER_ID}`, { '@type': 'News Item', ...item, subjects });
    await api('POST', `/${FOLDER_ID}/${item.id}/@workflow/publish`);
  }
  await api('POST', '/', { '@type': 'Folder', id: ELSEWHERE_ID, title: 'Elsewhere', subjects: [ELSEWHERE_TAG] });
  await api('POST', `/${ELSEWHERE_ID}/@workflow/publish`);
  await api('POST', `/${FOLDER_ID}`, {
    '@type': PAGE_TYPE,
    id: PAGE_ID,
    title: 'Listing filters e2e page',
    blocks: {
      main: {
        '@type': 'plate',
        value: [
          { type: 'title', children: [{ text: 'Listing filters e2e page' }] },
          listingBlock(BLOCK_ID, FOLDER_ID, { headline: 'Filtered', types: NEWS }),
          listingBlock('plain', FOLDER_ID, { headline: 'Plain', types: NEWS, querystring: { b_size: 2 } }),
          listingBlock(PAGED_ID, FOLDER_ID, { headline: 'Paged', types: NEWS, batchSize: 2 }),
        ],
      },
    },
    blocks_layout: { items: [] },
  });
  await api('POST', `/${FOLDER_ID}/${PAGE_ID}/@workflow/publish`);
}

async function setUpFiltersInTheEditor(page) {
  await login(page);
  await page.goto(`${BASE}/${FOLDER_ID}/${PAGE_ID}/@@aurora-edit`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-slate-editor]', { timeout: 90000 });
  const block = page.locator(`[data-slate-editor] [data-block-id="${BLOCK_ID}"]`);
  await block.locator('.listing-items').waitFor({ timeout: 15000 });
  await block.click();

  const sidebar = page.locator('#sidebar');
  await sidebar.locator('select[name="sort_on"]').waitFor({ state: 'attached' });
  const filtersToggle = sidebar.getByRole('button', { name: 'Filters', exact: true });
  await filtersToggle.waitFor();
  expectEqual(await filtersToggle.getAttribute('aria-expanded'), 'false', 'Filters starts collapsed');
  const batchSize = sidebar.getByRole('textbox', { name: 'Results per page' });
  expectEqual(await batchSize.isVisible(), true, 'results per page is visible with Filters collapsed');
  const maximum = sidebar.getByRole('textbox', { name: 'Maximum results', exact: true });
  const batchBounds = await batchSize.boundingBox();
  const limitBounds = await maximum.boundingBox();
  expectEqual(
    Boolean(batchBounds && limitBounds && batchBounds.y + batchBounds.height <= limitBounds.y),
    true,
    'results per page is rendered above maximum results',
  );
  expectEqual(
    await batchSize.evaluate((input) => {
      const fields = [...input.closest('form').querySelectorAll('input:not([type=hidden])')];
      return fields[fields.indexOf(input) + 1]?.id;
    }),
    await maximum.getAttribute('id'),
    'maximum results is the very next field after results per page',
  );
  if (SHOTS) {
    await filtersToggle.scrollIntoViewIfNeeded();
    await sidebar.screenshot({ path: `${SHOTS}/sidebar.png` });
  }
  await filtersToggle.click();
  const widget = sidebar.getByRole('group', { name: 'Filter the results by' });
  const add = widget.getByRole('button', { name: 'Add filter' });
  await add.waitFor({ timeout: 15000 });
  await page.waitForFunction(
    () => [...document.querySelectorAll('.listing-filters-widget button')].some((b) => b.textContent === 'Add filter' && !b.disabled),
    null,
    { timeout: 15000 },
  );

  await add.click();
  await widget.getByRole('combobox', { name: 'Filter 1 property' }).selectOption('Subject');
  await widget.getByRole('textbox', { name: 'Filter 1 title' }).fill('Topic');
  const allowed = widget.getByRole('combobox', { name: 'Add an allowed value to filter 1' });
  await allowed.selectOption(GREEN);
  await allowed.selectOption(RED);
  await allowed.selectOption(ELSEWHERE_TAG);
  await add.click();
  await widget.getByRole('combobox', { name: 'Filter 2 property' }).selectOption('SearchableText');
  expectEqual(
    await widget.locator('.aurora-group-title').allTextContents(),
    ['1. Tag', '2. Text search'],
    'each filter is headed by its number and property',
  );

  const glyph = await widget.getByRole('button', { name: `Remove ${RED}` }).evaluate((node) => {
    const style = getComputedStyle(node);
    return style.color !== style.backgroundColor;
  });
  expectEqual(glyph, true, 'the sidebar buttons show their glyphs');
  await expectFramedFilters(widget);

  const options = block.locator('.listing-filter-options a');
  await options.first().waitFor({ timeout: 15000 });
  await page.waitForFunction(
    (id) => document.querySelector(`[data-block-id="${id}"] .listing-filters-search`),
    BLOCK_ID,
    { timeout: 15000 },
  );
  expectEqual(await options.allTextContents(), [GREEN, RED, ELSEWHERE_TAG], 'the canvas previews the filters');
  await until(() => shownTitles(block), ['Alpha', 'Beta', 'Gamma'], 'all results fit the default page');
  expectEqual(await batchSize.getAttribute('inputmode'), 'numeric', 'the batch size takes a number');
  await batchSize.fill('2');
  await maximum.fill('3');
  await until(() => shownTitles(block), ['Alpha', 'Beta'], 'the canvas pages by the batch size');
  const editing = page.url();
  await narrowOnTheCanvas(page, block, options);
  expectEqual(page.url(), editing, 'narrowing the preview stays in the editor');

  await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'PATCH' && response.ok(), { timeout: 15000 }),
    page.click('.aurora-save'),
  ]);
  const saved = (await api('GET', `/${FOLDER_ID}/${PAGE_ID}`)).body;
  const stored = saved.blocks.main.value.find((node) => node.id === BLOCK_ID);
  expectEqual(
    stored.filters,
    [
      { allowList: [GREEN, RED, ELSEWHERE_TAG], field: 'Subject', title: 'Topic' },
      { allowList: [], field: 'SearchableText', title: '' },
    ],
    'the setting is stored',
  );
  expectEqual(Number(stored.batchSize), 2, 'the batch size is stored');
  expectEqual(stored.querystring.limit, 3, 'the separate maximum is stored as a number');
  expectEqual(stored.querystring.query.length, 2, 'setting the maximum preserves the criteria');
  expectEqual(stored.filtersPreview, undefined, 'what narrowed the preview is not stored');
}

function measureFilterFrames(root) {
  const box = (node) => node.getBoundingClientRect();
  const frames = [...root.querySelectorAll('[role=group]')];
  const [first, second] = frames;
  const within = (inner, outer) =>
    inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;
  // Composites the colours on a canvas, which resolves any CSS colour syntax.
  const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const luminance = (...colors) => {
    context.clearRect(0, 0, 1, 1);
    for (const color of colors) {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((channel) => {
      const value = channel / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const color = (node) => getComputedStyle(node).color;
  const background = (node) => getComputedStyle(node).backgroundColor;
  const ground = [background(root.closest('#sidebar')), background(first)];
  const value = first.querySelector('li span');
  const [lighter, darker] = [luminance(...ground, color(value)), luminance(...ground)].sort((a, b) => b - a);
  const firstField = first.querySelector('select');
  const actions = box(first.querySelector('[aria-label="Remove filter 1"]'));
  const add = [...root.querySelectorAll('button')].find((button) => button.textContent === 'Add filter');
  return {
    filters: frames.length,
    gap: Math.round(box(second).top - box(first).bottom),
    framed: frames.every((frame) => {
      const style = getComputedStyle(frame);
      return style.borderTopStyle === 'solid' && parseFloat(style.borderTopWidth) >= 1 && parseFloat(style.paddingLeft) >= 8;
    }),
    contained: frames.every((frame) =>
      [...frame.querySelectorAll('select, input, button, li')].every((control) => within(box(control), box(frame)))),
    actionsHeadTheFilter: actions.bottom <= box(firstField).top && actions.left > box(firstField).left,
    valuesStartAtTheFields: Math.round(box(value).left - box(firstField).left),
    valuesAreReadable: (lighter + 0.05) / (darker + 0.05) >= 4.5,
    actionSize: `${Math.round(actions.width)}x${Math.round(actions.height)}`,
    addIsADashedSlot: getComputedStyle(add).borderTopStyle === 'dashed' && Math.round(box(add).height) === 40,
  };
}

async function expectFramedFilters(widget) {
  const measured = await widget.evaluate(measureFilterFrames);
  expectEqual(measured.filters, 2, 'each filter is a group of its own');
  expectEqual(measured.framed, true, 'a filter has a border and room inside it');
  expectEqual(measured.gap, 16, 'the filters stand 1rem apart');
  expectEqual(measured.contained, true, "a filter's frame holds its fields and actions");
  expectEqual(measured.actionsHeadTheFilter, true, 'a filter is headed by its actions, at the far end');
  expectEqual(measured.valuesStartAtTheFields, 0, 'the allowed values line up with the fields');
  expectEqual(measured.valuesAreReadable, true, 'an allowed value reads on the sidebar');
  expectEqual(measured.actionSize, '28x28', "a filter's actions are the criteria's icon buttons");
  expectEqual(measured.addIsADashedSlot, true, 'Add filter is the dashed slot the next filter goes into');
}

async function narrowOnTheCanvas(page, block, options) {
  const search = block.locator('.listing-filters-search input[type=search]');
  const titles = () => shownTitles(block);
  const hasFocus = () => search.evaluate((field) => document.activeElement === field);
  const selected = block.locator('.listing-filter-options a[aria-current]');

  await options.filter({ hasText: RED }).click();
  await until(() => selected.allTextContents(), [RED], 'a preview option shows as selected');
  await until(titles, ['Alpha', 'Beta'], 'a preview option narrows the results');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/editor.png`, fullPage: true });
  await options.filter({ hasText: RED }).click();
  await until(() => selected.count(), 0, 'a second click deselects it');

  await block.locator('.listing-pager a[rel=next]').click();
  await until(titles, ['Gamma'], 'the preview pager shows the next page');
  await block.locator('.listing-pager a[rel=prev]').click();
  await until(titles, ['Alpha', 'Beta'], 'the preview pager goes back');

  await search.click();
  await search.pressSequentially('ne', { delay: 40 });
  await page.waitForTimeout(600);
  expectEqual(await titles(), ['Alpha', 'Beta'], 'the preview does not search for two letters');
  await search.pressSequentially('edle', { delay: 40 });
  await until(titles, ['Gamma'], 'the preview searches live');
  expectEqual(await search.inputValue(), 'needle', 'the preview keeps what was typed');
  expectEqual(await hasFocus(), true, 'the preview search keeps its focus');

  await search.press('Backspace');
  await page.waitForTimeout(600);
  expectEqual(await search.inputValue(), 'needl', 'Backspace edits the term');
  expectEqual(await block.count(), 1, 'Backspace leaves the block in place');
  expectEqual(await hasFocus(), true, 'the preview search still has its focus');

  await block.locator('.listing-filters-reset').click();
  await until(titles, ['Alpha', 'Beta'], 'preview reset brings the results back');
  expectEqual(await search.inputValue(), '', 'preview reset empties the search');
}

const underline = (link) => link.evaluate((node) => getComputedStyle(node).textDecorationLine);

async function visit(page) {
  const filtered = page.locator('.listing', { has: page.locator('.listing-filters') });
  // The core block's listing: neither filters nor a results per page.
  const plain = page.locator('.listing', { hasNot: page.locator('.listing-filters, .listing-results') });
  const options = filtered.locator('.listing-filter-options a');
  const url = `${BASE}/${FOLDER_ID}/${PAGE_ID}`;
  // pat-inject swaps the results region last.
  const swapped = async (act) => {
    const results = await filtered.locator('.listing-results').elementHandle();
    await act();
    await page.waitForFunction((element) => !element.isConnected, results, { timeout: 8000 });
  };

  await page.goto(url, { waitUntil: 'load' });
  // pat-inject finds its triggers once the bundle has run.
  await page.waitForFunction(() => document.querySelector('a.pat-inject') && window.jQuery?.(document.querySelector('a.pat-inject')).data('pat-inject'));
  await page.evaluate(() => { window.listingFiltersSameDocument = true; });
  expectEqual(await page.locator('.listing-filters').count(), 1, 'only the listing with filters offers them');
  expectEqual(await filtered.locator('.listing-filter-title').allTextContents(), ['Topic'], 'the title staff chose');
  expectEqual(await options.allTextContents(), [GREEN, RED, ELSEWHERE_TAG], 'the allow list sets the options and their order');
  expectEqual(await filtered.locator('.listing-filter-count').count(), 0, 'an allow list shows no counts');
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'the first page of the base results');

  const look = await options.first().evaluate((node) => {
    const list = getComputedStyle(node.closest('ul'));
    return { display: list.display, listStyle: list.listStyleType };
  });
  expectEqual(look, { display: 'flex', listStyle: 'none' }, 'the stylesheet reaches the options');
  const controls = filtered.locator('.listing-filter-options a, input[type=search], button[type=submit]');
  const aligned = await controls.evaluateAll((nodes) => {
    const first = nodes[0].getBoundingClientRect();
    return nodes.every((node) => {
      const box = node.getBoundingClientRect();
      return box.height >= 44 && box.height === first.height && box.top === first.top;
    });
  });
  expectEqual(aligned, true, 'tags and search share a row of at least 44px tall controls');
  const red = options.filter({ hasText: RED });
  const tagStyle = (option) => option.evaluate((node) => {
    const { color, backgroundColor, border, borderRadius } = getComputedStyle(node);
    return { color, backgroundColor, border, borderRadius };
  });
  const keyword = await page.evaluateHandle(() => {
    const link = document.createElement('a');
    link.className = 'btn btn-sm btn-outline-primary';
    return document.body.appendChild(link);
  });
  expectEqual(await tagStyle(red), await tagStyle(keyword), 'the tag matches a Plone keyword button');
  await keyword.evaluate((link) => {
    link.style.transition = 'none';
    link.classList.add('active');
  });
  const highlighted = await tagStyle(keyword);
  highlighted.color = await filtered.locator('.listing-filters-search button').evaluate((node) => getComputedStyle(node).color);
  await keyword.evaluate((link) => link.remove());
  await red.hover();
  expectEqual(await underline(red), 'none', 'hovering a tag does not underline its text');
  await until(() => tagStyle(red), highlighted, 'the whole tag highlights with contrasting text on hover');
  const tops = () =>
    Promise.all(
      ['.listing-filter:not([hidden])', '.listing-filters-search'].map((selector) =>
        filtered.locator(selector).evaluate((node) => Math.round(node.getBoundingClientRect().top)),
      ),
    );
  const [topicTop, searchTop] = await tops();
  expectEqual(topicTop, searchTop, 'two filters share a row where there is room');
  const widths = await filtered.locator('.listing-filters').evaluate((row) => {
    const search = row.querySelector('.listing-filters-search');
    const probe = document.createElement('div');
    probe.style.width = '30ch';
    search.append(probe);
    const ch30 = probe.offsetWidth;
    probe.remove();
    const gap = parseFloat(getComputedStyle(row).columnGap);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const facet = row.querySelector('.listing-filter:not([hidden])');
    return {
      gap: Math.abs(gap - 1.5 * rem) <= 0.5,
      search: Math.abs(search.offsetWidth - ch30) <= 1,
      facet: Math.abs(facet.offsetWidth + gap + search.offsetWidth - row.clientWidth) <= 1,
    };
  });
  expectEqual(
    widths,
    { gap: true, search: true, facet: true },
    'the filters are 1.5rem apart, the search is 30ch wide and the other filter takes the rest',
  );
  const margins = await filtered.evaluate((block) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const margin = (selector, side) => parseFloat(getComputedStyle(block.querySelector(selector))[side]) / rem;
    return [margin('.listing-filters', 'marginBottom'), margin('.listing-pager', 'marginTop')];
  });
  expectEqual(margins, [1.5, 1.5], 'the filters and the pager keep 1.5rem from the results');
  const wide = page.viewportSize();
  await page.setViewportSize({ width: 400, height: wide.height });
  const [narrowTopic, narrowSearch] = await tops();
  expectEqual(narrowTopic < narrowSearch, true, 'the filters stack on a narrow screen');
  const searchRow = await filtered.locator('.listing-filters-search fieldset').evaluate((fieldset) => {
    const top = (selector) => Math.round(fieldset.querySelector(selector).getBoundingClientRect().top);
    return top('input[type=search]') === top('button');
  });
  expectEqual(searchRow, true, 'the search button stays beside its box on a narrow screen');
  await page.setViewportSize(wide);
  expectEqual(await underline(filtered.locator('.listing-pager a[rel=next]')), 'underline', 'the pager reads as a link');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/public.png`, fullPage: true });

  await swapped(() => filtered.locator('.listing-pager a[rel=next]').click());
  expectEqual(await shownTitles(filtered), ['Gamma'], 'the pager shows the next page');
  expectEqual(new URL(page.url()).searchParams.get(`${BLOCK_ID}.b_start`), '2', 'the page is in the URL');
  expectEqual(await shownTitles(plain), ['Alpha', 'Beta'], 'the pager leaves the listing without filters alone');
  await swapped(() => filtered.locator('.listing-pager a[rel=prev]').click());
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'the pager goes back');

  const tagWidth = (option) => option.evaluate((node) => node.offsetWidth);
  const unselectedWidth = await tagWidth(red);
  await red.focus();
  await swapped(() => page.keyboard.press('Enter'));
  expectEqual(new URL(page.url()).searchParams.getAll(`${BLOCK_ID}.Subject`), [RED], 'the option is in the URL');
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'an option narrows the results');
  expectEqual(
    await page.evaluate(() => document.activeElement?.textContent),
    RED,
    'the keyboard stays on the option it chose',
  );
  expectEqual(await options.allTextContents(), [GREEN, RED, ELSEWHERE_TAG], 'a filter keeps its other options');
  const selected = filtered.locator('.listing-filter-options a[aria-current]');
  expectEqual(await selected.allTextContents(), [RED], 'the option shows as selected');
  expectEqual(await tagWidth(selected), unselectedWidth, 'the checkmark does not shift adjacent options');
  await until(() => tagStyle(selected), highlighted, 'the selected tag keeps its contrasting text on focus');
  expectEqual(await selected.evaluate((node) => getComputedStyle(node).outlineStyle !== 'none'), true, 'keyboard focus is visible on the selection');
  await selected.blur();
  await until(() => tagStyle(selected), highlighted, 'a selected tag uses the search button text color without focus');
  await selected.hover();
  expectEqual(await underline(selected), 'none', 'a selected tag stays button-like on hover');
  expectEqual(await underline(filtered.locator('.listing-filters-reset')), 'underline', 'reset reads as a link');
  const compact = await filtered.locator('.listing-filters-reset-region').evaluate((row) => {
    const bottom = row.parentElement.querySelector('.listing-filter-options').getBoundingClientRect().bottom;
    const total = row.querySelector('.listing-results-count').getBoundingClientRect();
    const reset = row.querySelector('.listing-filters-reset').getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Math.abs(reset.top - bottom - 0.5 * rem) < 1 && total.right < reset.left && total.top < reset.bottom;
  });
  expectEqual(compact, true, 'the total sits beside reset half a rem below the filters');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/selected.png`, fullPage: true });

  const search = filtered.locator('.listing-filters-search input[type=search]');
  const offset = await filtered.locator('.listing-filters-search fieldset').evaluate((fieldset) => {
    const bottom = (selector) => fieldset.querySelector(selector).getBoundingClientRect().bottom;
    return Math.round(bottom('input[type=search]') - bottom('button'));
  });
  expectEqual(offset, 0, 'the search box and its button line up');
  await search.fill('needle');
  await swapped(() => search.press('Enter'));
  expectEqual(await filtered.locator('.listing-empty').count(), 1, 'the search narrows within the selection');
  expectEqual(await search.inputValue(), 'needle', 'Enter keeps the term in the field');

  await swapped(() => filtered.locator('.listing-filters-reset').click());
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'reset brings the results back');
  expectEqual(await filtered.locator('.listing-filters-reset').isVisible(), false, 'with nothing chosen there is no reset');
  expectEqual(await search.inputValue(), '', 'reset empties the search');
  expectEqual(new URL(page.url()).search, '', 'reset empties the URL');

  await search.click();
  await search.pressSequentially('ne', { delay: 40 });
  await page.waitForTimeout(600);
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'two letters do not search yet');
  expectEqual(new URL(page.url()).search, '', 'two letters stay out of the URL');
  await swapped(() => search.pressSequentially('edle', { delay: 40 }));
  await until(() => shownTitles(filtered), ['Gamma'], 'the search narrows live');
  expectEqual(await search.inputValue(), 'needle', 'the field keeps what was typed');
  expectEqual(await search.evaluate((field) => document.activeElement === field), true, 'the field keeps its focus');
  await until(() => new URL(page.url()).searchParams.get(`${BLOCK_ID}.SearchableText`), 'needle', 'the term is in the URL');
  expectEqual(await options.allTextContents(), [GREEN, RED, ELSEWHERE_TAG], 'the allow list stays while the search narrows');
  expectEqual(await shownTitles(plain), ['Alpha', 'Beta'], 'the search leaves the listing without filters alone');
  expectEqual(await page.evaluate(() => window.listingFiltersSameDocument), true, 'nothing so far loaded the page');

  const bookmark = page.url();
  // pat-inject reloads on Back.
  await page.goBack();
  await page.waitForFunction(() => !window.listingFiltersSameDocument);
  await page.waitForLoadState('load');
  expectEqual(await shownTitles(filtered), ['Alpha', 'Beta'], 'Back returns to the last selection');
  await page.goto(bookmark, { waitUntil: 'load' });
  expectEqual(await shownTitles(filtered), ['Gamma'], 'the URL holds the search');
  expectEqual(await search.inputValue(), 'needle', 'the URL fills the field');
}

const boxOf = (image) =>
  image.evaluate((node) => ({
    background: getComputedStyle(node).backgroundColor,
    width: node.offsetWidth,
    height: node.offsetHeight,
  }));

/* Holds the images back, as a slow connection would, until `release`. */
async function holdImages(page) {
  let release;
  const released = new Promise((resolve) => { release = resolve; });
  await page.route(/@@images/, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

async function boxKeptUntilLoaded(page, image, when) {
  const release = await holdImages(page);
  await when();
  await image.waitFor();
  const pending = await boxOf(image);
  expectEqual(
    { background: pending.background, sized: pending.width > 0 && Math.abs(pending.height - (pending.width * 9) / 16) <= 1 },
    { background: 'rgba(0, 0, 0, 0)', sized: true },
    'a pending image takes its 16:9 box, with no background',
  );
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pending-image.png`, fullPage: true });
  release();
  // Responsive sizing can round the decoded one-pixel fixture's naturalWidth to zero.
  await image.evaluate((node) => node.decode());
  expectEqual(await boxOf(image), pending, 'a loaded image keeps its box');
  await page.unroute(/@@images/);
}

async function visitWithSlowImages(page) {
  const filtered = page.locator('.listing', { has: page.locator('.listing-filters') });
  const image = filtered.locator('.listing-results .item img');
  const url = `${BASE}/${FOLDER_ID}/${PAGE_ID}`;
  await boxKeptUntilLoaded(page, image, () => page.goto(`${url}?${BLOCK_ID}.Subject=${GREEN}`, { waitUntil: 'domcontentloaded' }));

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.jQuery?.(document.querySelector('a.pat-inject')).data('pat-inject'));
  await boxKeptUntilLoaded(page, image, () => filtered.locator('.listing-filter-options a').filter({ hasText: GREEN }).click());
}

/* A second listing with filters: narrowing one keeps the other's selection,
 * though pat-inject read that listing's URLs when the page loaded. */
async function visitTwoListings(page) {
  const first = page.locator(`.listing:has(#listing-${BLOCK_ID})`);
  const second = page.locator(`.listing:has(#listing-${SECOND_ID})`);
  await page.goto(`${BASE}/${FOLDER_ID}/${PAGE_ID}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.jQuery?.(document.querySelector('a.pat-inject')).data('pat-inject'));
  const firstResults = await first.locator('.listing-results').elementHandle();
  await first.locator('.listing-filter-options a').filter({ hasText: GREEN }).click();
  await page.waitForFunction((element) => !element.isConnected, firstResults, { timeout: 8000 });
  expectEqual(await shownTitles(second), ['Alpha', 'Beta'], 'one listing leaves the other alone');

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load' }),
    second.locator('.listing-filter-options a').filter({ hasText: BLUE }).click(),
  ]);
  const params = new URL(page.url()).searchParams;
  expectEqual(
    [params.get(`${BLOCK_ID}.Subject`), params.get(`${SECOND_ID}.Subject`)],
    [GREEN, BLUE],
    'the other listing keeps its selection',
  );
  expectEqual(await shownTitles(first), ['Gamma'], 'the first listing is still narrowed');
  expectEqual(await shownTitles(second), ['Alpha'], 'the second listing is narrowed too');
}

/* Results per page alone: the pager, and no filters. */
async function visitPagedWithoutFilters(page) {
  const paged = page.locator(`.listing:has(#listing-${PAGED_ID}-results)`);
  await page.goto(`${BASE}/${FOLDER_ID}/${PAGE_ID}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.jQuery?.(document.querySelector('a.pat-inject')).data('pat-inject'));
  await page.evaluate(() => { window.listingFiltersSameDocument = true; });
  expectEqual(await paged.locator('.listing-filters').count(), 0, 'results per page alone brings no filters');
  expectEqual(await shownTitles(paged), ['Alpha', 'Beta'], 'results per page pages a listing without filters');

  const results = await paged.locator('.listing-results').elementHandle();
  await paged.locator('.listing-pager a[rel=next]').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((element) => !element.isConnected, results, { timeout: 8000 });
  expectEqual(await shownTitles(paged), ['Gamma'], 'its pager shows the next page');
  expectEqual(new URL(page.url()).searchParams.get(`${PAGED_ID}.b_start`), '2', 'its page is in the URL');
  expectEqual(await page.evaluate(() => window.listingFiltersSameDocument), true, 'its pager does not load the page');
  await until(
    () => page.evaluate((id) => Boolean(document.activeElement?.closest(`#listing-${id}-results .listing-pager`)), PAGED_ID),
    true,
    'the keyboard stays on its pager',
  );
}

async function addSecondFilteredListing() {
  const path = `/${FOLDER_ID}/${PAGE_ID}`;
  const { blocks } = (await api('GET', path)).body;
  const filters = [{ field: 'Subject', title: '', allowList: [] }];
  const value = [
    ...blocks.main.value.map(({ items: _derived, ...node }) => node),
    listingBlock(SECOND_ID, FOLDER_ID, { headline: 'Second', types: NEWS, querystring: { b_size: 2 }, filters }),
  ];
  await api('PATCH', path, { blocks: { ...blocks, main: { ...blocks.main, value } } });
}

run(
  'listing-filters',
  async (first, { browser, seen }) => {
    const newPage = async () => (await newContext(browser, seen, VIEWPORT)).newPage();
    await buildFixture();
    await setUpFiltersInTheEditor(first);
    await visit(await newPage());
    await visitWithSlowImages(await newPage());
    await visitPagedWithoutFilters(await newPage());
    await addSecondFilteredListing();
    await visitTwoListings(await newPage());
  },
  { cleanup, context: VIEWPORT },
);
