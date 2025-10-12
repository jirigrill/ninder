import prisma from './PrismaContext';

const MAX_CUSTOM_NAMES_PER_SESSION = 50;

export interface CreateCustomNameInput {
	name: string;
	sex: 'male' | 'female' | 'all';
	meaning?: string;
	origin?: string;
	sessionId: number;
	createdBy: string;
	categoryIds: number[];
}

export async function createCustomName(input: CreateCustomNameInput): Promise<number> {
	// Check if session has reached the limit
	const count = await prisma.custom_names.count({
		where: { session_id: input.sessionId }
	});

	if (count >= MAX_CUSTOM_NAMES_PER_SESSION) {
		throw new Error(`Maximum of ${MAX_CUSTOM_NAMES_PER_SESSION} custom names per session reached`);
	}

	// Validate name length
	if (input.name.length < 2 || input.name.length > 50) {
		throw new Error('Name must be between 2 and 50 characters');
	}

	// Validate name contains only letters, spaces, hyphens, and apostrophes
	if (!/^[a-zA-ZÀ-ÿ\s\-']+$/.test(input.name)) {
		throw new Error('Name can only contain letters, spaces, hyphens, and apostrophes');
	}

	// Check if name already exists in this session (case-insensitive)
	const existingName = await prisma.custom_names.findFirst({
		where: {
			session_id: input.sessionId,
			name: {
				equals: input.name.trim(),
				mode: 'insensitive'
			}
		}
	});

	if (existingName) {
		throw new Error('This name has already been added to your session');
	}

	// Create custom name with categories
	const customName = await prisma.custom_names.create({
		data: {
			name: input.name.trim(),
			sex: input.sex,
			meaning: input.meaning?.trim() || null,
			origin: input.origin?.trim() || null,
			session_id: input.sessionId,
			created_by: input.createdBy,
			custom_name_categories: {
				create: input.categoryIds.map((categoryId) => ({
					category_id: categoryId
				}))
			}
		}
	});

	return customName.id;
}

export async function getCustomNamesBySession(sessionId: number) {
	return await prisma.custom_names.findMany({
		where: { session_id: sessionId },
		include: {
			custom_name_categories: {
				include: {
					categories: true
				}
			}
		},
		orderBy: { created_at: 'desc' }
	});
}

export async function getCustomNamesCount(sessionId: number): Promise<number> {
	return await prisma.custom_names.count({
		where: { session_id: sessionId }
	});
}
