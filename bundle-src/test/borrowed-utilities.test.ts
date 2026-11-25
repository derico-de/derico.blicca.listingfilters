/**
 * Every editor utility a component borrows exists in the editor's sheet.
 *
 * The Blicca editor compiles Tailwind from the sources of its pinned `@plone/*`
 * packages, so its sheet holds only the utilities those sources use (contract
 * §6.5). promoblock's image preview once used `max-h-20`, which is in none of
 * them: it never applied, and the uncapped preview pushed Clear out of the
 * sidebar. This test checks the borrowed classes against the same packages, as
 * installed here; it is as current as this package's `@plone/*`
 * devDependencies.
 */
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const BUNDLE_SRC = path.resolve(import.meta.dirname, '..');

/**
 * The `@source` packages of the editor's `wrapper/src/styles/index.css` that
 * this package installs. A class only `@platejs` or `@radix-ui` uses is in the
 * sheet but fails here; borrow from a cmsui widget instead.
 */
const HOST_SOURCES = ['cmsui', 'plate', 'blocks', 'layout', 'theming', 'quanta/src'];
const SOURCE_FILE = /\.(c|m)?(j|t)sx?$|\.css$/;

/** Stands in for an interpolation, so the tokens touching one can be dropped. */
const INTERPOLATION = '\0';

/** Our own classes and the editor's group rows (contract §1.13). */
const OWN_CLASS = /^(listing-filters(-|$)|aurora-group(-|$))/;

function filesUnder(dir: string, accept: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' ? [] : filesUnder(full, accept);
    }
    return accept.test(entry.name) ? [full] : [];
  });
}

/** The string pieces of an expression, with `INTERPOLATION` where a value is inserted. */
function literals(node: ts.Node): string[] {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) {
    const text = node.templateSpans.reduce(
      (joined, span) => joined + INTERPOLATION + span.literal.text,
      node.head.text,
    );
    return [text, ...node.templateSpans.flatMap((span) => literals(span.expression))];
  }
  const children: string[] = [];
  ts.forEachChild(node, (child) => {
    children.push(...literals(child));
  });
  return children;
}

/**
 * The class tokens of a source file: the literals in `className=` expressions
 * and in `…Class` and `classes` constants. A token touching an interpolation,
 * such as `has--align--${…}`, is incomplete and skipped.
 */
function classTokens(source: string): string[] {
  const tokens: string[] = [];
  const collect = (node: ts.Node) =>
    tokens.push(
      ...literals(node)
        .flatMap((literal) => literal.split(/\s+/))
        .filter((token) => token && !token.includes(INTERPOLATION)),
    );
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && node.name.getText() === 'className') {
      if (node.initializer) collect(node.initializer);
    } else if (
      ts.isVariableDeclaration(node) &&
      /(Class|[cC]lasses)$/.test(node.name.getText()) &&
      node.initializer
    ) {
      collect(node.initializer);
    } else {
      ts.forEachChild(node, visit);
    }
  };
  visit(ts.createSourceFile('source.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return tokens;
}

const borrowed = new Map<string, string>();
for (const file of filesUnder(path.join(BUNDLE_SRC, 'src'), /\.tsx?$/)) {
  for (const token of classTokens(readFileSync(file, 'utf8'))) {
    if (!OWN_CLASS.test(token)) {
      borrowed.set(token, path.relative(BUNDLE_SRC, file));
    }
  }
}

const hostSources = HOST_SOURCES.flatMap((name) =>
  filesUnder(
    realpathSync(path.join(BUNDLE_SRC, 'node_modules', '@plone', name)),
    SOURCE_FILE,
  ),
)
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n');

/** Whether Tailwind would emit `token` from the host sources: it must stand as a whole candidate. */
function inHostSources(token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return new RegExp(`(?<![\\w:/-])${escaped}(?![\\w:/-]|\\.\\d)`).test(hostSources);
}

describe('borrowed editor utilities', () => {
  it('reads the class literals and tells a host utility from one no host source uses', () => {
    expect(classTokens('<p className="text-quanta-pigeon own">{x}</p>')).toEqual([
      'text-quanta-pigeon',
      'own',
    ]);
    expect(classTokens('<p className={`${own} flex gap-1${extra ? ` ${extra}` : ""}`} />')).toEqual([
      'flex',
    ]);
    expect(inHostSources('text-quanta-pigeon')).toBe(true);
    expect(inHostSources('max-h-[12345px]')).toBe(false);
  });

  it.each([...borrowed])('%s (%s) occurs in the pinned @plone/* sources', (token) => {
    expect(inHostSources(token)).toBe(true);
  });
});
