import {
	getCardInteractions,
	getLikedByPartner,
	getPartnerCardInteractions,
	type InteractedCards
} from '$lib/server/CardInteractionRepository';
import { getCategories } from '$lib/server/CategoryRepository';
import type { CategoryProgress } from '$lib/types';
import { SessionService } from './SessionService';
import prisma from '$lib/server/PrismaContext';

export class CategoryService {
	private sessionService: SessionService;

	constructor(sessionService: SessionService) {
		this.sessionService = sessionService;
	}

	async getCategories(set: string, sex: string, userId: string): Promise<CategoryProgress[]> {
		const categories = await getCategories(set, userId);
		const interactedCards = await getCardInteractions(userId, sex);

		let categoryProgress: CategoryProgress[] = await this.#calculateCountryCategoryProgress(
			interactedCards,
			categories,
			sex,
			userId
		);
		categoryProgress = this.#calculateMixedCategoryProgress(categoryProgress, interactedCards);
		if (set === 'popular' || set === 'quick') {
			categoryProgress = await this.#enhanceWithPartnerCategory(userId, categoryProgress, sex);
		}

		return categoryProgress;
	}

	async #enhanceWithPartnerCategory(
		userId: string,
		categoryProgress: CategoryProgress[],
		sex: string
	) {
		const session = await this.sessionService.getSessionByUserId(userId);
		const partnerUserId = this.sessionService.getPartnerUserId(userId, session);
		const partnerInteractions = await getLikedByPartner(partnerUserId || '', sex);
		let ownInteractions = await getPartnerCardInteractions(
			userId,
			partnerInteractions.map((i) => i.cardId)
		);
		ownInteractions = ownInteractions.filter(
			(i) => i.swipe == 'liked' || i.swipe == 'superliked' || !i.lastChance
		);

		const index = categoryProgress.findIndex((c) => c.letterCode === 'XDP');
		if (index === -1) {
			return categoryProgress;
		}

		categoryProgress[index].totalCards = partnerInteractions.length;
		categoryProgress[index].swipedCards = ownInteractions.length;

		return categoryProgress;
	}

	async #calculateCountryCategoryProgress(
		interactedCards: InteractedCards[],
		categories: {
			name: string;
			id: number;
			letter_code: string | null;
			total_cards: number | null;
			total_male_cards: number;
			total_female_cards: number;
			icon_class: string;
			visible: boolean | null;
		}[],
		sex: string,
		userId: string
	) {
		// Get user's session to count custom names
		const session = await this.sessionService.getSessionByUserId(userId);
		const sessionId = session?.id;

		// Get custom name counts per category
		const customNameCounts = sessionId
			? await this.#getCustomNameCountsPerCategory(sessionId, sex)
			: new Map<number, number>();

		const categoryProgress: CategoryProgress[] = categories.map((category) => ({
			name: category.name,
			letterCode: category.letter_code ?? '',
			totalCards: this.#getTotalCards(sex, category) + (customNameCounts.get(category.id) || 0),
			swipedCards: this.#calculateCardCountForCategory(interactedCards, category.id),
			iconClass: category.icon_class,
			id: category.id
		}));
		return categoryProgress;
	}

	#getTotalCards(
		sex: string,
		category: {
			name: string;
			id: number;
			letter_code: string | null;
			total_cards: number | null;
			total_male_cards: number;
			total_female_cards: number;
			visible: boolean | null;
		}
	): number {
		if (sex === 'male') {
			return category.total_male_cards;
		} else if (sex == 'female') {
			return category.total_female_cards;
		}

		return category.total_cards ?? 0;
	}

	#calculateMixedCategoryProgress(
		categoryProgress: CategoryProgress[],
		interactedCards: InteractedCards[]
	) {
		const mixedCategoryId = 1;
		const mixedCategory = categoryProgress.find((category) => category.id === mixedCategoryId);
		if (mixedCategory) {
			mixedCategory.swipedCards = interactedCards.length;
		}

		return categoryProgress;
	}

	#calculateCardCountForCategory(interactedCards: InteractedCards[], categoryId: number) {
		const interactedCardsInCategory = interactedCards.filter((card) =>
			card.categories.includes(categoryId)
		);
		return interactedCardsInCategory.length;
	}

	async #getCustomNameCountsPerCategory(sessionId: number, sex: string): Promise<Map<number, number>> {
		// This counts ALL custom names in the session (not filtered by user interactions)
		// This is correct because we want to show the total available names, not just unswipped ones
		const customNames = await prisma.custom_names.findMany({
			where: {
				session_id: sessionId,
				...(sex !== 'all' ? { sex: { in: ['all', sex] } } : {})
			},
			include: {
				custom_name_categories: {
					select: { category_id: true }
				}
			}
		});

		// Count custom names per category
		const countsMap = new Map<number, number>();
		for (const customName of customNames) {
			for (const cnc of customName.custom_name_categories) {
				const currentCount = countsMap.get(cnc.category_id) || 0;
				countsMap.set(cnc.category_id, currentCount + 1);
			}
		}

		return countsMap;
	}
}
