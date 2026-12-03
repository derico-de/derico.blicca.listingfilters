/* What the listing filters' browser scripts share: assertions, the listing
 * block they store, and how they wait for a listing to change.
 */
const { api, fail, remove } = require('@blicca/aurora-e2e/smoke-helpers');

const QUERY_TYPES = ['News Item', 'Event', 'Document'];

// A transparent pixel: a background behind it would show.
const IMAGE = {
  data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  encoding: 'base64',
  filename: 'pixel.png',
  'content-type': 'image/png',
};
const EVENT_TIMES = { start: '2026-01-01T10:00:00+00:00', end: '2026-01-01T11:00:00+00:00' };

/* Published results of each type, tags in mixed case; `ALL` is their order by title. */
const PUBLIC_ITEMS = [
  { id: 'alpha', title: 'Alpha', subjects: ['red', 'blue'], description: 'First' },
  { id: 'beta', title: 'Beta', subjects: ['red'], description: 'Second' },
  { id: 'delta', title: 'Delta', type: 'Event', subjects: ['blue'], description: 'Fourth', ...EVENT_TIMES },
  { id: 'epsilon', title: 'Epsilon', type: 'Document', subjects: ['green', 'Zinc'], description: 'Fifth' },
  { id: 'gamma', title: 'Gamma', subjects: ['green'], description: 'Holds the needle', image: IMAGE },
];
const ALL = ['Alpha', 'Beta', 'Delta', 'Epsilon', 'Gamma'];

function expectEqual(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    fail(`${what}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  } else {
    console.log(`ok: ${what}`);
  }
}

async function until(read, expected, what, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let actual = await read();
  while (JSON.stringify(actual) !== JSON.stringify(expected) && Date.now() < deadline) {
    await new Promise((settled) => setTimeout(settled, 50));
    actual = await read();
  }
  expectEqual(actual, expected, what);
}

/* The pager's "Page X of Y", or null without a pager. */
async function pagerText(listing) {
  const pager = listing.locator('.listing-pager span');
  return (await pager.count()) ? (await pager.textContent()).replace(/\s+/g, ' ').trim() : null;
}

/* Each option link's name, without the result count beside it. */
const optionNames = (links) =>
  links.evaluateAll((all) =>
    all.map((link) =>
      [...link.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join('')
        .trim(),
    ),
  );

/* Each option's result count by its name, null for an option without one. */
const optionCounts = async (links) => {
  const names = await optionNames(links);
  const counts = await links.evaluateAll((all) => all.map((link) => link.querySelector('.listing-filter-count')?.textContent ?? null));
  return Object.fromEntries(names.map((name, index) => [name, counts[index]]));
};

const shownTitles = async (listing) =>
  (await listing.locator('.listing-items :is(h2, h3, h4)').allTextContents()).map((title) => title.trim());

/**
 * A stored listing block of the items in `folder`. `querystring` adds to or
 * overrides the query's settings, `block` to the block's own, such as
 * `filters`, `batchSize` or `variation`.
 */
const listingBlock = (id, folder, { headline = id, types = QUERY_TYPES, querystring = {}, ...block } = {}) => ({
  type: 'ploneBlock',
  '@type': 'listing',
  id,
  headline,
  variation: 'summary',
  querystring: {
    sort_on: 'sortable_title',
    query: [
      { i: 'path', o: 'plone.app.querystring.operation.string.absolutePath', v: `/${folder}::1` },
      { i: 'portal_type', o: 'plone.app.querystring.operation.selection.any', v: types },
    ],
    ...querystring,
  },
  ...block,
  children: [{ text: '' }],
});

/** A published page at `/<folder>/<id>` holding `blocks`. */
async function createPage(folder, id, title, blocks, extra = {}) {
  await api('POST', `/${folder}`, {
    '@type': 'Article',
    id,
    title,
    ...extra,
    blocks: {
      main: {
        '@type': 'plate',
        value: [{ type: 'title', children: [{ text: title }] }, ...blocks],
      },
    },
    blocks_layout: { items: [] },
  });
  await api('POST', `/${folder}/${id}/@workflow/publish`);
}

// Types the site gives no workflow: they show as their container does.
const WITHOUT_WORKFLOW = ['Image', 'File'];

/** A published folder of `items`; an item with `private: true` stays private. */
async function createFolder(id, title, items) {
  await remove(id);
  await api('POST', '/', { '@type': 'Folder', id, title });
  await api('POST', `/${id}/@workflow/publish`);
  for (const { private: hidden, type = 'News Item', ...item } of items) {
    await api('POST', `/${id}`, { '@type': type, ...item });
    if (!hidden && !WITHOUT_WORKFLOW.includes(type)) await api('POST', `/${id}/${item.id}/@workflow/publish`);
  }
}

/** Once the bundle has run, pat-inject knows its triggers. */
const injectReady = (page) =>
  page.waitForFunction(() => {
    const trigger = document.querySelector('.pat-inject');
    return trigger && window.jQuery?.(trigger).data('pat-inject');
  });

/**
 * Runs `act` and waits for its outcome: with the page script, for pat-inject
 * to swap the listing's results; without it, for the page to load.
 */
async function swapOrLoad(page, listing, act, { script = true } = {}) {
  if (!script) {
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), act()]);
    return;
  }
  const results = await listing.locator('.listing-results').elementHandle();
  await act();
  await page.waitForFunction((element) => !element.isConnected, results, { timeout: 8000 });
}

module.exports = {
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
};
