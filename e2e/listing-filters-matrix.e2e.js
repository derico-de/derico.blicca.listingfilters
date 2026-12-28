/* E2E: every block configuration under every visitor interaction that
 * applies to it. The matrix in README.md names the step that covers a cell.
 *
 *  1. Each configuration renders its first state: the core block without
 *     filters or a usable results per page, the pager by results per page or
 *     the query's batch size, filter titles from staff or the querystring,
 *     options by allow list, every allowed value even when it finds nothing,
 *     or alphabetically with each value's count, vocabulary titles.
 *     A repeated property is offered once. Step 1 shows a visitor no private
 *     result and no private tag.
 *  2. Staff see private results and their tag values.
 *  3. The journeys: each picks, unpicks, widens, narrows, searches by Enter
 *     or by the button, pages, resets and goes Back in a listing, once with
 *     the page script, where pat-inject swaps the listing in place, and once
 *     without JavaScript, where every link and the search load the page.
 *     After every step the listing's results, options, selection, pager and
 *     URL are what the step promises, the other listings are left alone and
 *     a parameter of another page survives.
 *  4. A crafted or out-of-range start, a selection outside the allow list,
 *     an allowed value without results and a selection of a private tag
 *     show a sane page.
 *  5. The live search waits for the third letter, sends one request per
 *     pause, holds a term while the last one is in flight, waits for an IME
 *     composition to end, and restores the results when emptied. Within a
 *     selection on a later page, it keeps the selection and every other
 *     listing's state, and returns to the first page.
 *  6. The keyboard stays on the pager link it chose, falls back to the
 *     remaining pager link on the last page, with and without filters, and
 *     moves to the filters after reset.
 *  7. A modified click opens the selection elsewhere and leaves the page.
 *  8. One listing's search keeps another's selection. An option, pager or
 *     reset link that pat-inject read before another listing moved on loads
 *     the page with every listing's state.
 *  9. Each variation links its results, an image to its view, and shows the
 *     images of a card variation, also after a swap.
 *
 * Run through tests/test_e2e.py (`invoke e2e -s listing-filters-matrix`).
 */
const { BASE, login, newContext, remove, run } = require('@blicca/aurora-e2e/smoke-helpers');
const {
  ALL,
  createFolder,
  createPage,
  expectEqual,
  IMAGE,
  injectReady,
  listingBlock,
  optionCounts,
  optionNames,
  pagerText,
  PUBLIC_ITEMS,
  shownTitles,
  swapOrLoad,
  until,
} = require('./support');

const VIEWPORT = { viewport: { width: 1400, height: 1000 } };
const FOLDER = 'listingfilters-e2e-matrix';
const PAGE = 'page';
const VARIATIONS_PAGE = 'variations';
const FOREIGN = ['keep', '1'];

const ITEMS = [
  ...PUBLIC_ITEMS,
  { id: 'secret', title: 'Secret', type: 'Document', subjects: ['secret'], private: true },
  { id: 'photo', title: 'Photo', type: 'Image', image: IMAGE },
];
const TAGS = ['blue', 'green', 'red', 'Zinc'];
const TYPES = ['Event', 'News Item', 'Page'];

const SUBJECT = { field: 'Subject' };
const UNUSABLE = { field: 'no_such_column' };
const SAME_DOCUMENT = () => window.listingFiltersSameDocument;

