import GlobalWindow from '../../src/window/GlobalWindow.js';
import * as PropertySymbol from '../../src/PropertySymbol.js';
import { VM_GLOBAL_PROPERTY_NAMES } from '../../src/window/VMGlobalPropertyScript.js';
import { beforeEach, describe, it, expect } from 'vitest';

describe('GlobalWindow', () => {
	let window: GlobalWindow;

	beforeEach(() => {
		window = new GlobalWindow({
			settings: { enableJavaScriptEvaluation: true, suppressCodeGenerationFromStringsWarning: true }
		});
	});

	describe('constructor()', () => {
		it("Has Node.js' globals as values, and no property for one it does not declare.", () => {
			// GlobalRegistrator copies the properties of the window to globalThis: an accessor that makes a
			// VM context for its window has no window there.
			for (const name of VM_GLOBAL_PROPERTY_NAMES) {
				expect([name, Object.getOwnPropertyDescriptor(window, name)?.get]).toEqual([
					name,
					undefined
				]);
			}
			expect(['Reflect', 'GLOBAL', 'root'].filter((name) => name in window)).toEqual([]);
			expect(window.Array).toBe(Array);
			expect(window.AbortController.prototype[PropertySymbol.window]).toBe(window);
		});

		it('Calls setupVMContext() of a subclass once, before the window gets its own classes.', async () => {
			const calls: unknown[] = [];

			/**
			 * A window with a VM context setup of its own.
			 */
			class SetupWindow extends GlobalWindow {
				/**
				 * Records what the window has when it is called.
				 */
				protected override [PropertySymbol.setupVMContext](): void {
					calls.push(this.AbortController);
				}
			}
			const setupWindow = new SetupWindow();
			expect(calls).toEqual([undefined]);
			setupWindow.eval('1');
			expect(calls).toHaveLength(1);

			await setupWindow.happyDOM.close();
		});
	});

	describe('get Object()', () => {
		it('Is the same as {}.constructor.', () => {
			expect({}.constructor).toBe(window.Object);
		});

		it('Is the same as {}.constructor when using eval().', () => {
			(<any>global)['globalWindow'] = window;
			expect(window.eval('({}).constructor === globalWindow.Object')).toBe(true);
			delete (<any>global)['globalWindow'];
		});
	});

	describe('get Function()', () => {
		it('Is the same as (() => {}).constructor.', () => {
			expect((() => {}).constructor).toBe(window.Function);
		});

		it('Is the same as (() => {}).constructor when using eval().', () => {
			expect(window.Function('return (() => {}).constructor === globalThis.Function')()).toBe(true);
		});

		it('Does not execute unsafe code using import', () => {
			expect(() => window.Function('return import("process")')()).rejects.toThrow();
		});
	});

	describe('get Array()', () => {
		it('Is the same as [].constructor.', () => {
			expect([].constructor).toBe(window.Array);
		});

		it('Is the same as [].constructor when using eval().', () => {
			(<any>global)['globalWindow'] = window;
			expect(window.eval('[].constructor === globalWindow.Array')).toBe(true);
			delete (<any>global)['globalWindow'];
		});
	});

	describe('eval()', () => {
		it('Respects direct eval.', () => {
			const result = window.eval(`
			globalThis.variable = 'globally defined';
			(function () {
				var variable = 'locally defined';
				return eval('variable');
			})()`);

			expect(result).toBe('locally defined');
			expect((<any>globalThis)['variable']).toBe('globally defined');

			delete (<any>globalThis)['variable'];
		});

		it('Respects indirect eval.', () => {
			const result = window.eval(`
			globalThis.variable = 'globally defined';
			(function () {
				var variable = 'locally defined';
				return (0,eval)('variable');
			})()`);

			expect(result).toBe('globally defined');
			expect((<any>globalThis)['variable']).toBe('globally defined');

			delete (<any>globalThis)['variable'];
		});
	});

	describe('[PropertySymbol.evaluateScript]()', () => {
		it('Evaluates script.', () => {
			const result = window[PropertySymbol.evaluateScript]('1 + 1;', {
				filename: 'filename.js'
			});
			expect(result).toBe(2);
		});

		it('Evaluates code from script elements', () => {
			const script = window.document.createElement('script');
			script.textContent = 'globalThis["$scriptResult"] = 1 + 1;';
			window.document.body.appendChild(script);
			expect((<any>globalThis)['$scriptResult']).toBe(2);
			delete (<any>globalThis)['$scriptResult'];
		});
	});

	describe('Object.getOwnPropertyNames()', () => {
		it('Returns property names for Vitest.', () => {
			const expected = [
				'location',
				'history',
				'navigator',
				'screen',
				'sessionStorage',
				'localStorage',
				'opener',
				'scrollX',
				'pageXOffset',
				'scrollY',
				'pageYOffset',
				'CSS',
				'innerWidth',
				'innerHeight',
				'outerWidth',
				'outerHeight',
				'devicePixelRatio'
			];
			const included: string[] = [];
			const propertyNames = Object.getOwnPropertyNames(window);
			for (const name of expected) {
				if (propertyNames.includes(name)) {
					included.push(name);
				}
			}

			expect(included).toEqual(expected);
		});
	});
});
