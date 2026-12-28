# @wcstack/happy-dom

[happy-dom](https://github.com/capricorn86/happy-dom) with performance fixes, and fixes of `<select>`, of `<template>` in a table, of `<textarea>` and of HTML in an `<svg>`, for server-side rendering with [@wcstack/server](https://github.com/wcstack/wcstack/tree/main/packages/server).

This is a fork. Each version is an upstream release with a few patches on top: `21.0.4-wcs.1` is happy-dom 21.0.4 with the performance fixes below, `21.0.4-wcs.2` adds the fix of `<select>`, `21.0.4-wcs.3` the fix of `<template>` in a table, `21.0.4-wcs.4` two more performance fixes, of `<select>` and of `querySelectorAll()`, and `21.0.4-wcs.5` repairs `GlobalWindow`, which `21.0.4-wcs.4` broke for `GlobalRegistrator` ([below](#performance)). `21.0.4-wcs.6` adds the [fixes of form values and of HTML in an `<svg>`](#form-values-and-html-in-an-svg-from-2104-wcs6). `21.0.4-wcs.4` is the first version on npm; the three before it were not published. The API is happy-dom's; see [its documentation](https://github.com/capricorn86/happy-dom/wiki).

The patches are meant to go upstream. The fork drops each one that upstream takes, and ends when upstream has them all.

## Installing

```bash
npm install @wcstack/happy-dom@21.0.4-wcs.6
```

```js
import { Window } from '@wcstack/happy-dom';
```

The versions are prereleases in semver's terms (`21.0.4-wcs.6` sorts before `21.0.4`), so a range such as `^21.0.4-wcs.6` does not reach `21.0.5-wcs.1`. Depend on an exact version.

@wcstack/server depends on the package since 5.1 and installs it: a project that only renders pages does not have to.

To run tests on it — vitest's `environment: "happy-dom"`, [@wcstack/testing](https://github.com/wcstack/wcstack/tree/main/packages/testing)'s `installDom()` — install it under the name they import:

```bash
npm install -D happy-dom@npm:@wcstack/happy-dom@21.0.4-wcs.6
```

npm refuses it beside @wcstack/testing 5.1 or earlier (`ERESOLVE`), whose range for `happy-dom` takes no prerelease.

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
| A `<select>` walks its descendants for its options when one is added or removed, instead of querying them, which left an entry of a cache on each element (from `21.0.4-wcs.4`) | parsing a `<select>` of 1,000 options: 120 ms, and the `<select>` keeps 19.6 MB | 30 ms; 2.6 MB |
| `querySelectorAll()` with one compound selector, such as `*` or `[data-wcs]`, keeps the matches in the order it finds them instead of sorting them by their position in the document (from `21.0.4-wcs.4`) | `querySelectorAll('*')` over the `<ul>` of the first row, with the fixes above: 29 to 37 ms | 13 to 14 ms |

Rendering with @wcstack/server, measured against happy-dom 21.0.4 with the two alternating in one process: a list of 10,000 rows renders about 10 times as fast, a list of 1,000 rows 2.1 times, a table of 1,000 rows 2.0 times, the server's example app 1.9 times with 1,000 users and 1.25 times with 10, and a minimal page 1.5 times. A page with a `<select>` of 250 options renders 2.5 to 2.7 times as fast, and one of 50 options 1.5 times (from `21.0.4-wcs.4`). The server and @wcstack/state had the cleanup fixes of [wcstack/wcstack#854](https://github.com/wcstack/wcstack/pull/854); without them, each render leaves more on the heap with happy-dom 21.0.4 than with this package, and the difference is larger (a list of 1,000 rows 2.2 times). On the 23 pages and sizes measured, and 6 pages with a `<select>` of 50 to 1,000 options, the HTML was byte for byte the same.

What a page can observe:

- With a selector of one compound selector, such as `li` or `[data-wcs]`, `querySelectorAll()` returns every match under an element with more than 65,536 children. happy-dom 21.0.4 dropped the matches past the 65,536th child, as it numbered the children with one UTF-16 code unit to sort the matches; so does this package for a selector with a combinator or a comma.
- A `MutationObserver` on an inserted `DocumentFragment` receives one record with all the removed nodes instead of one record per child, as in browsers. The fragment is already empty when the `connectedCallback()` of the first inserted node runs.
- Until a window's V8 context is created, 55 of the window's globals (`Array`, `Error`, `eval`, `Function`, ...) are accessors rather than data properties. Reading one, or running code in the window, creates the context; the values are the same as before. A `GlobalWindow` has no context and no such accessors: its properties are the same as with happy-dom 21.0.4. In `21.0.4-wcs.4` it had accessors for `Reflect`, `GLOBAL` and `root`; `GlobalRegistrator` copied them to `globalThis`, and `Reflect` threw `this[PropertySymbol.ensureVMContext] is not a function` there.
- A subclass that overrides `[PropertySymbol.setupVMContext]()`, as @wcstack/server does, has it called at that point too, instead of in the constructor. It is called once, and what it assigns does not replace a value the window had before, such as its own `AbortController` and `AbortSignal`: the window ends up with the same values as with happy-dom 21.0.4.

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

Chromium, Firefox and WebKit agree with each other on 120 cases of parsing, copying and changing a `<select>`. This package gives their answer in 111 of them, happy-dom 21.0.4 in 42. The other 9 are outside this fix: `add()` and `remove(index)` of the `<select>`, the setter of `options.length`, `defaultSelected`, a change of `multiple`, `size="0"`, `selectedOptions` after the selection changes, and `value` when two options have the same value (fixed in `21.0.4-wcs.6`, below).

The fix changes what a script reads from a `<select>`, not the HTML that @wcstack/server renders: the 23 pages above and 24 more pages with a `<select>` come out the same as with happy-dom 21.0.4.

### `<template>` in a table (from `21.0.4-wcs.3`)

The parser leaves a `<template>` where it is written in a table, and keeps the rows and cells that are written in a `<template>`, as browsers do.

| Case | happy-dom 21.0.4 | This package |
| --- | --- | --- |
| `<table><tbody><template><tr><td>x</td></tr></template></tbody></table>` is parsed | the template is moved in front of the table and is empty, and its row is a row of the table: `<template></template><table><tbody><tr><td>x</td></tr></tbody></table>` | as it is written: the template is in the `<tbody>`, and the row is in its content |
| A `<template>` in `<table>`, `<thead>`, `<tfoot>`, `<tr>` or `<colgroup>` is parsed | the same: it is moved in front of the table and is empty | as it is written |
| `<div><template><tr><td>x</td></tr></template></div>` is parsed | the row and the cell are dropped: `<template>x</template>` | as it is written |
| `<template><div>a</div><tr><td>b</td></tr></template>` is parsed | `<template><div>a</div>b</template>` | the same, as in browsers: after a `<div>`, a row is not read in a template |

The first element in a `<template>` decides what the rest of it is read as, as in the HTML standard: after a `<tr>` it is the content of a `<tbody>`, after a `<td>` or a `<th>` that of a `<tr>`, after a `<col>` that of a `<colgroup>`, and after a `<caption>`, a `<colgroup>`, a `<thead>`, a `<tbody>` or a `<tfoot>` that of a `<table>`, where a `<tr>` gets its `<tbody>`. After any other element, the elements of a table are dropped, as they were. Text, comments, and elements such as `<script>`, `<style>`, `<link>`, `<meta>` and `<template>` decide nothing.

Chromium, Firefox and WebKit agree with each other on 199 of 205 cases: a `<template>` in a table, the elements of a table in a `<template>`, and the markup next to them that this fix must leave alone. This package gives the answer of a browser in 161 of the 205, happy-dom 21.0.4 in 42, and all of those 42 are among the 161. The other 44 are outside this fix: a `<script>` or a `<style>` in a table is still moved in front of it, with its text left in the table; a `<div>`, a `<form>` or text in a table is still not put where browsers put it; a cell without its row and a `<col>` without its `<colgroup>` are dropped in a `<template>`, where browsers add the row and the group; and the `innerHTML` of a `<template>` still reads rows and cells at any depth, so a `<table><tr>` in it gets no `<tbody>`.

@wcstack/server renders the 23 pages above to the same HTML as before: it takes each `<template>` of a table out of a page before happy-dom parses it, and puts it back afterwards (`setInnerHTML`). On this package it does not have to. With that step replaced by a plain `innerHTML`, the 23 pages come out the same. What the step does not reach is now parsed as in browsers, and the HTML of such a page changes: a `<template>` in a table without its end tag is rendered (its rows were left in the table as they are written), and in HTML that a page sets through an `html:` or `innerHTML:` binding, a row in a `<template>` stays there (it became a row of the table).

Two tests of @wcstack/state put back the row that the parser dropped from a `<template>`, so with this package the row was there twice; wcstack has changed them to set the row instead ([wcstack/wcstack#863](https://github.com/wcstack/wcstack/pull/863)).

### Form values, and HTML in an `<svg>` (from `21.0.4-wcs.6`)

| Case | happy-dom 21.0.4 | This package |
| --- | --- | --- |
| `select.value = 1` over `<option>0<option>1` | no option is selected: the number is compared with the strings | the value is compared as a string, and 1 is selected |
| `select.value = 'b'` over `<option>a<option>b<option>b` | the last `b` is selected | the first `b` is selected |
| `textarea.value = null` over `<textarea>old</textarea>` | the value is `old` again | the value is empty |
| `<svg><foreignObject><p title="x"></p></foreignObject></svg>` is parsed | the `<p>` is an SVG element without `title` or the other properties of an HTML element, and a `<template>` there has no `content` | they are HTML elements |

The content of an SVG `<desc>` and `<title>` is read as HTML too, as the HTML standard says. An element written in one of the three does not close an element outside of the `<svg>`. On 176 pieces of markup with one of them, this package builds the same tree as Chromium for 159, happy-dom 21.0.4 for 9. The other 17 differ for reasons outside this fix: two texts that a browser joins in one node, the empty `<p>` that a stray `</p>` makes, and an `<a>` around an `<a>`.

### The package

The package also carries the public suffix list that happy-dom 21.0.4 was published with: upstream's release regenerates it, and the file at the `v21.0.4` tag lacks two entries. Before a release, CI compares the package with happy-dom 21.0.4 on npm file by file. Only the files these patches change may differ, plus the version file and the package's name, version, description, links and README.

CI also renders wcstack's benchmark pages (`wcstack/bench/`) with @wcstack/server on both: the HTML must be byte for byte the same, and the renders must stay faster than with happy-dom 21.0.4, alternating between the two in one process. It runs the tests of @wcstack/server, @wcstack/state and @wcstack/testing on the package as well, and type-checks the server against the package.

## Upstream

- [capricorn86/happy-dom#2047](https://github.com/capricorn86/happy-dom/pull/2047) makes a change like the first fix, and [capricorn86/happy-dom#2271](https://github.com/capricorn86/happy-dom/pull/2271) one like the third.
- The fix of `<template>` in a table answers [capricorn86/happy-dom#2624](https://github.com/capricorn86/happy-dom/issues/2624), but for the `<script>` and the `<style>` in a table that the issue also names.
- The others are to be reported upstream. Two of them are bugs: the constructor of `Permissions` creates a `TypeError` that it does not throw, for every window, and a `<select>` has the wrong option selected in the cases above.

## Repository

- `master` follows upstream's `master`.
- `wcs/v<version>` has the patches on top of the upstream release `v<version>`. `wcstack/` holds the build and the checks; `.github/workflows/wcstack-ci.yml` and `wcstack-release.yml` run them.
- A tag `v<version>-wcs.<n>` on that branch publishes `@wcstack/happy-dom@<version>-wcs.<n>` to npm, after the checks pass.

For a new upstream release `v<new>`: create `wcs/v<new>` from that tag, cherry-pick the patches upstream has not taken, update `wcstack/upstream.json`, and tag once CI passes. In wcstack, the new version goes into `packages/server` (the exact dependency) and into the range `packages/testing` has for `happy-dom`: a range takes a prerelease only of the version it names.

## License

MIT, as happy-dom: copyright (c) David Ortner, see [LICENSE](https://github.com/wcstack/happy-dom/blob/wcs/v21.0.4/LICENSE). The patches are under the same license.