/* The configurations: block settings, and what a visitor first sees. */
const LISTINGS = {
  core: { block: { querystring: { b_size: 2 } }, first: { titles: ['Alpha', 'Beta'], kind: 'core' } },
  unusable: {
    block: { filters: [UNUSABLE], querystring: { b_size: 2 } },
    first: { titles: ['Alpha', 'Beta'], kind: 'core' },
  },
  paged: { block: { batchSize: 2 }, first: { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 3', kind: 'paged' } },
  'unusable-paged': {
    block: { filters: [UNUSABLE], batchSize: 2 },
    first: { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 3', kind: 'paged' },
  },
  one: {
    block: { filters: [SUBJECT] },
    first: {
      titles: ALL,
      labels: ['Tag'],
      options: { Subject: TAGS },
      counts: { Subject: { blue: '2', green: '2', red: '2', Zinc: '1' } },
      pager: null,
      reset: false,
      kind: 'filters',
    },
  },
  several: {
    block: { filters: [{ field: 'Subject', title: 'Colour' }, { field: 'portal_type' }] },
    first: { titles: ALL, labels: ['Colour', 'Type'], options: { Subject: TAGS, portal_type: TYPES }, kind: 'filters' },
  },
  search: {
    block: { filters: [{ field: 'SearchableText', title: 'Find' }] },
    first: { titles: ALL, labels: ['Find'], term: '', reset: false, kind: 'filters' },
  },
  counted: {
    block: { filters: [{ field: 'SearchableText' }, SUBJECT] },
    first: { titles: ALL, options: { Subject: TAGS }, hidden: [], kind: 'filters' },
  },
  both: {
    block: {
      filters: [{ field: 'SearchableText' }, { field: 'Subject', title: 'Topic', allowList: ['red', 'green', 'gone'] }],
      querystring: { b_size: 2 },
    },
    first: {
      titles: ['Alpha', 'Beta'],
      labels: ['Search', 'Topic'],
      options: { Subject: ['red', 'green', 'gone'] },
      counts: { Subject: { red: null, green: null, gone: null } },
      pager: 'Page 1 of 3',
      kind: 'filters',
    },
  },
  wins: {
    block: { filters: [SUBJECT], batchSize: 3, querystring: { b_size: 1 } },
    first: { titles: ['Alpha', 'Beta', 'Delta'], pager: 'Page 1 of 2', kind: 'filters' },
  },
  junk: { block: { filters: [SUBJECT], batchSize: 'junk' }, first: { titles: ALL, pager: null, kind: 'filters' } },
  negative: { block: { filters: [SUBJECT], batchSize: -1 }, first: { titles: ALL, pager: null, kind: 'filters' } },
  twice: {
    block: { filters: [SUBJECT, { field: 'Subject', title: 'Again' }] },
    first: { labels: ['Tag'], options: { Subject: TAGS }, kind: 'filters' },
  },
  capped: {
    block: { filters: [SUBJECT], batchSize: 2, querystring: { limit: 3 } },
    first: { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 2', options: { Subject: ['blue', 'red'] }, kind: 'filters' },
  },
};

const pick = (field, value) => ({ act: 'pick', field, value });
const turn = (rel) => ({ act: 'turn', rel });
const search = (term) => ({ act: 'search', term });
const submit = (term) => ({ act: 'submit', term });
const reset = { act: 'reset' };
const back = { act: 'back' };

/* What each step leaves; a key left out is not checked at that step. */
const JOURNEYS = [
  {
    listing: 'one',
    what: 'one filter: pick, widen, unpick, reset, Back',
    steps: [
      [pick('Subject', 'red'), { titles: ['Alpha', 'Beta'], options: { Subject: TAGS }, selected: { Subject: ['red'] }, params: { Subject: ['red'] }, reset: true }],
      [pick('Subject', 'blue'), { titles: ['Alpha', 'Beta', 'Delta'], selected: { Subject: ['blue', 'red'] }, params: { Subject: ['blue', 'red'] } }],
      [pick('Subject', 'red'), { titles: ['Alpha', 'Delta'], selected: { Subject: ['blue'] }, params: { Subject: ['blue'] } }],
      [reset, { titles: ALL, selected: { Subject: [] }, params: {}, reset: false }],
      [back, { titles: ['Alpha', 'Delta'], selected: { Subject: ['blue'] }, params: { Subject: ['blue'] }, reset: true }],
    ],
  },
  {
    listing: 'several',
    what: 'two filters narrow each other and their options follow',
    steps: [
      [
        pick('Subject', 'green'),
        {
          titles: ['Epsilon', 'Gamma'],
          options: { Subject: TAGS, portal_type: ['News Item', 'Page'] },
          counts: { Subject: { blue: '2', green: '2', red: '2', Zinc: '1' }, portal_type: { 'News Item': '1', Page: '1' } },
        },
      ],
      [
        pick('portal_type', 'News Item'),
        {
          titles: ['Gamma'],
          options: { Subject: ['blue', 'green', 'red'], portal_type: ['News Item', 'Page'] },
          counts: { Subject: { blue: '1', green: '1', red: '2' }, portal_type: { 'News Item': '1', Page: '1' } },
          selected: { Subject: ['green'], portal_type: ['News Item'] },
          params: { Subject: ['green'], portal_type: ['News Item'] },
        },
      ],
      [pick('Subject', 'green'), { titles: ['Alpha', 'Beta', 'Gamma'], options: { Subject: ['blue', 'green', 'red'], portal_type: TYPES } }],
      [reset, { titles: ALL, options: { Subject: TAGS, portal_type: TYPES }, params: {} }],
    ],
  },
  {
    listing: 'search',
    what: 'the search alone: find by the button, echo, an unparseable term, reset',
    steps: [
      [submit('needle'), { titles: ['Gamma'], term: 'needle', params: { SearchableText: ['needle'] }, reset: true }],
      [search('"><b>x</b>'), { titles: [], empty: true, term: '"><b>x</b>', markup: 0 }],
      [search('(x'), { empty: true, term: '(x' }],
      [reset, { titles: ALL, term: '', params: {}, reset: false }],
    ],
  },
  {
    listing: 'both',
    what: 'search, an allow list and the pager',
    steps: [
      [turn('next'), { titles: ['Delta', 'Epsilon'], pager: 'Page 2 of 3', params: { b_start: ['2'] } }],
      [pick('Subject', 'red'), { titles: ['Alpha', 'Beta'], pager: null, options: { Subject: ['red', 'green', 'gone'] }, params: { Subject: ['red'] } }],
      [pick('Subject', 'green'), { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 2', params: { Subject: ['green', 'red'] } }],
      [turn('next'), { titles: ['Epsilon', 'Gamma'], total: '4 results', pager: 'Page 2 of 2', params: { Subject: ['green', 'red'], b_start: ['2'] } }],
      [
        search('needle'),
        {
          titles: ['Gamma'],
          total: '1 result',
          pager: null,
          options: { Subject: ['red', 'green', 'gone'] },
          selected: { Subject: ['red', 'green'] },
          params: { Subject: ['green', 'red'], SearchableText: ['needle'] },
        },
      ],
      [reset, { titles: ['Alpha', 'Beta'], total: '5 results', pager: 'Page 1 of 3', term: '', params: {}, reset: false }],
      [search('zzzz'), { empty: true, total: '0 results', hidden: [], options: { Subject: ['red', 'green', 'gone'] }, params: { SearchableText: ['zzzz'] } }],
    ],
  },
  {
    listing: 'counted',
    what: 'options without an allow list follow the search with their counts',
    steps: [
      [search('needle'), { titles: ['Gamma'], options: { Subject: ['green'] }, counts: { Subject: { green: '1' } }, params: { SearchableText: ['needle'] } }],
      [search('zzzz'), { empty: true, hidden: ['Subject'], params: { SearchableText: ['zzzz'] } }],
      [reset, { titles: ALL, hidden: [], options: { Subject: TAGS }, counts: { Subject: { blue: '2', green: '2', red: '2', Zinc: '1' } }, params: {} }],
    ],
  },
  {
    listing: 'paged',
    what: 'results per page without filters: forth and back',
    steps: [
      [turn('next'), { titles: ['Delta', 'Epsilon'], pager: 'Page 2 of 3', params: { b_start: ['2'] } }],
      [turn('next'), { titles: ['Gamma'], pager: 'Page 3 of 3', rels: ['prev'] }],
      [turn('prev'), { titles: ['Delta', 'Epsilon'], rels: ['prev', 'next'] }],
    ],
  },
  {
    listing: 'unusable-paged',
    what: 'an unusable filter with results per page pages like no filter',
    steps: [[turn('next'), { titles: ['Delta', 'Epsilon'], params: { b_start: ['2'] } }]],
  },
  {
    listing: 'wins',
    what: 'results per page wins over the query batch size',
    steps: [[turn('next'), { titles: ['Epsilon', 'Gamma'], pager: 'Page 2 of 2' }]],
  },
  {
    listing: 'capped',
    what: 'the maximum caps the whole listing',
    steps: [
      [turn('next'), { titles: ['Delta'], pager: 'Page 2 of 2', rels: ['prev'] }],
      [pick('Subject', 'red'), { titles: ['Alpha', 'Beta'], pager: null, options: { Subject: ['blue', 'red'] } }],
    ],
  },
];

/* Loading a URL by hand: [listing, own params, what the listing then shows]. */
const CRAFTED = [
  ['both', [['b_start', '99']], { titles: ['Gamma'], pager: 'Page 3 of 3' }, 'a start past the end is the last page'],
  ['both', [['b_start', 'junk']], { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 3' }, 'a crafted start is the first page'],
  ['both', [['b_start', '-3']], { titles: ['Alpha', 'Beta'], pager: 'Page 1 of 3' }, 'a negative start is the first page'],
  ['paged', [['b_start', '99']], { titles: ['Gamma'], pager: 'Page 3 of 3' }, 'a start past the end without filters'],
  ['both', [['Subject', 'blue']], { titles: ['Alpha', 'Beta'], selected: { Subject: [] }, reset: false }, 'a value outside the allow list is ignored'],
  ['both', [['Subject', 'gone']], { titles: [], empty: true, selected: { Subject: ['gone'] }, reset: true }, 'an allowed value without results can be picked'],
  ['one', [['Subject', 'secret']], { titles: ALL, selected: { Subject: [] } }, 'a private tag selects nothing'],
];

const pageUrl = (id = PAGE) => `${BASE}/${FOLDER}/${id}`;

/* An option by its value: a selected one's name starts with a drawn check mark. */
const optionLink = (listing, field, value) =>
  listing.locator(`[data-listing-filter="${field}"] a[data-listing-value="${value}"]`);

/* The listing headed `id`: core listings have no id of their own. */
const listingOf = (page, id) =>
  page.locator('.listing').filter({ has: page.locator('.headline').getByText(id, { exact: true }) });

async function buildFixture() {
  await createFolder(FOLDER, 'Listing filters matrix', ITEMS);
  await createPage(
    FOLDER,
    PAGE,
    'Listing filters matrix',
    Object.entries(LISTINGS).map(([id, { block }]) => listingBlock(id, FOLDER, block)),
  );
  const variations = [];
  for (const variation of ['default', 'summary', 'grid']) {
    const common = { variation, types: ['News Item', 'Event', 'Document', 'Image'], querystring: { b_size: 10 } };
    variations.push(
      listingBlock(`${variation}-filtered`, FOLDER, { ...common, filters: [SUBJECT] }),
      listingBlock(`${variation}-paged`, FOLDER, { ...common, batchSize: 10 }),
      listingBlock(`${variation}-core`, FOLDER, common),
    );
  }
  await createPage(FOLDER, VARIATIONS_PAGE, 'Listing filters variations', variations);
}

// The URL's order of parameters is not what a step promises.
const byName = (params) => Object.fromEntries(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)));

/* What a listing shows now, for the keys `expected` names. */
async function stateOf(page, id, expected) {
  const listing = listingOf(page, id);
  const state = {};
  const params = new URL(page.url()).searchParams;
  for (const key of Object.keys(expected)) {
    if (key === 'titles') state.titles = await shownTitles(listing);
    if (key === 'labels') state.labels = (await listing.locator('.listing-filter-title, .listing-filter-label').allTextContents()).map((text) => text.trim());
    if (key === 'options' || key === 'selected') {
      state[key] = {};
      for (const field of Object.keys(expected[key])) {
        const links = listing.locator(`[data-listing-filter="${field}"] a${key === 'selected' ? '[aria-current]' : ''}`);
        state[key][field] = await optionNames(links);
      }
    }
    if (key === 'counts') {
      state.counts = {};
      for (const field of Object.keys(expected.counts)) {
        state.counts[field] = await optionCounts(listing.locator(`[data-listing-filter="${field}"] a`));
      }
    }
    if (key === 'pager') state.pager = await pagerText(listing);
    if (key === 'rels') state.rels = await listing.locator('.listing-pager a').evaluateAll((links) => links.map((link) => link.rel));
    if (key === 'total') state.total = (await listing.locator('.listing-results-count').innerText()).trim();
    if (key === 'reset') state.reset = await listing.locator('.listing-filters-reset').isVisible();
    if (key === 'term') state.term = await listing.locator('.listing-filters-search input[type=search]').inputValue();
    if (key === 'empty') state.empty = (await listing.locator('.listing-empty').count()) === 1;
    if (key === 'markup') state.markup = await listing.locator('.listing-results b').count();
    if (key === 'hidden') state.hidden = await listing.locator('.listing-filter[hidden]').evaluateAll((groups) => groups.map((group) => group.id.split('-filter-')[1]));
    if (key === 'kind') {
      state.kind = (await listing.locator('.listing-filters').count())
        ? 'filters'
        : (await listing.locator('.listing-results').count())
          ? 'paged'
          : 'core';
    }
    if (key === 'params') {
      state.params = {};
      for (const [name, value] of params) {
        if (!name.startsWith(`${id}.`)) continue;
        const own = name.slice(id.length + 1);
        state.params[own] = [...(state.params[own] ?? []), value];
      }
      state.params = byName(state.params);
    }
  }
  return state;
}

/* Every listing's titles but `id`'s, which a step on `id` must leave alone. */
async function othersOf(page, id) {
  const others = {};
  for (const other of Object.keys(LISTINGS)) {
    if (other !== id) others[other] = await shownTitles(listingOf(page, other));
  }
  return others;
}

async function act(page, listing, step, script) {
  if (step.act === 'pick') {
    const link = optionLink(listing, step.field, step.value);
    await swapOrLoad(page, listing, () => link.click(), { script });
  } else if (step.act === 'turn') {
    await swapOrLoad(page, listing, () => listing.locator(`.listing-pager a[rel=${step.rel}]`).click(), { script });
  } else if (step.act === 'reset') {
    await swapOrLoad(page, listing, () => listing.locator('.listing-filters-reset').click(), { script });
  } else if (step.act === 'search') {
    const field = listing.locator('.listing-filters-search input[type=search]');
    await field.fill(step.term);
    await swapOrLoad(page, listing, () => field.press('Enter'), { script });
  } else if (step.act === 'submit') {
    const field = listing.locator('.listing-filters-search input[type=search]');
    // Typing would start the live search, which then races the button.
    if (script) await field.evaluate((node, term) => { node.value = term; }, step.term);
    else await field.fill(step.term);
    await swapOrLoad(page, listing, () => listing.locator('.listing-filters-search button').click(), { script });
  } else if (step.act === 'back') {
    // pat-inject loads the page on Back, as the browser does without JavaScript.
    await page.goBack();
    if (script) await page.waitForFunction(() => !window.listingFiltersSameDocument);
    await page.waitForLoadState('load');
  }
}

/* Links of a swapped region come from pat-inject's request, cache buster and all. */
const cacheBusted = (listing) =>
  listing.evaluate((node) => [...node.querySelectorAll('a[href]')].filter((link) => /[?&]_=/.test(link.href)).length);

async function walk(page, journey, script) {
  const mode = script ? 'with the page script' : 'without JavaScript';
  const listing = listingOf(page, journey.listing);
  await page.goto(`${pageUrl()}?${FOREIGN.join('=')}`, { waitUntil: 'load' });
  if (script) {
    await injectReady(page);
    await page.evaluate(() => { window.listingFiltersSameDocument = true; });
  }
  const others = await othersOf(page, journey.listing);
  for (const [index, [step, expected]] of journey.steps.entries()) {
    const what = `${journey.what}, ${mode}, step ${index + 1} (${step.act} ${step.value ?? step.rel ?? step.term ?? ''})`;
    if (script && step === back) expectEqual(await page.evaluate(SAME_DOCUMENT), true, `${what}: nothing loaded the page before`);
    await act(page, listing, step, script);
    const promised = expected.params ? { ...expected, params: byName(expected.params) } : expected;
    expectEqual(await stateOf(page, journey.listing, expected), promised, what);
    expectEqual(new URL(page.url()).searchParams.get(FOREIGN[0]), FOREIGN[1], `${what}: another parameter survives`);
    expectEqual(await othersOf(page, journey.listing), others, `${what}: the other listings are left alone`);
    if (script) expectEqual(await cacheBusted(listing), 0, `${what}: no link carries the cache buster`);
  }
  if (script && !journey.steps.some(([step]) => step === back)) {
    expectEqual(await page.evaluate(SAME_DOCUMENT), true, `${journey.what}: nothing loaded the page`);
  }
}

async function firstStates(page) {
  await page.goto(pageUrl(), { waitUntil: 'load' });
  for (const [id, { first }] of Object.entries(LISTINGS)) {
    expectEqual(await stateOf(page, id, first), first, `${id} first shows its configuration`);
  }
  const scripts = await page.locator('script[src*="listing-filters-live.js"]').count();
  expectEqual(scripts > 0, true, 'a page with filters or results per page loads the page script');
}

async function staffSeeMore(page) {
  await login(page);
  await page.goto(pageUrl(), { waitUntil: 'load' });
  const expected = { titles: [...ALL, 'Secret'], options: { Subject: ['blue', 'green', 'red', 'secret', 'Zinc'] } };
  expectEqual(await stateOf(page, 'one', expected), expected, 'staff see the private result and its tag');
}

async function crafted(page) {
  for (const [id, params, expected, what] of CRAFTED) {
    const query = new URLSearchParams(params.map(([name, value]) => [`${id}.${name}`, value]));
    await page.goto(`${pageUrl()}?${query}`, { waitUntil: 'load' });
    expectEqual(await stateOf(page, id, expected), expected, what);
  }
}

async function liveSearch(page) {
  const listing = listingOf(page, 'search');
  const field = listing.locator('.listing-filters-search input[type=search]');
  const sent = [];
  page.on('request', (request) => {
    const term = new URL(request.url()).searchParams.get('search.SearchableText');
    if (term !== null) sent.push(term);
  });
  await page.goto(pageUrl(), { waitUntil: 'load' });
  await injectReady(page);

  await field.click();
  await field.pressSequentially('ne', { delay: 40 });
  await page.waitForTimeout(600);
  expectEqual(sent, [], 'two letters send nothing');
  await swapOrLoad(page, listing, () => field.pressSequentially('edle', { delay: 40 }));
  await until(() => shownTitles(listing), ['Gamma'], 'the search narrows live');
  await page.waitForTimeout(400);
  expectEqual(sent, ['needle'], 'one request once the typing pauses');
  expectEqual(await field.evaluate((node) => document.activeElement === node), true, 'the field keeps its focus');

  await swapOrLoad(page, listing, () => field.fill(''));
  await until(() => shownTitles(listing), ALL, 'emptying the field restores the results');
  await until(() => new URL(page.url()).searchParams.get('search.SearchableText') || '', '', 'emptying drops the term from the URL');

  // A term typed while the last request is in flight waits for it.
  let release;
  const released = new Promise((resolve) => { release = resolve; });
  await page.route((url) => url.searchParams.get('search.SearchableText') === 'needle', async (route) => {
    await released;
    await route.continue();
  });
  const held = page.waitForRequest((request) => new URL(request.url()).searchParams.get('search.SearchableText') === 'needle');
  await field.pressSequentially('needle', { delay: 20 });
  await held;
  await field.fill('');
  await field.pressSequentially('second', { delay: 20 });
  await page.waitForTimeout(600);
  release();
  await until(() => shownTitles(listing), ['Beta'], 'the term typed during a request is searched after it');
  expectEqual(await field.inputValue(), 'second', 'the field keeps the later term');
  await until(() => new URL(page.url()).searchParams.get('search.SearchableText'), 'second', 'the later term is in the URL');
  await page.unroute(() => true);

  // An IME composition is searched once it ends.
  await swapOrLoad(page, listing, () => field.fill(''));
  await until(() => shownTitles(listing), ALL, 'emptied again');
  const before = sent.length;
  await field.focus();
  const composer = await composition(page, field);
  await composer.compose('needle');
  await page.waitForTimeout(600);
  expectEqual(sent.length, before, 'nothing is sent while a composition runs');
  await swapOrLoad(page, listing, () => composer.commit('needle'));
  await until(() => shownTitles(listing), ['Gamma'], 'the composed term is searched once it ends');
}

async function liveSearchKeepsState(page) {
  const both = listingOf(page, 'both');
  const one = listingOf(page, 'one');
  await page.goto(`${pageUrl()}?both.Subject=green&both.Subject=red&both.b_start=2`, { waitUntil: 'load' });
  await injectReady(page);
  // Another listing moves on after the page loaded: the search form must send its new state.
  await swapOrLoad(page, one, () => optionLink(one, 'Subject', 'blue').click());
  const field = both.locator('.listing-filters-search input[type=search]');
  await field.click();
  await swapOrLoad(page, both, () => field.pressSequentially('needle', { delay: 40 }));
  const expected = { titles: ['Gamma'], pager: null, params: { SearchableText: ['needle'], Subject: ['green', 'red'] } };
  await until(() => stateOf(page, 'both', expected), { ...expected, params: byName(expected.params) }, 'a live search keeps the selection and returns to page 1');
  expectEqual(
    [new URL(page.url()).searchParams.getAll('one.Subject'), await shownTitles(one)],
    [['blue'], ['Alpha', 'Delta']],
    "a live search keeps the state another listing reached after the page loaded",
  );
}

/* An IME composition: Chromium's own through CDP, events in other browsers. */
async function composition(page, field) {
  if (page.context().browser()?.browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    return {
      compose: (text) => cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length }),
      commit: async (text) => {
        await cdp.send('Input.insertText', { text });
        await cdp.detach();
      },
    };
  }
  return {
    compose: (text) =>
      field.evaluate((node, value) => {
        node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        node.value = value;
        node.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, data: value }));
      }, text),
    commit: (text) =>
      field.evaluate((node, value) => {
        node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: value }));
      }, text),
  };
}

