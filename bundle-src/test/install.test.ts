import { beforeEach, describe, expect, it, vi } from 'vitest';

import install, { locales } from '../src/index';
import { editorIn } from './i18n';

beforeEach(() => {
  editorIn('en');
});

const coreSchema = () => ({
  title: 'Listing',
  fieldsets: [{ id: 'default', title: 'Default', fields: ['headline', 'querystring', 'querystring.limit'] }],
  properties: {
    headline: { title: 'Headline' },
    querystring: { title: 'Criteria', widget: 'querystring', showLimit: false },
    'querystring.limit': { title: 'Maximum results', type: 'number' },
  },
  required: [],
});

const CoreView = () => null;
const CoreEdit = () => null;

function hostConfig(blockSchema: unknown = coreSchema) {
  return {
    registerWidget: vi.fn(),
    blocks: {
      blocksConfig: {
        listing: { id: 'listing', title: 'Listing', view: CoreView, edit: CoreEdit, icon: 'icon', blockSchema },
      } as Record<string, any>,
    },
  };
}

describe('install', () => {
  it('adds a Filters fieldset below the core settings', () => {
    const config = install(hostConfig());
    const schema = config.blocks.blocksConfig.listing.blockSchema({ formData: {} });

    expect(schema.fieldsets.map((fieldset: any) => fieldset.id)).toEqual(['default', 'filters']);
    expect(schema.fieldsets[1].fields).toEqual(['filters']);
    expect(schema.fieldsets[0].fields).toEqual(['headline', 'querystring', 'batchSize', 'querystring.limit']);
    expect(schema.properties.filters.widget).toBe('listingfilters_filters');
    expect(schema.properties.querystring.widget).toBe('querystring');
  });

  it('asks for a number of results per page', () => {
    const schema = install(hostConfig()).blocks.blocksConfig.listing.blockSchema({ formData: {} });

    expect(schema.properties.batchSize).toMatchObject({ title: 'Results per page', type: 'number', minimum: 1 });
  });

  it('labels its settings in German in a German editor', () => {
    editorIn('de');
    const schema = install(hostConfig()).blocks.blocksConfig.listing.blockSchema({ formData: {} });

    expect(schema.fieldsets[1].title).toBe('Filter');
    expect(schema.properties.filters.title).toBe('Ergebnisse filtern nach');
    expect(schema.properties.batchSize).toMatchObject({
      title: 'Ergebnisse pro Seite',
      description:
        'Filter und Suche erfassen alle Seiten. Die maximale Anzahl an Ergebnissen begrenzt weiterhin die gesamte Auflistung.',
    });
  });

  it('keeps results per page when the core schema has no fieldsets', () => {
    const schema = install(hostConfig({ ...coreSchema(), fieldsets: [] }))
      .blocks.blocksConfig.listing.blockSchema({ formData: {} });

    expect(schema.fieldsets.map((fieldset: any) => fieldset.id)).toEqual(['default', 'filters']);
    expect(schema.fieldsets[0].fields).toEqual(['batchSize']);
    expect(schema.fieldsets[1].fields).toEqual(['filters']);
  });

  it('inserts results per page directly before the maximum in its fieldset', () => {
    const shared = coreSchema();
    shared.fieldsets = [
      { id: 'default', title: 'Default', fields: ['headline', 'querystring'] },
      { id: 'paging', title: 'Paging', fields: ['querystring.limit'] },
    ];
    const schema = install(hostConfig(shared)).blocks.blocksConfig.listing.blockSchema({});

    expect(schema.fieldsets[0].fields).toEqual(['headline', 'querystring']);
    expect(schema.fieldsets[1].fields).toEqual(['batchSize', 'querystring.limit']);
    expect(shared.fieldsets[1].fields).toEqual(['querystring.limit']);
  });

  it('keeps the core block otherwise', () => {
    const listing = install(hostConfig()).blocks.blocksConfig.listing;

    expect(listing.view).toBe(CoreView);
    expect(listing.icon).toBe('icon');
  });

  it('wraps the canvas once when installed twice', () => {
    const once = install(hostConfig()).blocks.blocksConfig.listing.edit;
    const config = hostConfig();
    install(config);
    const first = config.blocks.blocksConfig.listing.edit;

    install(config);

    expect(once).not.toBe(CoreEdit);
    expect(config.blocks.blocksConfig.listing.edit).toBe(first);
  });

  it('leaves a host whose listing has no edit component on its view', () => {
    const config = hostConfig();
    delete config.blocks.blocksConfig.listing.edit;

    const { listing } = install(config).blocks.blocksConfig;

    expect(listing.edit).toBeUndefined();
    expect(listing.view).toBe(CoreView);
  });

  it('passes the arguments on to the core schema', () => {
    const blockSchema = vi.fn(coreSchema);
    const args = { formData: { headline: 'News' } };

    install(hostConfig(blockSchema)).blocks.blocksConfig.listing.blockSchema(args);

    expect(blockSchema).toHaveBeenCalledWith(args);
  });

  it('does not change a core schema given as an object', () => {
    const shared = coreSchema();

    const schema = install(hostConfig(shared)).blocks.blocksConfig.listing.blockSchema({});

    expect(schema.fieldsets).toHaveLength(2);
    expect(shared.fieldsets).toHaveLength(1);
    expect(shared.fieldsets[0].fields).toEqual(['headline', 'querystring', 'querystring.limit']);
    expect(shared.properties).not.toHaveProperty('filters');
  });

  it('adds the fieldset once when installed twice', () => {
    const config = install(install(hostConfig()));

    const schema = config.blocks.blocksConfig.listing.blockSchema({});

    expect(schema.fieldsets.map((fieldset: any) => fieldset.id)).toEqual(['default', 'filters']);
  });

  it('registers its widget under a namespaced key', () => {
    const config = hostConfig();

    install(config);

    const [{ key, definition }] = config.registerWidget.mock.calls[0];
    expect(key).toBe('widget');
    expect(Object.keys(definition)).toEqual(['listingfilters_filters']);
  });

  it('leaves a host without a listing block alone', () => {
    const config = { registerWidget: vi.fn(), blocks: { blocksConfig: {} as Record<string, any> } };

    expect(install(config).blocks.blocksConfig).toEqual({});
  });
});

