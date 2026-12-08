/**
 * Live check of the IBAN and BIC/SWIFT fields of a bank account form.
 * The inputs are marked with data-bankfield="iban" or data-bankfield="bic". An icon is shown after each filled
 * input: a tick when the value is well formed, a warning with the reason otherwise. Nothing is blocked, the check
 * done when the record is saved stays the reference (checkIbanForAccount() and checkSwiftForAccount() of bank.lib.php).
 */
Dolibarr.ready(async function () {
	await Dolibarr.tools.langs.load('banks');

	/**
	 * Return the value of a field without its separator spaces, in uppercase
	 *
	 * @param {HTMLInputElement|null} input
	 * @returns {string}
	 */
	const getCleanValue = function (input) {
		return input ? input.value.replace(/\s+/g, '').toUpperCase() : '';
	};

	/**
	 * Return whether a value looks like an IBAN at all (country code and check digits). Other values are account
	 * numbers of countries without IBAN, which checkIbanForAccount() does not check either.
	 *
	 * @param {string} iban
	 * @returns {boolean}
	 */
	const looksLikeIban = function (iban) {
		return /^[A-Z]{2}[0-9]{2}/.test(iban);
	};

	/**
	 * Check the length and the check digits (ISO 13616 modulo 97) of an IBAN
	 *
	 * @param {string} iban IBAN without spaces, in uppercase
	 * @returns {boolean}
	 */
	const isValidIban = function (iban) {
		if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)) {
			return false;
		}
		// Move the 4 first chars at the end, letters become 10 to 35, then compute the remainder digit by digit
		// so that the number never exceeds the precision of a JS number
		const rearranged = iban.slice(4) + iban.slice(0, 4);
		let remainder = 0;
		for (const char of rearranged) {
			const digits = (char >= 'A') ? String(char.charCodeAt(0) - 55) : char;
			for (const digit of digits) {
				remainder = (remainder * 10 + Number(digit)) % 97;
			}
		}
		return remainder === 1;
	};

	/**
	 * Check the format of a BIC/SWIFT, same rule as checkSwiftForAccount()
	 *
	 * @param {string} bic BIC without spaces, in uppercase
	 * @returns {boolean}
	 */
	const isValidBic = function (bic) {
		return /^[A-Z]{4}[A-Z]{2}[0-9A-Z]{2}([0-9A-Z]{3})?$/.test(bic);
	};

	/**
	 * Show the result of the check after an input
	 *
	 * @param {HTMLInputElement} input
	 * @param {string} state 'ok', 'warning' or '' to show nothing
	 * @param {string} text Explanation shown as tooltip
	 */
	const showResult = function (input, state, text) {
		let icon = input.nextElementSibling;
		if (!icon || !icon.classList.contains('bankfieldcheck')) {
			icon = document.createElement('span');
			icon.className = 'bankfieldcheck paddingleft classfortooltip';
			icon.setAttribute('role', 'img');
			input.insertAdjacentElement('afterend', icon);
			Dolibarr.initNewContent(input.parentElement);
		}
		icon.classList.toggle('hideobject', state === '');
		icon.innerHTML = '';
		icon.title = text;
		icon.setAttribute('aria-label', text);
		if (state === '') {
			return;
		}
		const picto = document.createElement('span');
		if (state === 'ok') {
			picto.className = 'fa fa-check';
			picto.style.color = '#282';
		} else {
			picto.className = 'fa fa-exclamation-triangle pictowarning';
		}
		icon.appendChild(picto);
	};

	/**
	 * Check an IBAN field
	 *
	 * @param {HTMLInputElement} input
	 */
	const checkIbanField = function (input) {
		const iban = getCleanValue(input);
		if (iban === '' || !looksLikeIban(iban)) {
			showResult(input, '', '');
		} else if (isValidIban(iban)) {
			showResult(input, 'ok', Dolibarr.tools.langs.transNoEntities('IbanFormatValid'));
		} else {
			showResult(input, 'warning', Dolibarr.tools.langs.transNoEntities('IbanFormatNotValid'));
		}
	};

	/**
	 * Check a BIC field, and that its country is the one of the IBAN of the same form
	 *
	 * @param {HTMLInputElement} input
	 */
	const checkBicField = function (input) {
		const bic = getCleanValue(input);
		if (bic === '') {
			showResult(input, '', '');
			return;
		}
		if (!isValidBic(bic)) {
			showResult(input, 'warning', Dolibarr.tools.langs.transNoEntities('SwiftFormatNotValid'));
			return;
		}
		const iban = getCleanValue(input.form ? input.form.querySelector('input[data-bankfield="iban"]') : null);
		const bicCountry = bic.slice(4, 6);
		const ibanCountry = iban.slice(0, 2);
		if (isValidIban(iban) && bicCountry !== ibanCountry) {
			showResult(input, 'warning', Dolibarr.tools.langs.transNoEntities('SwiftCountryDiffersFromIban', bicCountry, ibanCountry));
		} else {
			showResult(input, 'ok', Dolibarr.tools.langs.transNoEntities('SwiftFormatValid'));
		}
	};

	/**
	 * Check a field, and the BIC of the same form when the IBAN changes (country consistency)
	 *
	 * @param {HTMLInputElement} input
	 */
	const checkField = function (input) {
		if (input.dataset.bankfield === 'iban') {
			checkIbanField(input);
			const bicInput = input.form ? input.form.querySelector('input[data-bankfield="bic"]') : null;
			if (bicInput) {
				checkBicField(bicInput);
			}
		} else if (input.dataset.bankfield === 'bic') {
			checkBicField(input);
		}
	};

	document.querySelectorAll('input[data-bankfield]').forEach(checkField);

	document.addEventListener('input', function (event) {
		if (event.target instanceof HTMLInputElement && event.target.dataset.bankfield) {
			checkField(event.target);
		}
	});
});
