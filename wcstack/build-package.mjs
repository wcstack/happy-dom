/* eslint-disable no-console */

/**
 * Builds the @wcstack/happy-dom package from packages/happy-dom and packs it.
 *
 * It writes the name, the version, the links and the README of the package (package.json and
 * README.md of packages/happy-dom). The version must be the upstream version in
 * wcstack/upstream.json followed by "-wcs.<n>".
 *
 * It then deletes packages/happy-dom/lib, compiles everything with tsc and writes lib/version.js.
 * It does not run happy-dom's "compile" script, which downloads the public suffix list and
 * Chromium's CSS properties and rewrites src/ with them: the package must differ from the upstream
 * release only in this branch's commits (see check-package.mjs).
 *
 * Last, it packs the package into <out dir> and prints the path of the tarball.
 *
 * It changes the working tree, so run it in a checkout made for it (CI does). On Windows, check out
 * with LF line endings (core.autocrlf=false), or check-package.mjs finds every file different.
 *
 * Usage: node wcstack/build-package.mjs <version> <out dir>
 */

import { execFileSync } from 'node:child_process';
import FS from 'node:fs';
import { createRequire } from 'node:module';
import Path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = Path.resolve(Path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_DIRECTORY = Path.join(ROOT, 'packages', 'happy-dom');
const UPSTREAM = JSON.parse(FS.readFileSync(Path.join(ROOT, 'wcstack', 'upstream.json'), 'utf8'));
const REPOSITORY = 'https://github.com/wcstack/happy-dom';

const [version, outDirectory] = process.argv.slice(2);

if (!version || !outDirectory) {
	console.error('Usage: node wcstack/build-package.mjs <version> <out dir>');
	process.exit(1);
}

const match = /^(\d+\.\d+\.\d+)-wcs\.(\d+)$/.exec(version);

if (!match || match[1] !== UPSTREAM.version) {
	console.error(
		`The version must be ${UPSTREAM.version}-wcs.<n> (the upstream version in wcstack/upstream.json), not "${version}".`
	);
	process.exit(1);
}

const manifestPath = Path.join(PACKAGE_DIRECTORY, 'package.json');
const manifest = JSON.parse(FS.readFileSync(manifestPath, 'utf8'));

if (manifest.name !== UPSTREAM.package) {
	console.error(`${manifestPath} is already changed (its name is "${manifest.name}").`);
	process.exit(1);
}

manifest.name = '@wcstack/happy-dom';
manifest.version = version;
manifest.description = `happy-dom ${UPSTREAM.version} with the fixes of wcstack. ${manifest.description}`;
manifest.homepage = `${REPOSITORY}/blob/wcs/v${UPSTREAM.version}/wcstack/README.md`;
// npm's Trusted Publishing requires the URL to match the repository that publishes.
manifest.repository = {
	type: 'git',
	url: `${REPOSITORY}.git`,
	directory: 'packages/happy-dom'
};
manifest.bugs = { url: 'https://github.com/wcstack/wcstack/issues' };
FS.writeFileSync(manifestPath, JSON.stringify(manifest, null, '\t') + '\n');
FS.copyFileSync(Path.join(ROOT, 'wcstack', 'README.md'), Path.join(PACKAGE_DIRECTORY, 'README.md'));

const require = createRequire(manifestPath);

// The tsconfig is incremental: with its build info left from an earlier build, tsc would not write
// the files deleted with lib. --force builds everything.
FS.rmSync(Path.join(PACKAGE_DIRECTORY, 'lib'), { recursive: true, force: true });
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--build', '--force'], {
	cwd: PACKAGE_DIRECTORY,
	stdio: 'inherit'
});
execFileSync(process.execPath, [Path.join(PACKAGE_DIRECTORY, 'bin', 'build-version-file.cjs')], {
	cwd: PACKAGE_DIRECTORY,
	stdio: 'inherit'
});

const destination = Path.resolve(outDirectory);
const isWindows = process.platform === 'win32';

FS.mkdirSync(destination, { recursive: true });

// Node starts npm.cmd only through a shell on Windows, which then needs the path quoted.
const output = execFileSync(
	isWindows ? 'npm.cmd' : 'npm',
	['pack', '--json', '--pack-destination', isWindows ? `"${destination}"` : destination],
	{ cwd: PACKAGE_DIRECTORY, encoding: 'utf8', shell: isWindows }
);
// npm 12 returns an object with the package names as keys, earlier versions an array.
const [{ filename }] = Object.values(JSON.parse(output));

console.log(Path.join(destination, filename));
