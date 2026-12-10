import { Script } from 'vm';

/**
 * The global properties a window takes from its VM context (otherwise "this.Array" is undefined, for
 * example). Until the window has a context, each is an accessor that makes it (see BrowserWindow).
 */
export const VM_GLOBAL_PROPERTY_NAMES: ReadonlyArray<string> = [
	'ArrayBuffer',
	'Boolean',
	'DataView',
	'Date',
	'Error',
	'EvalError',
	'Float32Array',
	'Float64Array',
	'GLOBAL',
	'Infinity',
	'Int16Array',
	'Int32Array',
	'Int8Array',
	'Intl',
	'JSON',
	'Map',
	'Math',
	'NaN',
	'Number',
	'Promise',
	'RangeError',
	'ReferenceError',
	'RegExp',
	'Reflect',
	'Set',
	'Symbol',
	'SyntaxError',
	'String',
	'TypeError',
	'URIError',
	'Uint16Array',
	'Uint32Array',
	'Uint8Array',
	'Uint8ClampedArray',
	'WeakMap',
	'WeakSet',
	'decodeURI',
	'decodeURIComponent',
	'encodeURI',
	'encodeURIComponent',
	'eval',
	'escape',
	'global',
	'isFinite',
	'isNaN',
	'parseFloat',
	'parseInt',
	'root',
	'undefined',
	'unescape',
	'AbortController',
	'AbortSignal',
	'Array',
	'Object',
	'Function'
];

export default new Script(
	VM_GLOBAL_PROPERTY_NAMES.map((name) => `this.${name} = globalThis.${name};`).join('\n')
);
