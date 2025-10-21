import type { CardInteraction } from '$lib/types';
import prisma from './PrismaContext';

export type InteractedCards = {
	name_id: number;
	categories: number[];
};

export async function getCardInteractions(
	userId: string,
	sex: string,
	cardIds: number[] | null = null
): Promise<InteractedCards[]> {
	let whereQuery: {
		user_id: string;
		id?: { in: number[] };
		names?: { sex: string };
	} = { user_id: userId };

	if (cardIds) {
		whereQuery = { ...whereQuery, id: { in: cardIds } };
	}

	if (sex && sex !== 'all') {
		whereQuery = { ...whereQuery, names: { sex: sex } };
	}

	const queryResult = await prisma.card_interactions.findMany({
		where: whereQuery,
		select: {
			name_id: true,
			names: {
				select: {
					name_categories: {
						select: { category_id: true }
					}
				}
			}
		}
	});

	// For custom names (negative IDs), we need to fetch categories separately
	const customNameIds = queryResult
		.filter(r => r.name_id && r.name_id < 0)
		.map(r => Math.abs(r.name_id!));

	const customNameCategories = customNameIds.length > 0
		? await prisma.custom_names.findMany({
			where: { id: { in: customNameIds } },
			select: {
				id: true,
				custom_name_categories: {
					select: { category_id: true }
				}
			}
		})
		: [];

	const customCategoriesMap = new Map(
		customNameCategories.map(cn => [
			-cn.id, // Store with negative ID
			cn.custom_name_categories.map(cnc => cnc.category_id)
		])
	);

	return queryResult.map((result) => ({
		name_id: result.name_id || -1,
		categories: result.name_id && result.name_id < 0
			? customCategoriesMap.get(result.name_id) ?? []
			: result.names?.name_categories.map((category) => category.category_id) ?? []
	}));
}

export async function getPartnerCardInteractions(
	userId: string,
	cardIds: number[]
): Promise<CardInteraction[]> {
	const result = await prisma.card_interactions.findMany({
		where: { user_id: userId, name_id: { in: cardIds } }
	});
	return result.map((interaction) => ({
		interactionId: interaction.id,
		userId: userId,
		lastChance: interaction.last_change === null ? true : interaction.last_change,
		cardId: interaction.name_id || -1,
		swipe: interaction.action as 'disliked' | 'liked' | 'superliked'
	}));
}

export async function deleteAllCardInteractions(sessionId: number): Promise<void> {
	await prisma.card_interactions.deleteMany({ where: { session_id: sessionId } });
}

export async function createInteraction(
	nameId: number,
	userId: string,
	sessionId: number,
	action: 'disliked' | 'liked' | 'superliked',
	categoryOrigin: string
): Promise<void> {
	// nameId can be negative for custom names (e.g., -8 refers to custom_names.id = 8)
	// We store everything in card_interactions table
	let existingInteractions = await getPartnerCardInteractions(userId, [nameId]);
	if (existingInteractions.length > 0) {
		await prisma.card_interactions.updateMany({
			where: { id: { in: existingInteractions.map((interaction) => interaction.interactionId) } },
			data: { last_change: false, action: action }
		});
		return;
	} else {
		await prisma.card_interactions.create({
			data: {
				name_id: nameId,
				user_id: userId,
				action: action,
				session_id: sessionId,
				last_change: categoryOrigin === 'XDP' ? false : true
			}
		});
	}
}

export async function getLikedByPartner(
	partnerUserId: string,
	sex: string
): Promise<CardInteraction[]> {
	let whereClause = { user_id: partnerUserId, OR: [{ action: 'liked' }, { action: 'superliked' }] };
	if (sex !== 'all') {
		whereClause = { ...whereClause, names: { sex: sex } };
	}
	const result = await prisma.card_interactions.findMany({
		where: whereClause
	});

	return result.map((interaction) => ({
		userId: interaction.user_id,
		cardId: interaction.name_id || -1,
		swipe: interaction.action as 'disliked' | 'liked' | 'superliked'
	}));
}

export async function isMatch(partnerUserId: string, cardId: number): Promise<boolean> {
	// cardId can be negative for custom names - stored directly in card_interactions
	const result = await prisma.card_interactions.findFirst({
		where: {
			user_id: partnerUserId,
			name_id: cardId,
			OR: [
				{ action: 'liked' },
				{ action: 'superliked' }
			]
		}
	});
	return result !== null;
}
