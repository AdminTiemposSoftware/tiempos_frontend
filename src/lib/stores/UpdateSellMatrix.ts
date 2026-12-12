import { writable } from 'svelte/store';

export const sellingMatrix = writable(Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i, 0])));
export const reventadoSellingMatrix = writable(Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i, 0])));
export const total = writable(0);
export const prohibitedNumbers = writable<{ id: number, number: number, amount: number, starter: number, can_sell_after_amount: boolean, by_amount: boolean, by_percentage: boolean }[]>([]);
