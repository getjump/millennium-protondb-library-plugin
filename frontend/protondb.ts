import { callable } from '@steambrew/client';

const fetchTiersBatch = callable<[{ appIds: string }], string>('get_proton_tiers_batch');

const sessionCache = new Map<number, string>();

export async function getProtonTiers(appIds: number[]): Promise<Map<number, string>> {
	const result = new Map<number, string>();
	const uncached: number[] = [];

	for (const id of appIds) {
		const cached = sessionCache.get(id);
		if (cached) {
			result.set(id, cached);
		} else {
			uncached.push(id);
		}
	}

	if (uncached.length === 0) return result;

	try {
		const raw = await fetchTiersBatch({ appIds: uncached.join(',') });
		const data: Record<string, string> = JSON.parse(raw);
		for (const [id, tier] of Object.entries(data)) {
			const appId = parseInt(id, 10);
			sessionCache.set(appId, tier);
			result.set(appId, tier);
		}
	} catch (err) {
		console.error('[ProtonDB] Batch fetch error:', err);
	}

	return result;
}

export async function getProtonTier(appId: number): Promise<string | null> {
	const result = await getProtonTiers([appId]);
	return result.get(appId) ?? null;
}
