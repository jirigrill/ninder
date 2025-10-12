import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireAuth } from '$lib/server/auth-middleware';
import { createCustomName, getCustomNamesCount, type CreateCustomNameInput } from '$lib/server/CustomNamesRepository';
import { getSessions } from '$lib/server/SessionRepository';

export const POST: RequestHandler = async (event) => {
	try {
		const user = requireAuth(event);
		const body = await event.request.json();

		// Validate required fields
		if (!body.name || !body.sex || !body.categoryIds || !Array.isArray(body.categoryIds)) {
			return json({ error: 'Missing required fields: name, sex, categoryIds' }, { status: 400 });
		}

		// Get user's active session
		const sessions = await getSessions(user.username);
		if (!sessions || sessions.length === 0) {
			return json({ error: 'No active session found' }, { status: 400 });
		}

		const session = sessions[0];

		// Create custom name
		const input: CreateCustomNameInput = {
			name: body.name,
			sex: body.sex,
			meaning: body.meaning,
			origin: body.origin,
			sessionId: session.id,
			createdBy: user.username,
			categoryIds: body.categoryIds
		};

		const customNameId = await createCustomName(input);

		return json({
			success: true,
			customNameId,
			message: 'Custom name added successfully'
		}, { status: 201 });

	} catch (error: any) {
		console.error('Error creating custom name:', error);
		return json({ error: error.message || 'Failed to create custom name' }, { status: 500 });
	}
};

export const GET: RequestHandler = async (event) => {
	try {
		const user = requireAuth(event);

		// Get user's active session
		const sessions = await getSessions(user.username);
		if (!sessions || sessions.length === 0) {
			return json({ error: 'No active session found' }, { status: 400 });
		}

		const session = sessions[0];

		// Get count of custom names
		const count = await getCustomNamesCount(session.id);

		return json({ count }, { status: 200 });

	} catch (error: any) {
		console.error('Error getting custom names count:', error);
		return json({ error: error.message || 'Failed to get custom names count' }, { status: 500 });
	}
};
