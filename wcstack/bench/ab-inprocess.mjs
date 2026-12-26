/* eslint-disable no-console */
/* global globalThis */

// Compares the render time of two happy-dom builds in one process, with the @wcstack/server of the
// wcstack checkout (WCSTACK_DIR): renders alternate between them, so a change in the machine's speed
// falls on both alike. Each build renders in a worker thread of its own (two builds cannot share a
// realm: @wcstack/state's classes extend the HTMLElement of the window installed when its module
// was evaluated).
//
//   node wcstack/bench/ab-inprocess.mjs <lib dir A> <lib dir B> [--only id:n,...]
//        [--rounds 20] [--block 5] [--warmup 20] [--expect id:n=speedup,...] [--max-old-mb N]
//
// A lib dir is the lib directory of a happy-dom package. Each build gets a copy of the server's dist
// in packages/server/node_modules/.wcs-ab/<name>, whose node_modules holds that lib as happy-dom and
// as @wcstack/happy-dom, the two names a server imports it by: the copy imports its own and finds the
// rest (happy-dom's dependencies, @wcstack/state) in the server's node_modules. For each page:
// `warmup` renders with each build, then `rounds` rounds of `block` renders with A and `block` with B
// (B first in odd rounds). It prints the median render of each build, A's median over B's (the
// speed-up of B), and in how many rounds B was faster.
//
// --expect fails the run when a page's speed-up is below the one given. --max-old-mb sets the heap
// limit of the workers. With GITHUB_STEP_SUMMARY set, the table is appended to that file too.

import FS from 'node:fs';
import Path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SUBJECTS, WCSTACK, stubFetch } from './subjects.mjs';
import { NEWS_SUBJECTS } from './ssr-news.mjs';

const ALL_SUBJECTS = new Map(
	[...SUBJECTS, ...NEWS_SUBJECTS].map((subject) => [subject.id, subject])
);

if (!isMainThread) {
	const server = await import(workerData.server);
	parentPort.on('message', async ({ id, n, count }) => {
		const subject = ALL_SUBJECTS.get(id);
		const html = subject.build(n);
		const realFetch = globalThis.fetch;
		if (subject.fetchFn) {
			globalThis.fetch = subject.fetchFn(n);
		} else {
			stubFetch(subject.fetch ? subject.fetch(n) : null);
		}
		const times = [];
		for (let i = 0; i < count; i++) {
			const start = performance.now();
			const out = await server.renderToString(html, subject.options);
			times.push(performance.now() - start);
			if (!subject.check(out, n)) {
				throw new Error(`${id}:${n}: the output failed its check`);
			}
		}
		if (subject.fetchFn) {
			globalThis.fetch = realFetch;
		} else {
			stubFetch(null);
		}
		parentPort.postMessage(times);
	});
} else {
	await main();
}

