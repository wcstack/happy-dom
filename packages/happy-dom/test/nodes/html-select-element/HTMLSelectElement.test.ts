import Window from '../../../src/window/Window.js';
import type Document from '../../../src/nodes/document/Document.js';
import type HTMLSelectElement from '../../../src/nodes/html-select-element/HTMLSelectElement.js';
import type HTMLOptionElement from '../../../src/nodes/html-option-element/HTMLOptionElement.js';
import type HTMLElement from '../../../src/nodes/html-element/HTMLElement.js';
import type HTMLTemplateElement from '../../../src/nodes/html-template-element/HTMLTemplateElement.js';
import ValidityState from '../../../src/validity-state/ValidityState.js';
import Event from '../../../src/event/Event.js';
import { beforeEach, describe, it, expect } from 'vitest';
import HTMLCollection from '../../../src/nodes/element/HTMLCollection.js';
import type EventTarget from '../../../src/event/EventTarget.js';
import * as PropertySymbol from '../../../src/PropertySymbol.js';

describe('HTMLSelectElement', () => {
	let window: Window;
	let document: Document;
	let element: HTMLSelectElement;

	beforeEach(() => {
		window = new Window({
			settings: { enableJavaScriptEvaluation: true, suppressCodeGenerationFromStringsWarning: true }
		});
		document = window.document;
		element = <HTMLSelectElement>document.createElement('select');
	});

	describe('Object.prototype.toString', () => {
		it('Returns `[object HTMLSelectElement]`', () => {
			expect(Object.prototype.toString.call(element)).toBe('[object HTMLSelectElement]');
		});
	});

	describe('constructor()', () => {
		it('Matches snapshot.', () => {
			element.innerHTML = '<option>Option 1</option><option>Option 2</option>';
			expect(element).toMatchSnapshot();
		});
	});

	for (const event of ['change', 'input']) {
		describe(`get on${event}()`, () => {
			it('Returns the event listener.', () => {
				const element = document.createElement('script');
				element.setAttribute(`on${event}`, 'window.test = 1');
				expect((<any>element)[`on${event}`]).toBeTypeOf('function');
				(<any>element)[`on${event}`](new Event(event));
				expect((<any>window)['test']).toBe(1);
			});
		});

		describe(`set on${event}()`, () => {
			it('Sets the event listener.', () => {
				const element = document.createElement('script');
				(<any>element)[`on${event}`] = () => {
					(<any>window)['test'] = 1;
				};
				element.dispatchEvent(new Event(event));
				expect(element.getAttribute(`on${event}`)).toBe(null);
				expect((<any>window)['test']).toBe(1);
			});
		});
	}

	describe('get options()', () => {
		it('Reflects changes as options elements are added and removed from the DOM.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			option1.value = 'option1';
			element.appendChild(option1);

			expect(element.options.length).toBe(1);
			expect((<HTMLOptionElement>element.options[0]).value).toBe('option1');

			element.removeChild(option1);

			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');
			option2.value = 'option2';
			option3.value = 'option3';
			element.appendChild(option2);
			element.appendChild(option3);

			expect(element.options.length).toBe(2);
			expect((<HTMLOptionElement>element.options[0]).value).toBe('option2');
			expect((<HTMLOptionElement>element.options[1]).value).toBe('option3');
		});
	});

	describe('get value()', () => {
		it('Returns the value of the first option element in the list of options in tree order that has its selectedness set to true.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			option1.selected = true;
			option1.value = 'option1';
			option2.value = 'option2';
			element.appendChild(option1);
			element.appendChild(option2);

			expect(element.value).toBe('option1');
		});

		it('Returns empty string if there are no options.', () => {
			expect(element.value).toBe('');
		});

		it('Returns empty string if no option is selected.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			option1.value = 'option1';
			option2.value = 'option2';
			element.appendChild(option1);
			element.appendChild(option2);

			expect(element.value).toBe('option1');

			element.selectedIndex = -1;

			expect(element.value).toBe('');
		});
	});

	describe('set value()', () => {
		it('Sets options.selectedIndex.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			option1.value = 'option1';
			option2.value = 'option2';
			element.appendChild(option1);
			element.appendChild(option2);

			element.value = 'option1';

			expect(element.options.selectedIndex).toBe(0);
		});

		it('Compares the value as a string.', () => {
			element.innerHTML = '<option>0</option><option>1</option><option>null</option>';

			element.value = <string>(<unknown>1);
			expect(element.selectedIndex).toBe(1);

			element.value = <string>(<unknown>null);
			expect(element.selectedIndex).toBe(2);
		});

		it('Selects the first option when several have the value.', () => {
			element.innerHTML = '<option>a</option><option>b</option><option id="last">b</option>';

			element.value = 'b';

			expect(element.selectedIndex).toBe(1);
			expect((<HTMLOptionElement>element.querySelector('#last')).selected).toBe(false);
		});

		it('Should not dispatch "change" event', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			option1.value = 'option1';
			option2.value = 'option2';
			element.appendChild(option1);
			element.appendChild(option2);

			let dispatchedEvent: Event | null = null;
			element.addEventListener('change', (event: Event) => (dispatchedEvent = event));

			element.value = 'option1';

			expect(dispatchedEvent).toBeNull();
		});
	});

	for (const property of ['disabled', 'autofocus', 'required', 'multiple']) {
		describe(`get ${property}()`, () => {
			it('Returns attribute value.', () => {
				expect((<any>element)[property]).toBe(false);
				element.setAttribute(property, '');
				expect((<any>element)[property]).toBe(true);
			});
		});

		describe(`set ${property}()`, () => {
			it('Sets attribute value.', () => {
				(<any>element)[property] = true;
				expect(element.getAttribute(property)).toBe('');
			});
		});
	}

	describe(`get name()`, () => {
		it('Returns attribute value.', () => {
			expect(element.name).toBe('');
			element.setAttribute('name', 'value');
			expect(element.name).toBe('value');
		});
	});

	describe(`set name()`, () => {
		it('Sets attribute value.', () => {
			element.name = 'value';
			expect(element.getAttribute('name')).toBe('value');
		});
	});

	describe(`get selectedIndex()`, () => {
		it('Defaults to -1.', () => {
			expect(element.selectedIndex).toBe(-1);
		});

		it('Returns options selectedIndex.', () => {
			element.appendChild(document.createElement('option'));
			element.appendChild(document.createElement('option'));

			element.options.selectedIndex = 1;
			expect(element.selectedIndex).toBe(1);
		});

		it('Returns option with "selected" attribute is defined.', () => {
			const option1 = document.createElement('option');
			const option2 = document.createElement('option');

			option2.setAttribute('selected', '');

			element.appendChild(option1);
			element.appendChild(option2);

			expect(element.selectedIndex).toBe(1);

			option1.setAttribute('selected', '');

			expect(element.selectedIndex).toBe(0);

			option2.removeAttribute('selected');

			expect(element.selectedIndex).toBe(0);
		});

		it('Returns the index of the option that has the "selected" attribute in parsed HTML.', () => {
			const div = document.createElement('div');

			div.innerHTML =
				'<select><option>A</option><option>B</option><option selected>C</option></select>';

			const select = <HTMLSelectElement>div.querySelector('select');

			expect(select.selectedIndex).toBe(2);
			expect(select.value).toBe('C');
			expect(Array.from(select.options).map((option) => option.selected)).toEqual([
				false,
				false,
				true
			]);

			div.innerHTML =
				'<select><option selected>A</option><option>B</option><option>C</option></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(0);

			div.innerHTML =
				'<select><optgroup><option>A</option><option>B</option></optgroup><optgroup><option>C</option><option selected>D</option></optgroup></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(3);
		});

		it('Returns the index of the last option that has the "selected" attribute when more than one option has it.', () => {
			const div = document.createElement('div');

			div.innerHTML =
				'<select><option>A</option><option selected>B</option><option>C</option><option selected>D</option><option>E</option></select>';

			const select = <HTMLSelectElement>div.querySelector('select');

			expect(select.selectedIndex).toBe(3);
			expect(Array.from(select.options).map((option) => option.selected)).toEqual([
				false,
				false,
				false,
				true,
				false
			]);
		});

		it('Returns the index of the first selected option when the "multiple" attribute is set.', () => {
			const div = document.createElement('div');

			div.innerHTML =
				'<select multiple><option>A</option><option selected>B</option><option selected>C</option></select>';

			const select = <HTMLSelectElement>div.querySelector('select');

			expect(select.selectedIndex).toBe(1);
			expect(Array.from(select.options).map((option) => option.selected)).toEqual([
				false,
				true,
				true
			]);

			div.innerHTML = '<select multiple><option>A</option><option>B</option></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(-1);

			// A display size of 1 does not make an option selected when more than one option can be selected.
			div.innerHTML = '<select multiple size="1"><option>A</option><option>B</option></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(-1);
		});

		it('Returns the index of the selected option when the "size" attribute is greater than 1.', () => {
			const div = document.createElement('div');

			div.innerHTML =
				'<select size="3"><option>A</option><option>B</option><option selected>C</option></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(2);

			div.innerHTML = '<select size="3"><option>A</option><option>B</option></select>';

			expect((<HTMLSelectElement>div.querySelector('select')).selectedIndex).toBe(-1);
		});

		it('Returns the index of the selected option after options have been inserted and removed before it.', () => {
			element.innerHTML = '<option>A</option><option>B</option><option selected>C</option>';

			expect(element.selectedIndex).toBe(2);

			element.insertBefore(document.createElement('option'), element.firstChild);

			expect(element.selectedIndex).toBe(3);
			expect(element.value).toBe('C');

			element.removeChild(element.options[0]);
			element.removeChild(element.options[0]);

			expect(element.selectedIndex).toBe(1);
			expect(element.value).toBe('C');
		});
	});

	describe(`get selectedOptions()`, () => {
		it('Defaults to an empty HTMLCollection.', () => {
			expect(element.selectedOptions).toBeInstanceOf(HTMLCollection);
			expect(element.selectedOptions.length).toBe(0);
		});

		it('Returns selected options when "selected" attribute is defined.', () => {
			const option1 = document.createElement('option');
			const option2 = document.createElement('option');

			option2.setAttribute('selected', '');

			element.appendChild(option1);
			element.appendChild(option2);

			expect(element.selectedOptions.length).toBe(1);
			expect(element.selectedOptions[0]).toBe(option2);

			option1.setAttribute('selected', '');

			expect(element.selectedOptions.length).toBe(1);
			expect(element.selectedOptions[0]).toBe(option1);

			option2.removeAttribute('selected');

			expect(element.selectedOptions.length).toBe(1);
			expect(element.selectedOptions[0]).toBe(option1);
		});

		it('Returns selected options when "selected" attribute is defined for multiple options.', () => {
			element.setAttribute('multiple', '');
			const option1 = document.createElement('option');
			const option2 = document.createElement('option');

			option2.setAttribute('selected', '');

			element.appendChild(option1);
			element.appendChild(option2);

			expect(element.selectedOptions.length).toBe(1);
			expect(element.selectedOptions[0] === option2).toBe(true);

			option1.setAttribute('selected', '');

			expect(element.selectedOptions.length).toBe(2);
			expect(element.selectedOptions[0] === option1).toBe(true);
			expect(element.selectedOptions[1] === option2).toBe(true);

			option2.removeAttribute('selected');

			expect(element.selectedOptions.length).toBe(1);
			expect(element.selectedOptions[0] === option1).toBe(true);
		});
	});

	describe('get symbol()', () => {
		it('returns existing symbol properties', () => {
			const symbol = Symbol('test');
			(<any>element)[symbol] = 'test';
			expect((<any>element)[symbol]).toBe('test');
		});

		it('ignores missing symbol properties', () => {
			const symbol = Symbol('other-test');

			expect((<any>element)[symbol]).toBe(undefined);

			// https://github.com/capricorn86/happy-dom/issues/1526
			expect(symbol in element).toBe(false);
		});
	});

	describe(`set selectedIndex()`, () => {
		it('Allows -1', () => {
			element.selectedIndex = -1;
		});

		it('Sets options selectedIndex.', () => {
			element.appendChild(document.createElement('option'));
			element.appendChild(document.createElement('option'));

			element.selectedIndex = 1;
			expect(element.options.selectedIndex).toBe(1);
		});

		it('Ignores invalid values gracefully.', () => {
			element.appendChild(document.createElement('option'));
			element.appendChild(document.createElement('option'));

			expect(element.options.selectedIndex).toBe(0);

			element.selectedIndex = <number>(<unknown>undefined);
			expect(element.options.selectedIndex).toBe(0);

			element.selectedIndex = 1000;
			expect(element.options.selectedIndex).toBe(-1);
		});

		it('Should not dispatch "change" event', () => {
			const option1 = document.createElement('option');
			const option2 = document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);

			let dispatchedEvent: Event | null = null;
			element.addEventListener('change', (event: Event) => (dispatchedEvent = event));

			element.selectedIndex = 1;

			expect(dispatchedEvent).toBeNull();
		});
	});

	describe(`get labels()`, () => {
		it('Returns associated labels', () => {
			const label1 = document.createElement('label');
			const label2 = document.createElement('label');
			const parentLabel = document.createElement('label');

			label1.setAttribute('for', 'select1');
			label2.setAttribute('for', 'select1');

			element.id = 'select1';

			parentLabel.appendChild(element);
			document.body.appendChild(label1);
			document.body.appendChild(label2);
			document.body.appendChild(parentLabel);

			const labels = element.labels;

			expect(labels.length).toBe(3);
			expect(labels[0] === label1).toBe(true);
			expect(labels[1] === label2).toBe(true);
			expect(labels[2] === parentLabel).toBe(true);
		});
	});

	describe('get validity()', () => {
		it('Returns an instance of ValidityState.', () => {
			expect(element.validity).toBeInstanceOf(ValidityState);
		});
	});

	describe('get validationMessage()', () => {
		it('Returns validation message.', () => {
			element.setCustomValidity('Error message');
			expect(element.validationMessage).toBe('Error message');
		});

		it('Returns default message for built-in constraint violations.', () => {
			element.required = true;
			expect(element.validationMessage).toBe('Constraints not satisfied');
		});

		it('Returns empty string when valid.', () => {
			element.required = true;
			const option = document.createElement('option');
			option.value = 'test';
			element.appendChild(option);
			element.value = 'test';
			expect(element.validationMessage).toBe('');
		});

		it('Returns empty string for disabled elements.', () => {
			element.required = true;
			element.disabled = true;
			expect(element.validationMessage).toBe('');
		});
	});

	describe('get willValidate()', () => {
		it('Returns "true" if it is enabled.', () => {
			expect(element.willValidate).toBe(true);
		});

		it('Returns "false" if it is disabled.', () => {
			element.disabled = true;
			expect(element.willValidate).toBe(false);
		});
	});

	describe('get tabIndex()', () => {
		it('Returns "0" by default.', () => {
			const element = document.createElement('select');
			expect(element.tabIndex).toBe(0);
		});

		it('Returns the attribute "tabindex" as a number.', () => {
			const element = document.createElement('select');
			element.setAttribute('tabindex', '5');
			expect(element.tabIndex).toBe(5);
		});

		it('Returns "0" for NaN numbers.', () => {
			const element = document.createElement('select');
			element.setAttribute('tabindex', 'invalid');
			expect(element.tabIndex).toBe(0);
		});
	});

	describe('set tabIndex()', () => {
		it('Sets the attribute "tabindex".', () => {
			const element = document.createElement('select');
			element.tabIndex = 5;
			expect(element.getAttribute('tabindex')).toBe('5');
			element.tabIndex = -1;
			expect(element.getAttribute('tabindex')).toBe('-1');
			element.tabIndex = <number>(<unknown>'invalid');
			expect(element.getAttribute('tabindex')).toBe('0');
		});
	});

	describe('get previousSibling()', () => {
		it('Returns the previous sibling.', () => {
			const select1 = document.createElement('select');
			const span1 = document.createElement('span');
			const span2 = document.createElement('span');

			document.body.appendChild(span1);
			document.body.appendChild(select1);
			document.body.appendChild(span2);

			expect(select1.previousSibling).toBe(span1);
		});
	});

	describe('get nextSibling()', () => {
		it('Returns the next sibling.', () => {
			const select1 = document.createElement('select');
			const span1 = document.createElement('span');
			const span2 = document.createElement('span');

			document.body.appendChild(span1);
			document.body.appendChild(select1);
			document.body.appendChild(span2);

			expect(select1.nextSibling).toBe(span2);
		});
	});

	describe(`add()`, () => {
		it('Appends options.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');

			element.add(option1);
			element.add(option2);

			expect(element.length).toBe(2);
			expect(element.children.length).toBe(2);
			expect(element.options.length).toBe(2);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option2).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option2).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option2).toBe(true);
		});

		it('Appends an option before an index.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.add(option1);
			element.add(option2);
			element.add(option3, 1);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option3).toBe(true);
			expect(element[2] === option2).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option3).toBe(true);
			expect(element.children[2] === option2).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option3).toBe(true);
			expect(element.options[2] === option2).toBe(true);
		});

		it('Appends an option before an option element.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.add(option1);
			element.add(option2);
			element.add(option3, option2);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option3).toBe(true);
			expect(element[2] === option2).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option3).toBe(true);
			expect(element.children[2] === option2).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option3).toBe(true);
			expect(element.options[2] === option2).toBe(true);
		});
	});

	describe(`item()`, () => {
		it('Returns an option element on a specified index.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.add(option1);
			element.add(option2);
			element.add(option3);

			expect(element.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option2).toBe(true);
			expect(element.item(2) === option3).toBe(true);
			expect(element.options.item(0) === option1).toBe(true);
			expect(element.options.item(1) === option2).toBe(true);
			expect(element.options.item(2) === option3).toBe(true);
		});
	});

	describe(`appendChild()`, () => {
		it('Adds appended option or option group elements to the HTMLOptionsCollection.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.appendChild(option3);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option2).toBe(true);
			expect(element[2] === option3).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option2).toBe(true);
			expect(element.children[2] === option3).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option2).toBe(true);
			expect(element.options[2] === option3).toBe(true);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option2).toBe(true);
			expect(element.item(2) === option3).toBe(true);
		});

		it('Does not include other types of elements in the HTMLOptionsCollection.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');
			const div = <HTMLOptionElement>document.createElement('div');

			element.appendChild(option1);
			element.appendChild(option2);
			element.appendChild(div);
			element.appendChild(option3);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(4);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option2).toBe(true);
			expect(element[2] === option3).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option2).toBe(true);
			expect(element.children[2] === div).toBe(true);
			expect(element.children[3] === option3).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option2).toBe(true);
			expect(element.options[2] === option3).toBe(true);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option2).toBe(true);
			expect(element.item(2) === option3).toBe(true);
		});

		it('Should not dispatch "change" event', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			let dispatchedEvent: Event | null = null;

			element.addEventListener('change', (event: Event) => (dispatchedEvent = event));

			element.appendChild(option1);
			element.appendChild(option2);
			element.appendChild(option3);

			expect(dispatchedEvent).toBeNull();
		});

		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.appendChild(option3);

			expect(option1.parentNode).toBe(element);
			expect(option2.parentNode).toBe(element);
			expect(option3.parentNode).toBe(element);

			expect(option1.parentElement).toBe(element);
			expect(option2.parentElement).toBe(element);
			expect(option3.parentElement).toBe(element);
		});

		it('Selects an appended option that is selected and unselects the other options.', () => {
			for (let i = 0; i < 5; i++) {
				const option = <HTMLOptionElement>document.createElement('option');

				if (i === 1 || i === 3) {
					option.setAttribute('selected', '');
				}

				element.appendChild(option);
			}

			expect(element.selectedIndex).toBe(3);
			expect(Array.from(element.options).map((option) => option.selected)).toEqual([
				false,
				false,
				false,
				true,
				false
			]);

			const option = <HTMLOptionElement>document.createElement('option');

			option.selected = true;
			element.appendChild(option);

			expect(element.selectedIndex).toBe(5);
			expect(element.options[3].selected).toBe(false);
		});

		it('Sets the selected option when options are appended after the options have been read.', () => {
			expect(element.options.length).toBe(0);
			expect(element.selectedIndex).toBe(-1);

			const option1 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);

			expect(element.selectedIndex).toBe(0);
			expect(option1.selected).toBe(true);

			const option2 = <HTMLOptionElement>document.createElement('option');

			option2.setAttribute('selected', '');
			element.appendChild(option2);

			expect(element.selectedIndex).toBe(1);
			expect(option1.selected).toBe(false);
			expect(option2.selected).toBe(true);
		});

		it('Selects the last of the selected options of an appended option group.', () => {
			element.innerHTML = '<option selected>A</option><option>B</option>';

			const optgroup = document.createElement('optgroup');

			optgroup.innerHTML = '<option selected>C</option><option selected>D</option>';
			element.appendChild(optgroup);

			expect(element.selectedIndex).toBe(3);
			expect(Array.from(element.options).map((option) => option.selected)).toEqual([
				false,
				false,
				false,
				true
			]);
		});

		it('Selects the first option when the first element of the select element is an option group.', () => {
			element.innerHTML =
				'<optgroup label="1"><option>A</option><option>B</option></optgroup><option>C</option>';

			expect(element.selectedIndex).toBe(0);
			expect(Array.from(element.options).map((option) => option.selected)).toEqual([
				true,
				false,
				false
			]);
		});

		it('Leaves no entry of a cache on the options when options are appended one at a time.', () => {
			for (let i = 0; i < 10; i++) {
				const option = document.createElement('option');

				option.value = String(i);
				element.appendChild(option);
			}

			// Only "children" is read before the check: it does not use a cache.
			for (const option of Array.from(element.children)) {
				expect(option[PropertySymbol.affectsCache]).toEqual([]);
			}

			expect(element.selectedIndex).toBe(0);
		});

		it('Does not change the selected option when the select element is appended to another node or removed from it.', () => {
			element.innerHTML = '<option>A</option><option>B</option><option>C</option>';
			element.selectedIndex = -1;

			document.body.appendChild(element);

			expect(element.selectedIndex).toBe(-1);

			document.body.removeChild(element);

			expect(element.selectedIndex).toBe(-1);

			element.selectedIndex = 1;
			document.body.appendChild(element);

			expect(element.selectedIndex).toBe(1);
		});
	});

	describe(`insertBefore()`, () => {
		it('Adds inserted option or option group elements to the HTMLOptionsCollection at correct index.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.insertBefore(option3, option2);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option3).toBe(true);
			expect(element[2] === option2).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option3).toBe(true);
			expect(element.children[2] === option2).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option3).toBe(true);
			expect(element.options[2] === option2).toBe(true);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option3).toBe(true);
			expect(element.item(2) === option2).toBe(true);
		});

		it('Appends inserted option or option group elements to the HTMLOptionsCollection if referenceNode is null.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.insertBefore(option3, null);

			expect(element.length).toBe(3);
			expect(element.children.length).toBe(3);
			expect(element.options.length).toBe(3);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option2).toBe(true);
			expect(element[2] === option3).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option2).toBe(true);
			expect(element.children[2] === option3).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option2).toBe(true);
			expect(element.options[2] === option3).toBe(true);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option2).toBe(true);
			expect(element.item(2) === option3).toBe(true);
		});

		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.insertBefore(option3, option2);

			expect(option1.parentNode).toBe(element);
			expect(option2.parentNode).toBe(element);
			expect(option3.parentNode).toBe(element);

			expect(option1.parentElement).toBe(element);
			expect(option2.parentElement).toBe(element);
			expect(option3.parentElement).toBe(element);
		});

		it('Selects an inserted option that is selected, also when it is inserted before the selected option.', () => {
			element.innerHTML = '<option>A</option><option>B</option><option selected>C</option>';

			const option = <HTMLOptionElement>document.createElement('option');

			option.setAttribute('selected', '');
			element.insertBefore(option, element.firstChild);

			expect(element.selectedIndex).toBe(0);
			expect(Array.from(element.options).map((option) => option.selected)).toEqual([
				true,
				false,
				false,
				false
			]);

			const fragment = document.createDocumentFragment();

			for (let i = 0; i < 2; i++) {
				const option = <HTMLOptionElement>document.createElement('option');

				option.setAttribute('selected', '');
				fragment.appendChild(option);
			}

			element.insertBefore(fragment, element.firstChild);

			expect(element.selectedIndex).toBe(1);
			expect(Array.from(element.options).map((option) => option.selected)).toEqual([
				false,
				true,
				false,
				false,
				false,
				false
			]);
		});
	});

	describe(`removeChild()`, () => {
		it('Removes an option or option group elements from the HTMLOptionsCollection.', () => {
			const option1 = <HTMLOptionElement>document.createElement('option');
			const option2 = <HTMLOptionElement>document.createElement('option');
			const option3 = <HTMLOptionElement>document.createElement('option');

			element.appendChild(option1);
			element.appendChild(option2);
			element.appendChild(option3);

			element.removeChild(option2);

			expect(element.length).toBe(2);
			expect(element.children.length).toBe(2);
			expect(element.options.length).toBe(2);
			expect(element[0] === option1).toBe(true);
			expect(element[1] === option3).toBe(true);
			expect(element.children[0] === option1).toBe(true);
			expect(element.children[1] === option3).toBe(true);
			expect(element.options[0] === option1).toBe(true);
			expect(element.options[1] === option3).toBe(true);
			expect(element.item(0) === option1).toBe(true);
			expect(element.item(1) === option3).toBe(true);
		});

		it('Selects the first option that is not disabled when the selected option is removed.', () => {
			element.innerHTML =
				'<option disabled>A</option><option>B</option><option selected>C</option>';

			const option = element.options[2];

			element.removeChild(option);

			expect(element.selectedIndex).toBe(1);
			expect(element.value).toBe('B');
			expect(option.selected).toBe(true);
		});

		it('Does not select an option when the selected option is removed and the "size" attribute is greater than 1.', () => {
			element.setAttribute('size', '3');
			element.innerHTML = '<option>A</option><option>B</option><option selected>C</option>';

			element.removeChild(element.options[2]);

			expect(element.selectedIndex).toBe(-1);
			expect(element.value).toBe('');
		});

		it('Selects the first option when the option group of the selected option is removed.', () => {
			element.innerHTML =
				'<option>A</option><option>B</option><optgroup><option selected>C</option></optgroup>';

			const optgroup = <HTMLElement>element.querySelector('optgroup');
			const option = <HTMLOptionElement>optgroup.firstElementChild;

			expect(element.selectedIndex).toBe(2);

			element.removeChild(optgroup);

			expect(element.selectedIndex).toBe(0);
			expect(element.value).toBe('A');

			// The option of the removed option group is not an option of the select element any more.
			element.selectedIndex = 1;
			option.selected = false;
			option.selected = true;

			expect(option.index).toBe(0);
			expect(element.selectedIndex).toBe(1);
			expect(element.value).toBe('B');
		});
	});

	describe('cloneNode()', () => {
		it('Selects the option that has the "selected" attribute in the clone.', () => {
			element.innerHTML = '<option>A</option><option>B</option><option selected>C</option>';

			const clone = <HTMLSelectElement>element.cloneNode(true);

			expect(clone.selectedIndex).toBe(2);
			expect(clone.value).toBe('C');
			expect(Array.from(clone.options).map((option) => option.selected)).toEqual([
				false,
				false,
				true
			]);
		});

		it('Selects the last option that has the "selected" attribute in the clone when more than one option has it.', () => {
			element.innerHTML =
				'<option selected>A</option><option>B</option><option selected>C</option>';

			const clone = <HTMLSelectElement>element.cloneNode(true);

			expect(clone.selectedIndex).toBe(2);
			expect(Array.from(clone.options).map((option) => option.selected)).toEqual([
				false,
				false,
				true
			]);
		});

		it('Selects the first option that is not disabled in the clone when no option has the "selected" attribute.', () => {
			element.innerHTML = '<option disabled>A</option><option>B</option><option>C</option>';

			// An option that has been selected in another way than with the attribute is not selected in the clone.
			element.selectedIndex = 2;

			const clone = <HTMLSelectElement>element.cloneNode(true);

			expect(clone.selectedIndex).toBe(1);
			expect(clone.value).toBe('B');
			expect(element.selectedIndex).toBe(2);
		});

		it('Selects every option that has the "selected" attribute in the clone when the "multiple" attribute is set.', () => {
			element.setAttribute('multiple', '');
			element.innerHTML =
				'<option>A</option><option selected>B</option><option selected>C</option>';

			const clone = <HTMLSelectElement>element.cloneNode(true);

			expect(clone.selectedIndex).toBe(1);
			expect(Array.from(clone.options).map((option) => option.selected)).toEqual([
				false,
				true,
				true
			]);
		});

		it('Selects an option of an option group in the clone.', () => {
			element.innerHTML =
				'<optgroup><option>A</option><option>B</option></optgroup><optgroup><option>C</option></optgroup>';

			const clone1 = <HTMLSelectElement>element.cloneNode(true);

			expect(clone1.selectedIndex).toBe(0);
			expect(clone1.value).toBe('A');

			element.innerHTML =
				'<optgroup><option selected>A</option><option>B</option></optgroup><optgroup><option selected>C</option></optgroup>';

			const clone2 = <HTMLSelectElement>element.cloneNode(true);

			expect(clone2.selectedIndex).toBe(2);
			expect(Array.from(clone2.options).map((option) => option.selected)).toEqual([
				false,
				false,
				true
			]);
		});

		it('Makes the cloned options the options of the clone.', () => {
			element.innerHTML =
				'<optgroup><option>A</option><option>B</option></optgroup><option selected>C</option>';

			const clone = <HTMLSelectElement>element.cloneNode(true);

			expect(Array.from(clone.options).map((option) => option.index)).toEqual([0, 1, 2]);

			clone.options[0].selected = true;

			expect(clone.selectedIndex).toBe(0);
			expect(Array.from(clone.options).map((option) => option.selected)).toEqual([
				true,
				false,
				false
			]);
			expect(element.selectedIndex).toBe(2);

			const option = <HTMLOptionElement>document.createElement('option');

			option.setAttribute('selected', '');
			(<HTMLElement>clone.querySelector('optgroup')).appendChild(option);

			expect(clone.selectedIndex).toBe(2);
			expect(Array.from(clone.options).map((option) => option.selected)).toEqual([
				false,
				false,
				true,
				false
			]);
		});

		it('Selects the options of a select element that is cloned along with an ancestor.', () => {
			const template = <HTMLTemplateElement>document.createElement('template');

			template.innerHTML =
				'<div><select><option>A</option><option>B</option><option selected>C</option></select><select><option>A</option><option>B</option></select></div>';

			for (const clone of [
				template.content.cloneNode(true),
				document.importNode(template.content, true)
			]) {
				const selects = <HTMLSelectElement[]>Array.from(clone.querySelectorAll('select'));

				expect(selects[0].selectedIndex).toBe(2);
				expect(selects[0].value).toBe('C');
				expect(selects[1].selectedIndex).toBe(0);
				expect(selects[1].value).toBe('A');
			}
		});
	});

	describe('remove()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');

			select.remove();

			expect(document.body.children[0].children.length).toBe(0);
		});
	});

	describe('replaceWith()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');

			select.replaceWith(document.createElement('div'));

			expect(document.body.children[0].children[0].tagName).toBe('DIV');
		});
	});

	describe('before()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');

			select.before(document.createElement('div'));

			expect(document.body.children[0].children[0].tagName).toBe('DIV');
		});
	});

	describe('after()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');

			select.after(document.createElement('div'));

			expect(document.body.children[0].children[1].tagName).toBe('DIV');
		});
	});

	describe('append()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');
			const newOption = document.createElement('option');

			select.append(newOption);

			expect(select.children[1]).toBe(newOption);
		});
	});

	describe('prepend()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');
			const newOption = document.createElement('option');

			select.prepend(newOption);

			expect(select.children[0]).toBe(newOption);
		});
	});

	describe('replaceChildren()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');
			const newOption = document.createElement('option');

			select.replaceChildren(newOption);

			expect(select.children[0]).toBe(newOption);
		});
	});

	describe('insertAdjacentElement()', () => {
		it('Sets "parentNode" of child elements to the proxy and not the original element.', () => {
			document.body.innerHTML = '<section><select><option>Option 1</option></select></section>';

			const select = <HTMLSelectElement>document.querySelector('select');

			select.insertAdjacentElement('beforebegin', document.createElement('div'));

			expect(document.body.children[0].children[0].tagName).toBe('DIV');
		});
	});

	describe('setCustomValidity()', () => {
		it('Returns validation message.', () => {
			element.setCustomValidity('Error message');
			expect(element.validationMessage).toBe('Error message');
			element.setCustomValidity(<string>(<unknown>null));
			expect(element.validationMessage).toBe('null');
			element.setCustomValidity('');
			expect(element.validationMessage).toBe('');
		});
	});

	describe('focus()', () => {
		it('Should set Document.activeElement to the proxy.', () => {
			document.body.appendChild(element);
			element.focus();
			expect(document.activeElement).toBe(element);
			element.blur();
			expect(document.activeElement).toBe(document.body);
		});
	});

	for (const method of ['checkValidity', 'reportValidity']) {
		describe(`${method}()`, () => {
			it('Returns "true" if the field is "disabled".', () => {
				const option1 = <HTMLOptionElement>document.createElement('option');
				option1.value = '';
				element.appendChild(option1);

				element.required = true;
				element.disabled = true;

				expect((<any>element)[method]()).toBe(true);
			});

			it('Returns "false" if invalid.', () => {
				const option1 = <HTMLOptionElement>document.createElement('option');
				option1.value = '';
				element.appendChild(option1);

				element.required = true;

				expect((<any>element)[method]()).toBe(false);
			});

			it('Triggers an "invalid" event when invalid.', () => {
				const option1 = <HTMLOptionElement>document.createElement('option');
				option1.value = '';
				element.appendChild(option1);

				element.required = true;

				let dispatchedEvent: Event | null = null;
				element.addEventListener('invalid', (event: Event) => (dispatchedEvent = event));

				(<any>element)[method]();

				expect((<Event>(<unknown>dispatchedEvent)).type).toBe('invalid');
			});
		});
	}

	describe('dispatchEvent()', () => {
		it('Dispatches events using the proxy as the target.', () => {
			const event = new Event('test');
			let target: EventTarget | null = null;
			let currentTarget: EventTarget | null = null;

			element.addEventListener('test', (event: Event) => {
				target = event.target;
				currentTarget = event.currentTarget;
			});

			element.dispatchEvent(event);

			expect(target).toBe(element);
			expect(currentTarget).toBe(element);
		});
	});
});