const focused = (page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    return { rel: active?.rel || null, id: active?.id || null, text: active?.textContent.trim() };
  });

async function keyboard(page) {
  const rel = () => focused(page).then(({ rel }) => rel);
  const paged = listingOf(page, 'paged');
  await page.goto(pageUrl(), { waitUntil: 'load' });
  await injectReady(page);
  await paged.locator('.listing-pager a[rel=next]').focus();
  await swapOrLoad(page, paged, () => page.keyboard.press('Enter'));
  await until(rel, 'next', 'without filters the keyboard stays on next');
  await swapOrLoad(page, paged, () => page.keyboard.press('Enter'));
  await until(rel, 'prev', 'without filters, on the last page it moves to previous');

  // Fresh, as the swaps above left the other listings' links stale.
  const listing = listingOf(page, 'both');
  await page.goto(pageUrl(), { waitUntil: 'load' });
  await injectReady(page);
  await listing.locator('.listing-pager a[rel=next]').focus();
  await swapOrLoad(page, listing, () => page.keyboard.press('Enter'));
  await until(rel, 'next', 'the keyboard stays on next');
  await swapOrLoad(page, listing, () => page.keyboard.press('Enter'));
  await until(rel, 'prev', 'on the last page it moves to previous');
  await optionLink(listing, 'Subject', 'red').focus();
  await swapOrLoad(page, listing, () => page.keyboard.press('Enter'));
  await until(() => focused(page).then(({ text }) => text), 'red', 'the keyboard stays on the option');
  await listing.locator('.listing-filters-reset').focus();
  await swapOrLoad(page, listing, () => page.keyboard.press('Enter'));
  await until(() => focused(page).then(({ id }) => id), 'listing-both', 'after reset the keyboard is on the filters');
}

