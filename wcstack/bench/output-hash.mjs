/* eslint-disable no-console */
/* global globalThis */

// Renders every subject with the @wcstack/server of the wcstack checkout (WCSTACK_DIR) and records a
// digest of each output, to check that this package renders the same HTML as the happy-dom release
// it is based on.
//
//   node wcstack/bench/output-hash.mjs --out <file.json>
//   node wcstack/bench/output-hash.mjs --diff <a.json> <b.json>
//
// Run it once with each happy-dom installed in the server's node_modules, then diff the two files. The
// server imports it as happy-dom or as @wcstack/happy-dom: install it under both names. The file says
// which package the server imported, and the diff of two runs on the same one fails.
// Each page is rendered twice, and the two outputs must be the same: an output carries no time or
// random value of its own.

import Crypto from 'node:crypto';
import FS from 'node:fs';
import Path from 'node:path';
import { SUBJECTS, WCSTACK, fileUrl, stubFetch } from './subjects.mjs';
import { NEWS_SUBJECTS } from './ssr-news.mjs';

const args = process.argv.slice(2);

if (args[0] === '--diff') {
	const [a, b] = [args[1], args[2]].map((file) => JSON.parse(FS.readFileSync(file, 'utf8')));
	let differ = 0;
	console.log(`${a.happyDom} / ${b.happyDom}`);
	if (a.happyDom === b.happyDom) {
		console.error('Both files were rendered with the same package: there is nothing to compare.');
		process.exit(1);
	}
	for (const [key, digest] of Object.entries(a.outputs)) {
		const other = b.outputs[key];
		const same = other?.sha256 === digest.sha256;
		if (!same) {
			differ++;
		}
		console.log(
			`${same ? 'same  ' : 'DIFFER'} ${key.padEnd(18)} ${digest.bytes} B${same ? '' : ` / ${other?.bytes ?? '-'} B`}`
		);
	}
	console.log(
		differ
			? `${differ} outputs differ`
			: `all ${Object.keys(a.outputs).length} outputs are the same`
	);
	process.exit(differ ? 1 : 0);
}

const outIndex = args.indexOf('--out');
const outFile = outIndex >= 0 ? args[outIndex + 1] : null;

if (!outFile) {
	console.error(
		'Usage: node wcstack/bench/output-hash.mjs --out <file.json> | --diff <a.json> <b.json>'
	);
	process.exit(2);
}

const server = Path.join(WCSTACK, 'packages/server');
const { renderToString } = await import(fileUrl(server, 'dist/index.esm.js'));
const imported = /(from|import\()\s*['"]@wcstack\/happy-dom['"]/.test(
	FS.readFileSync(Path.join(server, 'dist/index.esm.js'), 'utf8')
)
	? '@wcstack/happy-dom'
	: 'happy-dom';
const happyDomManifest = JSON.parse(
	FS.readFileSync(Path.join(server, 'node_modules', imported, 'package.json'), 'utf8')
);
const outputs = {};

for (const subject of [...SUBJECTS, ...NEWS_SUBJECTS]) {
	for (const n of subject.sizes) {
		const realFetch = globalThis.fetch;
		if (subject.fetchFn) {
			globalThis.fetch = subject.fetchFn(n);
		} else {
			stubFetch(subject.fetch ? subject.fetch(n) : null);
		}
		const html = subject.build(n);
		const first = await renderToString(html, subject.options);
		const second = await renderToString(html, subject.options);
		if (subject.fetchFn) {
			globalThis.fetch = realFetch;
		} else {
			stubFetch(null);
		}
		if (first !== second) {
			throw new Error(`${subject.id}:${n}: two renders of the page differ`);
		}
		if (!subject.check(first, n)) {
			throw new Error(`${subject.id}:${n}: the output failed its check`);
		}
		const key = `${subject.id}:${n}`;
		outputs[key] = {
			bytes: Buffer.byteLength(first),
			sha256: Crypto.createHash('sha256').update(first).digest('hex')
		};
		console.error(`${key} ${outputs[key].bytes} B`);
	}
}

FS.writeFileSync(
	outFile,
	JSON.stringify(
		{ happyDom: `${happyDomManifest.name}@${happyDomManifest.version}`, outputs },
		null,
		'\t'
	) + '\n'
);
console.error(`wrote ${outFile}`);
