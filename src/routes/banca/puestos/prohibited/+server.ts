import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

function isPositiveInteger(value: unknown): value is number {
	return Number.isInteger(value) && Number(value) > 0;
}

function isValidNumber(value: unknown): value is number {
	return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 99;
}

function isNonNegativeAmount(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export const POST: RequestHandler = async ({ request, cookies, fetch, locals }) => {
	const baseUrl = env.API_URL;
	const bankingId = Number(locals.user?.bankingId);
	const token = cookies.get('session_banca');
	const payload = await request.json().catch(() => null);

	if (!baseUrl || !isPositiveInteger(bankingId) || !token) {
		return json({ error: 'Unable to create prohibited numbers.' }, { status: 500 });
	}
	if (!payload || typeof payload !== 'object') {
		return json({ error: 'Invalid prohibited number.' }, { status: 400 });
	}
	if (
		!isValidNumber(payload.number) ||
		!isNonNegativeAmount(payload.amount) ||
		!isNonNegativeAmount(payload.starter) ||
		typeof payload.can_sell_after_amount !== 'boolean' ||
		typeof payload.by_amount !== 'boolean' ||
		typeof payload.by_percentage !== 'boolean'
	) {
		return json({ error: 'Invalid prohibited number fields.' }, { status: 400 });
	}

	let path: string;
	if (payload.scope === 'branch' && isPositiveInteger(payload.branch_id)) {
		path = `/number/prohibited/by-branch/${payload.branch_id}`;
	} else if (payload.scope === 'draw' && isPositiveInteger(payload.draw_schedule_id)) {
		path = `/number/prohibited/by-draw-schedule/${payload.draw_schedule_id}`;
	} else {
		return json({ error: 'Invalid prohibited number scope.' }, { status: 400 });
	}

	try {
		const response = await fetch(`${baseUrl}${path}`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`,
				'X-Auth-App': 'banca'
			},
			body: JSON.stringify({
				banking_id: bankingId,
				number: payload.number,
				amount: payload.amount,
				starter: payload.starter,
				can_sell_after_amount: payload.can_sell_after_amount,
				by_amount: payload.by_amount,
				by_percentage: payload.by_percentage
			})
		});
		const result = await response.json().catch(() => null);
		return json(result ?? { items: [] }, { status: response.ok ? 200 : response.status });
	} catch {
		return json({ error: 'Unable to create prohibited numbers.' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ request, cookies, fetch, locals }) => {
	const baseUrl = env.API_URL;
	const bankingId = Number(locals.user?.bankingId);
	const token = cookies.get('session_banca');
	const payload = await request.json().catch(() => null);

	if (!baseUrl || !isPositiveInteger(bankingId) || !token) {
		return json({ error: 'Unable to remove prohibited numbers.' }, { status: 500 });
	}
	if (!payload || typeof payload !== 'object' || !isValidNumber(payload.number)) {
		return json({ error: 'Invalid prohibited number.' }, { status: 400 });
	}

	let path: string;
	if (payload.scope === 'branch' && isPositiveInteger(payload.branch_id)) {
		path = `/number/prohibited/by-branch/${payload.branch_id}/${payload.number}`;
	} else if (payload.scope === 'draw' && isPositiveInteger(payload.draw_schedule_id)) {
		path = `/number/prohibited/by-draw-schedule/${payload.draw_schedule_id}/${payload.number}`;
	} else {
		return json({ error: 'Invalid prohibited number scope.' }, { status: 400 });
	}

	try {
		const response = await fetch(`${baseUrl}${path}`, {
			method: 'DELETE',
			headers: {
				Authorization: `Bearer ${token}`,
				'X-Auth-App': 'banca'
			}
		});
		const result = await response.json().catch(() => null);
		return json(result ?? { items: [] }, { status: response.ok ? 200 : response.status });
	} catch {
		return json({ error: 'Unable to remove prohibited numbers.' }, { status: 500 });
	}
};
