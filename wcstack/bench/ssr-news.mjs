/* global Response */

// wcstack's examples/ssr-news (state, router and fetch) as a subject. It renders the way
// examples/ssr-news/server.js does: the page's template, the bootstraps of @wcstack/state, router and
// fetch (the checkout's dist builds), and its state module read from the file next to the template.
// The API answers at once from memory: n articles, and four comments on each. Two pages: the home
// page (the list of articles) and an article with its comments.

import FS from 'node:fs';
import Path from 'node:path';
import { WCSTACK, fileUrl } from './subjects.mjs';

const DIRECTORY = Path.join(WCSTACK, 'examples/ssr-news');
const ORIGIN = 'http://localhost:3000';
const load = (name) => import(fileUrl(WCSTACK, 'packages', name, 'dist/index.esm.js'));

const articles = (n) =>
	Array.from({ length: n }, (_, i) => ({
		id: i + 1,
		title: `Article ${i + 1}`,
		summary: `The summary of article ${i + 1}.`,
		body: `The body of article ${i + 1}, a sentence or two long.`,
		publishedAt: new Date(Date.UTC(2026, 9, 12, 9) + i * 3_600_000).toISOString()
	}));
const comments = (id) =>
	Array.from({ length: 4 }, (_, i) => ({
		id: id * 10 + i,
		author: `reader ${i}`,
		text: i === 1 ? '<b>bold</b>' : `Comment ${i} on article ${id}.`,
		postedAt: '2026-10-12T10:00:00.000Z'
	}));

// A globalThis.fetch for the page's requests (state.js and <wcs-fetch>): the API of server.js.
export function newsFetch(n) {
	const list = articles(n);
	const answer = (data, status = 200) =>
		new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
	return async (input) => {
		const url = new URL(typeof input === 'string' ? input : (input.url ?? String(input)), ORIGIN);
		if (url.pathname === '/api/articles') {
			return answer(list.map(({ body: _body, ...rest }) => rest));
		}
		const article = url.pathname.match(/^\/api\/articles\/(\d+)$/);
		if (article) {
			const found = list.find((item) => item.id === Number(article[1]));
			return found ? answer(found) : answer({ error: 'not found' }, 404);
		}
		const articleComments = url.pathname.match(/^\/api\/articles\/(\d+)\/comments$/);
		if (articleComments) {
			return answer(comments(Number(articleComments[1])));
		}
		return answer({ error: 'not found' }, 404);
	};
}

const template = () => FS.readFileSync(Path.join(DIRECTORY, 'template.html'), 'utf8');
const options = (path) => ({
	url: ORIGIN + path,
	bootstraps: [
		async () => (await load('state')).bootstrapState(),
		async () => (await load('router')).bootstrapRouter(),
		async () => (await load('fetch')).bootstrapFetch()
	],
	resolveModule: (url) =>
		url.origin === ORIGIN && url.pathname === '/state.js' ? Path.join(DIRECTORY, 'state.js') : null,
	timeoutMs: 10000
});

export const NEWS_SUBJECTS = [
	{
		id: 'news-home',
		title: 'examples/ssr-news, the home page (the list of articles; N articles)',
		sizes: [5, 100],
		build: template,
		options: options('/'),
		fetchFn: newsFetch,
		check: (out, n) => out.includes(`Article ${n}<`)
	},
	{
		id: 'news-article',
		title: 'examples/ssr-news, an article (its body and four comments)',
		sizes: [5],
		build: template,
		options: options('/articles/1'),
		fetchFn: newsFetch,
		check: (out) => out.includes('The body of article 1') && out.includes('Comment 3 on article 1.')
	}
];
