# @wcstack/happy-dom

[happy-dom](https://github.com/capricorn86/happy-dom) with performance fixes and a fix of `<select>`, for server-side rendering with [@wcstack/server](https://github.com/wcstack/wcstack/tree/main/packages/server).

This is a fork. Each version is an upstream release with a few patches on top: `21.0.4-wcs.1` is happy-dom 21.0.4 with the performance fixes below, and `21.0.4-wcs.2` adds the fix of `<select>`. The API is happy-dom's; see [its documentation](https://github.com/capricorn86/happy-dom/wiki).

The patches are meant to go upstream. The fork drops each one that upstream takes, and ends when upstream has them all.

## Installing

```bash
npm install @wcstack/happy-dom@21.0.4-wcs.2
```

```js
import { Window } from '@wcstack/happy-dom';
```

The versions are prereleases in semver's terms (`21.0.4-wcs.1` sorts before `21.0.4`), so a range such as `^21.0.4-wcs.1` does not reach `21.0.5-wcs.1`. Depend on an exact version.

## What differs from happy-dom 21.0.4

### Performance

| Fix | happy-dom 21.0.4 | This package |
| --- | --- | --- |
| `querySelectorAll()` collects its matches in one array instead of concatenating them for each child | `querySelectorAll('*')` over a `<ul>` of 30,000 `<li><span></span></li>`: 8.3 s | 43 ms |
| A child's position is looked up near the last one found instead of from the first child | walking 30,000 children with `nextSibling`: 127 ms; removing them from the last one: 359 ms | 2.0 ms; 49 ms |
| The query cache of a node and the listener maps of an event target are allocated on first use | a text node: 2,513 bytes; an `<li>` with two attributes: 9,059 bytes | 329 bytes; 2,507 bytes |
| An inserted `DocumentFragment` is emptied in one step instead of one child at a time | inserting a fragment of 30,000 rows: 3.2 to 3.8 s (with the fixes above) | 0.56 to 0.75 s |
| A window's V8 context is created when it is needed instead of in the constructor | `new Window({ url })`: 1.19 ms | 0.36 ms |
| A window is given its methods, its accessors and its own classes with less work, and its `Permissions` no longer creates a `TypeError` that it never threw | `new Window({ url })` with the fix above: 0.36 ms | 0.20 ms |

Rendering with @wcstack/server, measured against happy-dom 21.0.4 with the two alternating in one process: a list of 10,000 rows renders about 10 times as fast, a list of 1,000 rows 1.9 times, the server's example app 1.9 times with 1,000 users and 1.35 times with 10, and a minimal page 1.6 times. The server and @wcstack/state had the cleanup fixes of [wcstack/wcstack#854](https://github.com/wcstack/wcstack/pull/854); without them, each render leaves more on the heap with happy-dom 21.0.4 than with this package, and the difference is larger (a list of 1,000 rows 2.2 times). On the 23 pages and sizes measured, the HTML was byte for byte the same.

What a page can observe:

- A `MutationObserver` on an inserted `DocumentFragment` receives one record with all the removed nodes instead of one record per child, as in browsers. The fragment is already empty when the `connectedCallback()` of the first inserted node runs.
- Until a window's V8 context is created, 55 of the window's globals (`Array`, `Error`, `eval`, `Function`, ...) are accessors rather than data properties. Reading one, or running code in the window, creates the context; the values are the same as before.

### `<select>` (from `21.0.4-wcs.2`)

A `<select>` has the same option selected as in browsers after it is parsed or copied, and after options are added to it or removed from it.

| Case | happy-dom 21.0.4 | This package |
| --- | --- | --- |
| `<option>A<option>B<option selected>C<option>D` is parsed | B is selected, `selectedIndex` is 1 | C is selected, `selectedIndex` is 2 |
| `<option>A<option selected>B<option selected>C` is parsed | B is selected | C is selected: the last option with `selected` |
| `cloneNode(true)` of a `<select>` | `selectedIndex` is -1; no option is selected when none has `selected`; selecting an option leaves the others selected | the clone has the option selected that its markup selects |
| An option with `selected` is appended to `<option>A<option>B` | B is selected | the appended option is selected |
| An option is inserted or removed before the selected option | `selectedIndex` stays as it was | `selectedIndex` is the new position |
| The `<select>` is moved to another parent after `selectedIndex = -1` | the first option is selected again | no option is selected |
| `<select multiple size="1">` with no `selected` is parsed | the first option is selected | no option is selected |

Chromium, Firefox and WebKit agree with each other on 120 cases of parsing, copying and changing a `<select>`. This package gives their answer in 111 of them, happy-dom 21.0.4 in 42. The other 9 are outside this fix: `add()` and `remove(index)` of the `<select>`, the setter of `options.length`, `defaultSelected`, a change of `multiple`, `size="0"`, `selectedOptions` after the selection changes, and `value` when two options have the same value.

The fix changes what a script reads from a `<select>`, not the HTML that @wcstack/server renders: the 23 pages above and 24 more pages with a `<select>` come out the same as with happy-dom 21.0.4.

### The package

The package also carries the public suffix list that happy-dom 21.0.4 was published with: upstream's release regenerates it, and the file at the `v21.0.4` tag lacks two entries. Before a release, CI compares the package with happy-dom 21.0.4 on npm file by file. Only the files these patches change may differ, plus the version file and the package's name, version, description, links and README.

CI also renders wcstack's benchmark pages (`wcstack/bench/`) with @wcstack/server on both: the HTML must be byte for byte the same, and the renders must stay faster than with happy-dom 21.0.4, alternating between the two in one process. It runs the tests of @wcstack/server and @wcstack/state on the package as well.

## Upstream

- [capricorn86/happy-dom#2047](https://github.com/capricorn86/happy-dom/pull/2047) makes a change like the first fix, and [capricorn86/happy-dom#2271](https://github.com/capricorn86/happy-dom/pull/2271) one like the third.
- The others are to be reported upstream. Two of them are bugs: the constructor of `Permissions` creates a `TypeError` that it does not throw, for every window, and a `<select>` has the wrong option selected in the cases above.

## Repository

- `master` follows upstream's `master`.
- `wcs/v<version>` has the patches on top of the upstream release `v<version>`. `wcstack/` holds the build and the checks; `.github/workflows/wcstack-ci.yml` and `wcstack-release.yml` run them.
- A tag `v<version>-wcs.<n>` on that branch publishes `@wcstack/happy-dom@<version>-wcs.<n>` to npm, after the checks pass.

For a new upstream release `v<new>`: create `wcs/v<new>` from that tag, cherry-pick the patches upstream has not taken, update `wcstack/upstream.json`, and tag once CI passes.

## License

MIT, as happy-dom: copyright (c) David Ortner, see [LICENSE](https://github.com/wcstack/happy-dom/blob/wcs/v21.0.4/LICENSE). The patches are under the same license.
