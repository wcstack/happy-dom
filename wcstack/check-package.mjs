/* eslint-disable no-console */

/**
 * Compares a packed @wcstack/happy-dom with the upstream release it is based on
 * (wcstack/upstream.json), file by file, and fails when a file differs that this branch's commits
 * do not explain.
 *
 * build-package.mjs writes three files that may differ: README.md, lib/version.js and package.json.
 * In package.json, only the name, the version, the description and the links may change; the
 * dependencies and the entry points may not.
 *
 * A file of packages/happy-dom/src that this branch changes since the upstream commit may differ,
 * and so may its outputs in lib (.js, .js.map, .d.ts, .d.ts.map).
 *
 * Every other file must be the same byte for byte, LICENSE included. The checkout must have the
 * upstream commit (CI checks out with fetch-depth 0).
 *
 * Usage: node wcstack/check-package.mjs <tarball>
 */

import { execFileSync } from 'node:child_process';
import FS from 'node:fs';
import OS from 'node:os';
import Path from 'node:path';
import { fileURLToPath } from 'node:url';
import Zlib from 'node:zlib';

const ROOT = Path.resolve(Path.dirname(fileURLToPath(import.meta.url)), '..');
const UPSTREAM = JSON.parse(FS.readFileSync(Path.join(ROOT, 'wcstack', 'upstream.json'), 'utf8'));
const WRITTEN = ['README.md', 'lib/version.js', 'package.json'];
const MANIFEST_KEYS_WRITTEN = ['name', 'version', 'description', 'homepage', 'repository', 'bugs'];
const isWindows = process.platform === 'win32';

const [tarball] = process.argv.slice(2);

if (!tarball) {
	console.error('Usage: node wcstack/check-package.mjs <tarball>');
	process.exit(1);
}

/**
 * Returns a NUL-terminated string from a tar header.
 *
 * @param {Buffer} buffer Buffer.
 * @param {number} start Start.
 * @param {number} length Length.
 * @returns {string} Text.
 */
function readString(buffer, start, length) {
	const field = buffer.subarray(start, start + length);
	const end = field.indexOf(0);
	return field.subarray(0, end === -1 ? field.length : end).toString('utf8');
}

/**
 * Reads the files of a gzipped tarball made by npm pack, by their paths in the package.
 *
 * @param {string} file Tarball.
 * @returns {Map<string, Buffer>} Files.
 */
function readTarball(file) {
	const data = Zlib.gunzipSync(FS.readFileSync(file));
	const files = new Map();
	let offset = 0;
	let nextPath = null;

	while (offset + 512 <= data.length) {
		const header = data.subarray(offset, offset + 512);

		if (header.every((byte) => byte === 0)) {
			break;
		}

		const size = parseInt(readString(header, 124, 12).trim() || '0', 8);
		const type = String.fromCharCode(header[156]);
		const body = data.subarray(offset + 512, offset + 512 + size);

		offset += 512 + Math.ceil(size / 512) * 512;

		if (type === 'x') {
			// A pax header: "<length> <key>=<value>\n" records, of which only the path matters here.
			const records = body.toString('utf8');
			let position = 0;
			while (position < records.length) {
				const space = records.indexOf(' ', position);
				const length = parseInt(records.slice(position, space), 10);
				const record = records.slice(space + 1, position + length - 1);
				if (record.startsWith('path=')) {
					nextPath = record.slice(5);
				}
				position += length;
			}
		} else if (type === 'L') {
			nextPath = readString(body, 0, body.length);
		} else if (type === '0' || type === '\0') {
			const name = readString(header, 0, 100);
			const prefix = readString(header, 345, 155);
			const path = nextPath || (prefix ? `${prefix}/${name}` : name);
			files.set(path.replace(/^package\//, ''), Buffer.from(body));
			nextPath = null;
		} else {
			nextPath = null;
		}
	}

	return files;
}

/**
 * Returns JSON with the keys of every object sorted, to compare two manifests.
 *
 * @param {unknown} value Value.
 * @returns {string} JSON.
 */
function stableStringify(value) {
	if (Array.isArray(value)) {
		return `[${value.map(stableStringify).join(',')}]`;
	}
	if (value && typeof value === 'object') {
		return `{${Object.keys(value)
			.sort()
			.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
			.join(',')}}`;
	}
	return JSON.stringify(value);
}

const work = FS.mkdtempSync(Path.join(OS.tmpdir(), 'wcstack-check-package-'));
const packOutput = execFileSync(
	isWindows ? 'npm.cmd' : 'npm',
	[
		'pack',
		`${UPSTREAM.package}@${UPSTREAM.version}`,
		'--json',
		'--pack-destination',
		isWindows ? `"${work}"` : work
	],
	{ cwd: work, encoding: 'utf8', shell: isWindows }
);
// npm 12 returns an object with the package names as keys, earlier versions an array.
const [{ filename: upstreamTarball }] = Object.values(JSON.parse(packOutput));
const upstreamFiles = readTarball(Path.join(work, upstreamTarball));
const files = readTarball(Path.resolve(tarball));

const changedSources = execFileSync(
	'git',
	['diff', '--name-only', UPSTREAM.commit, 'HEAD', '--', 'packages/happy-dom/src'],
	{ cwd: ROOT, encoding: 'utf8' }
)
	.split('\n')
	.filter(Boolean)
	.map((path) => path.replace(/^packages\/happy-dom\//, ''));
const explained = new Set(WRITTEN);

for (const source of changedSources) {
	explained.add(source);
	const output = source.replace(/^src\//, 'lib/').replace(/\.ts$/, '');
	for (const extension of ['.js', '.js.map', '.d.ts', '.d.ts.map']) {
		explained.add(output + extension);
	}
}

const expected = [];
const unexpected = [];
const paths = [...new Set([...files.keys(), ...upstreamFiles.keys()])].sort();

for (const path of paths) {
	const ours = files.get(path);
	const theirs = upstreamFiles.get(path);
	let difference = null;

	if (!ours) {
		difference = `only in ${UPSTREAM.package}@${UPSTREAM.version}`;
	} else if (!theirs) {
		difference = 'only in this package';
	} else if (!ours.equals(theirs)) {
		difference = 'differs';
	}

	if (difference) {
		(explained.has(path) ? expected : unexpected).push(`${path} (${difference})`);
	}
}

const manifest = JSON.parse(files.get('package.json').toString('utf8'));
const upstreamManifest = JSON.parse(upstreamFiles.get('package.json').toString('utf8'));

for (const key of MANIFEST_KEYS_WRITTEN) {
	delete manifest[key];
	delete upstreamManifest[key];
}

if (stableStringify(manifest) !== stableStringify(upstreamManifest)) {
	unexpected.push(`package.json (a field other than ${MANIFEST_KEYS_WRITTEN.join(', ')} differs)`);
}

FS.rmSync(work, { recursive: true, force: true });

const base = `${UPSTREAM.package}@${UPSTREAM.version}`;
const since = UPSTREAM.commit.slice(0, 8);

console.log(`Compared ${paths.length} files with ${base}.`);
console.log(`This branch changes ${changedSources.length} files of src since ${since}.`);
console.log(`\nDiffer as this branch explains (${expected.length}):`);
for (const line of expected) {
	console.log(`  ${line}`);
}
console.log(`\nDiffer without an explanation (${unexpected.length}):`);
for (const line of unexpected) {
	console.log(`  ${line}`);
}

if (unexpected.length) {
	process.exit(1);
}
