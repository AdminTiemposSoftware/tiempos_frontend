import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, cookies, fetch, locals }) => {
	const baseUrl = env.API_URL;
	const bankingId = locals.user?.bankingId;
	const token = cookies.get('session_banca');

	if (!baseUrl || !bankingId || !token) {
		return json({ error: 'Unable to load prohibited numbers.' }, { status: 500 });
	}

	try {
		const response = await fetch(`${baseUrl}/number/prohibited/by-branch/${params.id}`, {
            headers: {
                Authorization:
                    `Bearer ${token}`,
                'X-Auth-App': 'banca'
            }
		});
		const payload = await response.json().catch(() => null);
		return json(payload ?? { items: [] }, { status: response.ok ? 200 : response.status });
	} catch {
		return json({ error: 'Unable to load prohibited numbers.' }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ params, request, cookies, fetch, locals }) => {
	const baseUrl = env.API_URL;
	const bankingId = locals.user?.bankingId;
	const token = cookies.get('session_banca');

	if (!baseUrl || !bankingId || !token) {
		return json({ error: 'Unable to save prohibited number.' }, { status: 500 });
	}

	const payload = await request.json().catch(() => null);
	if (!payload || typeof payload !== 'object') {
		return json({ error: 'Invalid prohibited number.' }, { status: 400 });
	}

	try {
		const response = await fetch(`${baseUrl}/number/prohibited/by-draw-schedule-branch`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`,
				'X-Auth-App': 'banca'
			},
			body: JSON.stringify({
				...payload,
				banking_id: Number(locals.user?.bankingId),
				branch_id: Number(params.id)
			})
		});
		const result = await response.json().catch(() => null);
		return json(result ?? { items: [] }, { status: response.ok ? 200 : response.status });
	} catch {
		return json({ error: 'Unable to save prohibited number.' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params, request, cookies, fetch, locals }) => {
	const baseUrl = env.API_URL;
	const bankingId = locals.user?.bankingId;
	const token = cookies.get('session_banca');

	if (!baseUrl || !bankingId || !token) {
		return json({ error: 'Unable to remove prohibited number.' }, { status: 500 });
	}

	const payload = await request.json().catch(() => null);
	const number = Number(payload?.number);
	if (!Number.isInteger(number) || number < 0 || number > 100) {
		return json({ error: 'Invalid prohibited number.' }, { status: 400 });
	}

	let path: string;
	if (payload?.scope === 'draw') {
		const drawScheduleId = Number(payload?.draw_schedule_id);
		const prohibitedId = Number(payload?.prohibited_id);
		if (!Number.isInteger(drawScheduleId) || drawScheduleId <= 0) {
			return json({ error: 'Invalid draw schedule.' }, { status: 400 });
		}
		if (!Number.isInteger(prohibitedId) || prohibitedId <= 0) {
			return json({ error: 'Invalid prohibited number ID.' }, { status: 400 });
		}
		path = `by-draw-schedule-branch/${drawScheduleId}/${params.id}/${prohibitedId}`;
	} else if (payload?.scope === 'branch') {
		path = `by-branch/${params.id}/${number}`;
	} else {
		return json({ error: 'Invalid removal scope.' }, { status: 400 });
	}

	try {
		const response = await fetch(`${baseUrl}/number/prohibited/${path}`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}`, 'X-Auth-App': 'banca' }
		});
		const result = await response.json().catch(() => null);
		return json(result ?? { items: [] }, { status: response.ok ? 200 : response.status });
	} catch {
		return json({ error: 'Unable to remove prohibited number.' }, { status: 500 });
	}
};