describe('the sidebar words', () => {
  const entryIn = (catalog: object, key: string): unknown =>
    key.split('.').reduce<any>((node, part) => node?.[part], catalog);

  // i18next's `cimode` answers every lookup with its key, so a word that
  // comes back as anything else never went through `translate()`. The core
  // schema's own fieldsets and fields are the host's words, so they are
  // left out; an empty core schema makes the add-on name its own fieldset.
  // The `batchSize` placeholder is a number, not a word.
  it('all come from the catalog, in German and in English', () => {
    editorIn('cimode');
    const schema = install(hostConfig({ ...coreSchema(), fieldsets: [], properties: {} }))
      .blocks.blocksConfig.listing.blockSchema({ formData: {} });
    const words = [
      ...schema.fieldsets.map((fieldset: any) => fieldset.title),
      ...['filters', 'batchSize'].flatMap((name) => [
        schema.properties[name].title,
        schema.properties[name].description,
      ]),
    ].filter((word) => word !== undefined);

    expect(words).toHaveLength(5);
    expect(words.filter((word) => !word.startsWith('listingfilters.'))).toEqual([]);
    for (const catalog of [locales.de, locales.en]) {
      expect(words.filter((key) => typeof entryIn(catalog, key) !== 'string')).toEqual([]);
    }
  });
});

describe('the catalogs the bundle exports', () => {
  const keys = (catalog: object, prefix = ''): string[] =>
    Object.entries(catalog).flatMap(([key, value]) =>
      typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
    );

  it('keep every string under the add-on\'s own prefix', () => {
    expect(Object.keys(locales.en)).toEqual(['listingfilters']);
    expect(Object.keys(locales.de)).toEqual(['listingfilters']);
  });

  it('translate every English string into German', () => {
    expect(keys(locales.de).sort()).toEqual(keys(locales.en).sort());
  });
});