async function modifiedClick(page) {
  const listing = listingOf(page, 'one');
  await page.goto(pageUrl(), { waitUntil: 'load' });
  await injectReady(page);
  const before = page.url();
  const [opened] = await Promise.all([
    page.context().waitForEvent('page'),
    optionLink(listing, 'Subject', 'red').click({ modifiers: ['Control'] }),
  ]);
  await opened.waitForLoadState('load');
  expectEqual(new URL(opened.url()).searchParams.getAll('one.Subject'), ['red'], 'a modified click opens the selection elsewhere');
  expectEqual(await shownTitles(listingOf(opened, 'one')), ['Alpha', 'Beta'], 'the new tab shows it narrowed');
  await opened.close();
  await page.waitForTimeout(300);
  expectEqual([page.url(), await shownTitles(listing)], [before, ALL], 'the page itself is left alone');
}

async function severalListings(page) {
  const one = listingOf(page, 'one');
  const several = listingOf(page, 'several');
  const searchOnly = listingOf(page, 'search');
  await page.goto(pageUrl(), { waitUntil: 'load' });
  await injectReady(page);
  await swapOrLoad(page, one, () => optionLink(one, 'Subject', 'red').click());
  const field = searchOnly.locator('.listing-filters-search input[type=search]');
  await field.fill('needle');
  await swapOrLoad(page, searchOnly, () => field.press('Enter'));
  let params = new URL(page.url()).searchParams;
  expectEqual(
    [params.getAll('one.Subject'), params.get('search.SearchableText')],
    [['red'], 'needle'],
    "a search keeps another listing's selection",
  );
  // pat-inject read `several`'s links before `one` and `search` moved on.
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load' }),
    optionLink(several, 'Subject', 'blue').click(),
  ]);
  params = new URL(page.url()).searchParams;
  expectEqual(
    [params.getAll('one.Subject'), params.get('search.SearchableText'), params.getAll('several.Subject')],
    [['red'], 'needle', ['blue']],
    "a stale link loads the page with every listing's state",
  );
  expectEqual(
    [await shownTitles(one), await shownTitles(searchOnly), await shownTitles(several)],
    [['Alpha', 'Beta'], ['Gamma'], ['Alpha', 'Delta']],
    'each listing shows its own state',
  );

  // A stale pager link, then a stale reset link.
  const paged = listingOf(page, 'paged');
  const stale = async (link, expected, what) => {
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), link.click()]);
    params = new URL(page.url()).searchParams;
    expectEqual(
      [params.getAll('one.Subject'), params.get('search.SearchableText'), params.getAll('several.Subject'), params.get('paged.b_start')],
      expected,
      what,
    );
    await injectReady(page);
  };
  await injectReady(page);
  await swapOrLoad(page, one, () => optionLink(one, 'Subject', 'red').click());
  await stale(paged.locator('.listing-pager a[rel=next]'), [[], 'needle', ['blue'], '2'], "a stale pager link loads the page with every listing's state");
  expectEqual(await shownTitles(paged), ['Delta', 'Epsilon'], 'and turns its page');
  await swapOrLoad(page, one, () => optionLink(one, 'Subject', 'red').click());
  await stale(several.locator('.listing-filters-reset'), [['red'], 'needle', [], '2'], "a stale reset link loads the page with every other listing's state");
  expectEqual(await shownTitles(several), ALL, 'and resets its listing');
}

