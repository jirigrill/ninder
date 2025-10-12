<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { secureAuth } from '$lib/auth-secure';
	import { getCategories } from '$lib/client/CategoryClient';
	import { onMount } from 'svelte';
	import type { Category } from '$lib/types';

	let { onSuccess }: { onSuccess?: () => void } = $props();

	let open = $state(false);
	let name = $state('');
	let sex = $state<'male' | 'female' | 'all'>('all');
	let meaning = $state('');
	let categories = $state<Category[]>([]);
	let selectedCategories = $state<number[]>([]);
	let isSubmitting = $state(false);
	let isLoadingCategories = $state(true);
	let error = $state('');
	let success = $state(false);

	onMount(async () => {
		try {
			// Load both countries and popular categories (like "Grills")
			const [countriesData, popularData] = await Promise.all([
				getCategories('all', 'countries'),
				getCategories('all', 'popular')
			]);
			// Combine and deduplicate by id
			const allCategories = [...countriesData, ...popularData];
			const uniqueCategories = Array.from(
				new Map(allCategories.map(cat => [cat.id, cat])).values()
			);
			// Sort alphabetically by name
			categories = uniqueCategories.sort((a, b) => a.name.localeCompare(b.name));
		} catch (err) {
			console.error('Failed to load categories:', err);
			error = 'Failed to load categories';
		} finally {
			isLoadingCategories = false;
		}
	});

	async function handleSubmit() {
		error = '';
		success = false;

		if (!name.trim()) {
			error = 'Name is required';
			return;
		}

		if (selectedCategories.length === 0) {
			error = 'Please select at least one category';
			return;
		}

		isSubmitting = true;

		try {
			const user = secureAuth.getCurrentUser();
			if (!user) {
				error = 'You must be logged in';
				return;
			}

			const response = await fetch('/api/custom-names', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...secureAuth.getAuthHeader()
				},
				body: JSON.stringify({
					name: name.trim(),
					sex,
					meaning: meaning.trim() || undefined,
					categoryIds: selectedCategories
				})
			});

			const data = await response.json();

			if (!response.ok) {
				error = data.error || 'Failed to add custom name';
				return;
			}

			success = true;
			// Reset form
			name = '';
			sex = 'all';
			meaning = '';
			selectedCategories = [];

			setTimeout(() => {
				open = false;
				success = false;
				if (onSuccess) onSuccess();
			}, 1500);
		} catch (err: any) {
			error = err.message || 'An error occurred';
		} finally {
			isSubmitting = false;
		}
	}

	function toggleCategory(categoryId: number) {
		if (selectedCategories.includes(categoryId)) {
			selectedCategories = selectedCategories.filter((id) => id !== categoryId);
		} else {
			selectedCategories = [...selectedCategories, categoryId];
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger asChild let:builder>
		<Button builders={[builder]} class="w-full">
			<i class="fa-solid fa-plus mr-2"></i>
			Add Custom Name
		</Button>
	</Dialog.Trigger>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>Add Custom Name</Dialog.Title>
			<Dialog.Description>Add a custom name that will appear for both partners in your session</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-4 py-4">
			<!-- Name Input -->
			<div class="grid gap-2">
				<label for="name" class="text-sm font-medium">Name *</label>
				<Input
					id="name"
					bind:value={name}
					placeholder="Enter name"
					maxlength="50"
					disabled={isSubmitting}
				/>
			</div>

			<!-- Gender Selection -->
			<div class="grid gap-2">
				<div class="text-sm font-medium">Gender *</div>
				<div class="flex gap-2">
					<Button
						type="button"
						variant={sex === 'male' ? 'default' : 'outline'}
						class="flex-1"
						onclick={() => (sex = 'male')}
						disabled={isSubmitting}
					>
						Male
					</Button>
					<Button
						type="button"
						variant={sex === 'female' ? 'default' : 'outline'}
						class="flex-1"
						onclick={() => (sex = 'female')}
						disabled={isSubmitting}
					>
						Female
					</Button>
					<Button
						type="button"
						variant={sex === 'all' ? 'default' : 'outline'}
						class="flex-1"
						onclick={() => (sex = 'all')}
						disabled={isSubmitting}
					>
						Unisex
					</Button>
				</div>
			</div>

			<!-- Categories Selection -->
			<div class="grid gap-2">
				<div class="text-sm font-medium">Categories * (select one or more)</div>
				{#if isLoadingCategories}
					<div class="border rounded p-4 text-center text-sm text-gray-500">
						<i class="fa-solid fa-circle-notch fa-spin mr-2"></i>
						Loading categories...
					</div>
				{:else if categories.length === 0}
					<div class="border rounded p-4 text-center text-sm text-gray-500">
						No categories available
					</div>
				{:else}
					<div class="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded p-2">
						{#each categories.filter((c) => c.letterCode && c.letterCode[0] !== 'X') as category}
							<Button
								type="button"
								variant={selectedCategories.includes(category.id) ? 'default' : 'outline'}
								class="text-sm h-auto py-2"
								onclick={() => toggleCategory(category.id)}
								disabled={isSubmitting}
							>
								{category.name}
							</Button>
						{/each}
					</div>
				{/if}
			</div>

			<!-- Meaning Input -->
			<div class="grid gap-2">
				<label for="meaning" class="text-sm font-medium">Meaning (optional)</label>
				<Input
					id="meaning"
					bind:value={meaning}
					placeholder="Enter meaning"
					disabled={isSubmitting}
				/>
			</div>

			<!-- Error Message -->
			{#if error}
				<div class="text-sm text-red-600 bg-red-50 p-2 rounded">
					{error}
				</div>
			{/if}

			<!-- Success Message -->
			{#if success}
				<div class="text-sm text-green-600 bg-green-50 p-2 rounded">
					<i class="fa-solid fa-check mr-2"></i>
					Custom name added successfully!
				</div>
			{/if}
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)} disabled={isSubmitting}>
				Cancel
			</Button>
			<Button onclick={handleSubmit} disabled={isSubmitting || success}>
				{#if isSubmitting}
					<i class="fa-solid fa-circle-notch fa-spin mr-2"></i>
					Adding...
				{:else if success}
					<i class="fa-solid fa-check mr-2"></i>
					Added!
				{:else}
					Add Name
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
