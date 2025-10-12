import type { Card, Match } from '$lib/types';
import { getLikedByPartner } from './CardInteractionRepository';
import prisma from './PrismaContext';
import { getSessions } from './SessionRepository';

export async function getNextCards(
	userId: string,
	partnerUserId: string,
	letterCode: string,
	take: number,
	sex: string
): Promise<Card[]> {
	let response = [];
	const interactedCards = await getIntercatedCards(userId, letterCode, sex);

	const whereClause =
		sex === 'all'
			? {
					id: { notIn: interactedCards }
				}
			: {
					id: { notIn: interactedCards },
					sex: { in: ['all', sex] }
				};

	// Fetch custom names for the session first
	const sessions = await getSessions(userId);
	let customNamesCards: Card[] = [];

	if (sessions && sessions.length > 0) {
		const sessionId = sessions[0].id;

		// Get IDs of custom names already interacted with (stored as negative IDs in card_interactions)
		const interactedCustomNames = await prisma.card_interactions.findMany({
			where: {
				user_id: userId,
				session_id: sessionId,
				name_id: { lt: 0 } // Negative IDs are custom names
			},
			select: { name_id: true }
		});
		// Convert negative IDs back to positive custom name IDs
		const interactedCustomNameIds = interactedCustomNames.map(i => Math.abs(i.name_id || 0)).filter(id => id > 0);

		const customNames = await prisma.custom_names.findMany({
			where: {
				session_id: sessionId,
				id: { notIn: interactedCustomNameIds }, // Filter out already swiped
				custom_name_categories: { some: { categories: { letter_code: letterCode } } },
				...(sex !== 'all' ? { sex: { in: ['all', sex] } } : {})
			},
			include: { custom_name_categories: { include: { categories: { select: { letter_code: true } } } } }
		});

		customNamesCards = customNames.map((customName) => ({
			id: -customName.id, // Use negative ID to distinguish from regular names
			name: customName.name,
			meaning: customName.meaning ?? '',
			description: '',
			origin: customName.origin ?? '',
			countries: customName.custom_name_categories
				.map((cnc) => cnc.categories.letter_code)
				.filter((code): code is string => code !== null)
				.filter((code) => code[0] !== 'X'),
			partnerInteraction: null
		}));
	}

	// Adjust take parameter to account for custom names
	const remainingSlots = Math.max(0, take - customNamesCards.length);

	// Fetch regular names only if we have remaining slots
	if (letterCode.toUpperCase() === 'XDP') {
		const partnerInteractions = await getLikedByPartner(partnerUserId || '', sex);
		const partnerInteractedCards = partnerInteractions.map((interaction) => interaction.cardId);

		response = await prisma.names.findMany({
			where: { AND: [{ id: { in: partnerInteractedCards } }, { id: { notIn: interactedCards } }] },
			distinct: ['id'],
			orderBy: { id: 'asc' },
			take: remainingSlots,
			include: { name_categories: { include: { categories: { select: { letter_code: true } } } } }
		});
	} else {
		response = await prisma.names.findMany({
			where: {
				...whereClause,
				name_categories: { some: { categories: { letter_code: letterCode } } }
			},
			distinct: ['id'],
			orderBy: [{ popular: 'desc' }, { id: 'asc' }],
			take: remainingSlots,
			include: { name_categories: { include: { categories: { select: { letter_code: true } } } } }
		});
	}

	const regularCards = response.map((name) => ({
		id: name.id,
		name: name.name,
		meaning: name.meaning ?? '',
		description: name.description ?? '',
		origin: name.origin ?? '',
		countries: name.name_categories
			.map((nc) => nc.categories.letter_code)
			.filter((code): code is string => code !== null)
			.filter((code) => code[0] !== 'X'),
		partnerInteraction: null
	}));

	// Combine and return
	return [...customNamesCards, ...regularCards];
}

export type Name = {
	name_id: number;
	name: string;
};

export async function getNames(nameIds: number[]): Promise<Match[]> {
	// Separate regular names (positive IDs) and custom names (negative IDs)
	const regularNameIds = nameIds.filter(id => id > 0);
	const customNameIds = nameIds.filter(id => id < 0).map(id => Math.abs(id));

	// Fetch regular names
	const names = await prisma.names.findMany({
		where: {
			id: { in: regularNameIds }
		},
		distinct: ['id'],
		orderBy: { name: 'asc' },
		include: { name_categories: { include: { categories: { select: { letter_code: true } } } } }
	});

	// Fetch custom names
	const customNames = await prisma.custom_names.findMany({
		where: {
			id: { in: customNameIds }
		},
		orderBy: { name: 'asc' },
		include: { custom_name_categories: { include: { categories: { select: { letter_code: true } } } } }
	});

	// Map regular names
	const regularMatches = names.map((name) => ({
		cardId: name.id,
		name: name.name,
		meaning: name.meaning ?? '',
		description: name.description ?? '',
		origin: name.origin ?? '',
		countries: name.name_categories
			.map((nc) => nc.categories.letter_code)
			.filter((code): code is string => code !== null),
		superMatch: false
	}));

	// Map custom names (with negative IDs)
	const customMatches = customNames.map((customName) => ({
		cardId: -customName.id,
		name: customName.name,
		meaning: customName.meaning ?? '',
		description: '',
		origin: customName.origin ?? '',
		countries: customName.custom_name_categories
			.map((cnc) => cnc.categories.letter_code)
			.filter((code): code is string => code !== null),
		superMatch: false
	}));

	return [...regularMatches, ...customMatches];
}

async function getIntercatedCards(
	userId: string,
	category: string,
	sex: string
): Promise<number[]> {
	let cardInteractions: { name_id: number | null }[];

	if (category.toUpperCase() === 'XDP') {
		cardInteractions = await prisma.card_interactions.findMany({
			where:
				sex === 'all'
					? {
							user_id: userId,
							OR: [{ last_change: false }, { action: 'liked' }, { action: 'superliked' }]
						}
					: {
							user_id: userId,
							names: { sex: { in: ['all', sex] } },
							OR: [{ last_change: false }, { action: 'liked' }, { action: 'superliked' }]
						},
			select: { name_id: true }
		});
	} else {
		cardInteractions = await prisma.card_interactions.findMany({
			where:
				sex === 'all'
					? { user_id: userId }
					: { user_id: userId, names: { sex: { in: ['all', sex] } } },
			select: { name_id: true }
		});
	}
	return cardInteractions.map((interaction) => interaction.name_id || -1);
}