async function variations(page) {
  const check = async (id, variation, what, names = ['Alpha', 'Gamma', 'Photo']) => {
    const listing = listingOf(page, id);
    const links = await listing.locator('.listing-items article').evaluateAll((articles) =>
      Object.fromEntries(
        articles.map((article) => {
          const link = article.querySelector(':is(h2, h3, h4) a');
          const path = new URL(link.href).pathname.split('/').slice(-2).join('/');
          return [link.textContent.trim(), { path, image: Boolean(article.querySelector('img')) }];
        }),
      ),
    );
    const card = variation !== 'default';
    const expected = {
      Gamma: { path: `${FOLDER}/gamma`, image: card },
      Photo: { path: 'photo/view', image: card },
      Alpha: { path: `${FOLDER}/alpha`, image: false },
    };
    const shown = Object.keys(expected).filter((title) => names.includes(title));
    expectEqual(
      shown.map((title) => links[title]),
      shown.map((title) => expected[title]),
      `${id}${what}: results link to their page, an image to its view, cards show images`,
    );
  };
  for (const variation of ['default', 'summary', 'grid']) {
    // Fresh, as a swap in one listing leaves the others' links stale: they load the page.
    await page.goto(pageUrl(VARIATIONS_PAGE), { waitUntil: 'load' });
    await injectReady(page);
    for (const kind of ['filtered', 'paged', 'core']) {
      const id = `${variation}-${kind}`;
      expectEqual(await listingOf(page, id).evaluate((node, name) => node.classList.contains(`variation-${name}`), variation), true, `${id} renders its variation`);
      await check(id, variation, '');
    }
    const filtered = listingOf(page, `${variation}-filtered`);
    await swapOrLoad(page, filtered, () => optionLink(filtered, 'Subject', 'green').click());
    expectEqual(await shownTitles(filtered), ['Epsilon', 'Gamma'], `${variation}-filtered narrows`);
    await check(`${variation}-filtered`, variation, ' after a swap', ['Gamma']);
  }
}

async function cleanup() {
  await remove(FOLDER);
}

run(
  'listing-filters-matrix',
  async (_first, { browser, seen }) => {
    const newPage = async (options = {}) => (await newContext(browser, seen, { ...VIEWPORT, ...options })).newPage();
    await buildFixture();
    await staffSeeMore(await newPage());
    const visitor = await newPage();
    await firstStates(visitor);
    await crafted(visitor);
    const noScript = await newPage({ javaScriptEnabled: false });
    for (const journey of JOURNEYS) {
      await walk(visitor, journey, true);
      await walk(noScript, journey, false);
    }
    await liveSearch(await newPage());
    await liveSearchKeepsState(await newPage());
    await keyboard(await newPage());
    await modifiedClick(await newPage());
    await severalListings(await newPage());
    await variations(await newPage());
  },
  { cleanup, context: VIEWPORT },
);