async function main() {
	const args = process.argv.slice(2);
	const option = (name, fallback) => {
		const index = args.indexOf(name);
		return index >= 0 ? args[index + 1] : fallback;
	};
	const [dirA, dirB] = args.filter(
		(arg, index) => !arg.startsWith('--') && !args[index - 1]?.startsWith('--')
	);
	if (!dirA || !dirB) {
		console.error(
			'Usage: node wcstack/bench/ab-inprocess.mjs <lib dir A> <lib dir B> [--only id:n,...] [--rounds N] [--block N] [--warmup N] [--expect id:n=speedup,...] [--max-old-mb N]'
		);
		process.exit(2);
	}
	const rounds = Number(option('--rounds', '20'));
	const block = Number(option('--block', '5'));
	const warmup = Number(option('--warmup', '20'));
	const only = option(
		'--only',
		'min:1,bindings:1000,list:1000,nested:1024,table:1000,example-ssr:100,news-home:5'
	);
	const expectations = new Map(
		(option('--expect', '') || '')
			.split(',')
			.filter(Boolean)
			.map((item) => {
				const [page, speedup] = item.split('=');
				return [page, Number(speedup)];
			})
	);
	const maxOldMb = option('--max-old-mb', null);
	const server = Path.join(WCSTACK, 'packages/server');

	// A copy of the server's dist that imports `libDirectory` as its happy-dom, in a worker of its own.
	const install = (name, libDirectory) => {
		const directory = Path.join(server, 'node_modules/.wcs-ab', name);
		FS.rmSync(directory, { recursive: true, force: true });
		for (const packageName of ['happy-dom', '@wcstack/happy-dom']) {
			const happyDom = Path.join(directory, 'node_modules', packageName);
			FS.mkdirSync(happyDom, { recursive: true });
			FS.writeFileSync(
				Path.join(happyDom, 'package.json'),
				JSON.stringify({ name: packageName, type: 'module', main: 'lib/index.js' })
			);
			FS.cpSync(Path.resolve(libDirectory), Path.join(happyDom, 'lib'), { recursive: true });
		}
		FS.cpSync(Path.join(server, 'dist/index.esm.js'), Path.join(directory, 'index.esm.js'));
		const worker = new Worker(fileURLToPath(import.meta.url), {
			workerData: { server: pathToFileURL(Path.join(directory, 'index.esm.js')).href },
			resourceLimits: maxOldMb ? { maxOldGenerationSizeMb: Number(maxOldMb) } : undefined
		});
		worker.unref();
		return (id, n, count) =>
			new Promise((resolve, reject) => {
				const onError = (error) => reject(error);
				worker.once('error', onError);
				worker.once('message', (times) => {
					worker.off('error', onError);
					resolve(times);
				});
				worker.postMessage({ id, n, count });
			});
	};

	for (const directory of [dirA, dirB]) {
		if (!FS.existsSync(Path.join(Path.resolve(directory), 'index.js'))) {
			throw new Error(
				`${directory} has no index.js: give the lib directory of a happy-dom package`
			);
		}
	}
	const renders = { A: install('a', dirA), B: install('b', dirB) };
	const median = (values) => {
		const sorted = [...values].sort((x, y) => x - y);
		const middle = sorted.length / 2;
		return sorted.length % 2
			? sorted[Math.floor(middle)]
			: (sorted[middle - 1] + sorted[middle]) / 2;
	};
	const format = (ms) => (ms < 10 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : ms.toFixed(0));
	const lines = [
		`A: ${Path.resolve(dirA)}`,
		`B: ${Path.resolve(dirB)}`,
		`rounds ${rounds} × block ${block}, warm-up ${warmup}`,
		'',
		'| Page | N | A (median) | B (median) | Speed-up A / B | Rounds B was faster | Expected |',
		'| --- | --- | --- | --- | --- | --- | --- |'
	];
	const failures = [];
	for (const line of lines) {
		console.log(line);
	}

	for (const spec of only.split(',')) {
		const [id, nText] = spec.split(':');
		if (!ALL_SUBJECTS.has(id)) {
			throw new Error(`No subject ${id}`);
		}
		const n = Number(nText);
		await renders.A(id, n, warmup);
		await renders.B(id, n, warmup);
		const all = { A: [], B: [] };
		let bFaster = 0;
		for (let round = 0; round < rounds; round++) {
			const times = {};
			for (const which of round % 2 ? ['B', 'A'] : ['A', 'B']) {
				times[which] = await renders[which](id, n, block);
			}
			all.A.push(...times.A);
			all.B.push(...times.B);
			if (median(times.B) < median(times.A)) {
				bFaster++;
			}
		}
		const speedup = median(all.A) / median(all.B);
		const expected = expectations.get(spec);
		const met = expected === undefined || speedup >= expected;
		if (!met) {
			failures.push(`${spec}: ${speedup.toFixed(2)} < ${expected}`);
		}
		const line = `| ${id} | ${n} | ${format(median(all.A))} ms | ${format(median(all.B))} ms | **${speedup.toFixed(2)}** | ${bFaster} / ${rounds} | ${expected === undefined ? '-' : `≥ ${expected}${met ? '' : ' (not met)'}`} |`;
		lines.push(line);
		console.log(line);
	}

	if (process.env.GITHUB_STEP_SUMMARY) {
		FS.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n\n');
	}
	if (failures.length) {
		console.error(`\nSpeed-ups below the expected ones: ${failures.join('; ')}`);
		process.exit(1);
	}
}
