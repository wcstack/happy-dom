/* global Response, globalThis */

// The pages the checks render with @wcstack/server, from a checkout of github.com/wcstack/wcstack
// named by WCSTACK_DIR: its packages, its examples and the markup of its scale verification
// (packages/state/bench/scale/probes.mjs). A subject builds a page for a size and checks the output.
//
// The fork's verification measured these pages (min, bindings, list, nested, table, select, examples/ssr);
// ssr-news.mjs adds examples/ssr-news.

import FS from 'node:fs';
import Path from 'node:path';
import { pathToFileURL } from 'node:url';

if (!process.env.WCSTACK_DIR) {
	throw new Error('Set WCSTACK_DIR to a checkout of github.com/wcstack/wcstack.');
}

export const WCSTACK = Path.resolve(process.env.WCSTACK_DIR);
export const fileUrl = (...parts) => pathToFileURL(Path.join(...parts)).href;

const { probes, rows } = await import(fileUrl(WCSTACK, 'packages/state/bench/scale/probes.mjs'));
const probe = (id) => probes.find((p) => p.id === id);

const attribute = (text) => text.replace(/&/g, '&amp;').replace(/'/g, '&#39;');
// The state as the json attribute: no module is loaded.
const jsonPage = (state, html) =>
	`<wcs-state enable-ssr json='${attribute(JSON.stringify(state))}'></wcs-state>${html}`;
// The state as an inline module script: the server imports it from a data: URL, once per render.
const inlinePage = (state, html) =>
	`<wcs-state enable-ssr><script type="module">export default ${JSON.stringify(state)};</script></wcs-state>${html}`;

const LIST = `<ul><template data-wcs="for: items"><li><span>{{ .id }}</span> <b>{{ .label }}</b></li></template></ul>`;
const TABLE = `<table><tbody><template data-wcs="for: items"><tr><td>{{ .id }}</td><td>{{ .label }}</td></tr></template></tbody></table>`;
// A <select> whose options a for: block renders.
const SELECT = `<select data-wcs="value: picked"><template data-wcs="for: options"><option data-wcs="value: .v">{{ .label }}</option></template></select>`;
const count = (out, pattern) => (out.match(pattern) ?? []).length;
// The rows the server rendered: each starts with this comment (the template kept in <wcs-ssr> has none).
const renderedRows = (out) => count(out, /<!--wcs-\|-->/g);

const exampleUsers = (n) =>
	rows(n).map((row) => ({ name: `User ${row.id}`, role: row.id % 3 === 0 ? 'admin' : 'viewer' }));

export const SUBJECTS = [
	{
		id: 'min',
		title: 'A minimal page (state in the json attribute, one text)',
		sizes: [1],
		build: () => jsonPage({ msg: 'hi' }, `<p>{{ msg }}</p>`),
		check: (out) => out.includes('hi')
	},
	{
		id: 'min-inline',
		title: 'A minimal page (state in an inline module)',
		sizes: [1],
		build: () => inlinePage({ msg: 'hi' }, `<p>{{ msg }}</p>`),
		check: (out) => out.includes('hi')
	},
	{
		id: 'bindings',
		title: 'N bindings at the root (scale verification N1)',
		sizes: [100, 1000, 10000],
		build: (n) => {
			const { html, state } = probe('N1').build(n);
			return jsonPage(state, html);
		},
		check: (out, n) => count(out, /<p data-wcs=/g) === n && out.includes(`>${n - 1}</p>`)
	},
	{
		id: 'list',
		title: 'A list of N rows (state in the json attribute)',
		sizes: [100, 1000, 10000],
		build: (n) => jsonPage({ items: rows(n) }, LIST),
		check: (out, n) => renderedRows(out) === n && out.includes(`row ${n - 1}`)
	},
	{
		id: 'list-inline',
		title: 'A list of N rows (state in an inline module)',
		sizes: [100, 1000, 10000],
		build: (n) => inlinePage({ items: rows(n) }, LIST),
		check: (out, n) => renderedRows(out) === n && out.includes(`row ${n - 1}`)
	},
	{
		id: 'nested',
		title: 'Nested lists of √N × √N (scale verification L5)',
		sizes: [100, 1024, 10000],
		build: (n) => {
			const { html, state } = probe('L5').build(n);
			return jsonPage(state, html);
		},
		check: (out, n) => renderedRows(out) === Math.round(Math.sqrt(n)) + n
	},
	{
		id: 'table',
		title: 'A list of N rows in a table',
		sizes: [100, 1000, 10000],
		build: (n) => jsonPage({ items: rows(n) }, TABLE),
		check: (out, n) => renderedRows(out) === n && out.includes(`row ${n - 1}`)
	},
	{
		id: 'select',
		title: 'A <select> with N options from a for: block, chosen with value:',
		sizes: [50, 250, 1000],
		build: (n) =>
			jsonPage(
				{
					picked: String(n >> 1),
					options: rows(n).map((row) => ({ v: String(row.id), label: row.label }))
				},
				SELECT
			),
		check: (out, n) => renderedRows(out) === n && out.includes(`row ${n - 1}`)
	},
	{
		id: 'select-static',
		title: 'A <select> with N options in the markup',
		sizes: [50, 250, 1000],
		build: (n) =>
			jsonPage(
				{ msg: 'hi' },
				`<p>{{ msg }}</p><select>${rows(n)
					.map((row) => `<option value="${row.id}">${row.label}</option>`)
					.join('')}</select>`
			),
		check: (out, n) => count(out, /<option /g) === n && out.includes(`row ${n - 1}`)
	},
	{
		id: 'example-ssr',
		title: 'examples/ssr (a list, if/else, inline state and fetch; N users)',
		sizes: [10, 100, 1000],
		build: () => FS.readFileSync(Path.join(WCSTACK, 'examples/ssr/template.html'), 'utf8'),
		options: { baseUrl: 'http://localhost:3000' },
		// What the page's fetch("/api/users") answers, at once.
		fetch: (n) => JSON.stringify(exampleUsers(n)),
		check: (out, n) => renderedRows(out) === n && out.includes(`User ${n - 1}`)
	}
];

const realFetch = globalThis.fetch;

// Replaces globalThis.fetch with one that answers `body` at once (null puts the real one back).
export function stubFetch(body) {
	globalThis.fetch =
		body === null
			? realFetch
			: async () =>
					new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
}
