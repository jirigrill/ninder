import { browser } from '$app/environment';
import { writable } from 'svelte/store';

const SURNAME_KEY = 'ninder_surname';

// Create a reactive store for the surname
function createSurnameStore() {
	const { subscribe, set } = writable('');

	// Initialize from localStorage
	if (browser) {
		set(localStorage.getItem(SURNAME_KEY) || '');
	}

	return {
		subscribe,
		set: (value: string) => {
			if (browser) {
				localStorage.setItem(SURNAME_KEY, value);
			}
			set(value);
		}
	};
}

export const surname = createSurnameStore();

// Keep old functions for backwards compatibility
export function getSurname(): string {
	if (!browser) return '';
	return localStorage.getItem(SURNAME_KEY) || '';
}

export function setSurname(value: string): void {
	surname.set(value);
}
