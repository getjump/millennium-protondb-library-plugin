import { appDetailsClasses } from '@steambrew/client';
import { getProtonTier, getProtonTiers } from './protondb';
import { TIER_COLORS, TIER_LABELS } from './styles';

declare const MainWindowBrowserManager: any;
declare const g_PopupManager: any;
declare const SteamClient: any;

const BADGE_CONTAINER_ID = 'protondb-badge-container';
const GRID_BADGE_CLASS = 'protondb-grid-badge';

function getCurrentAppId(): number {
	try {
		const pathname = MainWindowBrowserManager?.m_lastLocation?.pathname || '';
		const match = pathname.match(/\/library\/app\/(\d+)/);
		return match ? parseInt(match[1], 10) : 0;
	} catch {
		return 0;
	}
}

function getDesktopDoc(): Document | null {
	try {
		for (const [, popup] of g_PopupManager.m_mapPopups) {
			if (popup.m_strName?.startsWith('SP Desktop')) {
				return popup?.m_popup?.document ?? null;
			}
		}
	} catch { /* */ }
	return null;
}

async function waitForElement(doc: Document, selector: string, timeout = 5000): Promise<HTMLElement | null> {
	const start = Date.now();
	while (Date.now() - start < timeout) {
		const el = doc.querySelector(selector) as HTMLElement;
		if (el) return el;
		await new Promise(r => setTimeout(r, 100));
	}
	return null;
}

// ── Detail page badge (large, with icon) ──

function createBadgeElement(doc: Document, appId: number, tier: string): HTMLElement {
	const colors = TIER_COLORS[tier] || TIER_COLORS.pending;
	const label = TIER_LABELS[tier] || tier.toUpperCase();

	const badge = doc.createElement('div');
	badge.id = BADGE_CONTAINER_ID;
	Object.assign(badge.style, {
		position: 'absolute',
		top: '16px',
		left: '16px',
		zIndex: '20',
		display: 'flex',
		alignItems: 'center',
		gap: '8px',
		padding: '6px 14px',
		border: 'none',
		borderRadius: '2px',
		cursor: 'pointer',
		fontFamily: '"Motiva Sans", Arial, Helvetica, sans-serif',
		fontSize: '14px',
		fontWeight: 'bold',
		lineHeight: '1',
		textDecoration: 'none',
		background: colors.background,
		color: colors.color,
		outline: `2px solid ${colors.background}`,
		transition: 'filter 0.15s ease',
	});
	badge.title = `ProtonDB: ${label}`;

	const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('width', '20');
	svg.setAttribute('height', '20');
	svg.setAttribute('fill', 'currentColor');
	svg.style.flexShrink = '0';

	const circle = doc.createElementNS('http://www.w3.org/2000/svg', 'circle');
	circle.setAttribute('cx', '12');
	circle.setAttribute('cy', '12');
	circle.setAttribute('r', '2.5');
	svg.appendChild(circle);

	for (const rot of [0, 60, 120]) {
		const ellipse = doc.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
		ellipse.setAttribute('cx', '12');
		ellipse.setAttribute('cy', '12');
		ellipse.setAttribute('rx', '10');
		ellipse.setAttribute('ry', '4');
		ellipse.setAttribute('fill', 'none');
		ellipse.setAttribute('stroke', 'currentColor');
		ellipse.setAttribute('stroke-width', '1.2');
		if (rot > 0) ellipse.setAttribute('transform', `rotate(${rot} 12 12)`);
		svg.appendChild(ellipse);
	}

	badge.appendChild(svg);

	const span = doc.createElement('span');
	span.textContent = label;
	badge.appendChild(span);

	badge.addEventListener('mouseenter', () => { badge.style.filter = 'brightness(1.3)'; });
	badge.addEventListener('mouseleave', () => { badge.style.filter = ''; });
	badge.addEventListener('click', () => {
		try {
			SteamClient.System.OpenInSystemBrowser(`https://www.protondb.com/app/${appId}`);
		} catch (err) {
			console.error('[ProtonDB] Failed to open browser:', err);
		}
	});

	return badge;
}

async function injectBadge(doc: Document, appId: number) {
	const headerClass = appDetailsClasses?.Header;
	const selector = headerClass ? `.${headerClass}` : '[class*="Header"]';

	const target = await waitForElement(doc, selector);
	if (!target) {
		console.warn('[ProtonDB] Header not found, selector:', selector);
		return;
	}

	const pos = (doc.defaultView || window).getComputedStyle(target).position;
	if (pos !== 'relative' && pos !== 'absolute') {
		target.style.position = 'relative';
	}

	const tier = await getProtonTier(appId);
	if (!tier) {
		console.log(`[ProtonDB] No tier data for appId=${appId}`);
		return;
	}

	const badge = createBadgeElement(doc, appId, tier);
	target.appendChild(badge);

	console.log(`[ProtonDB] Badge injected: ${tier} for appId=${appId}`);
}

// ── Grid tile badges (compact strip at bottom) ──

function createGridBadge(doc: Document, tier: string): HTMLElement {
	const colors = TIER_COLORS[tier] || TIER_COLORS.pending;
	const label = TIER_LABELS[tier] || tier.toUpperCase();

	const badge = doc.createElement('div');
	badge.className = GRID_BADGE_CLASS;
	Object.assign(badge.style, {
		position: 'absolute',
		bottom: '0',
		left: '0',
		right: '0',
		zIndex: '20',
		padding: '2px 0',
		textAlign: 'center',
		fontFamily: '"Motiva Sans", Arial, Helvetica, sans-serif',
		fontSize: '10px',
		fontWeight: 'bold',
		lineHeight: '1',
		background: colors.background,
		color: colors.color,
		opacity: '0.9',
	});
	badge.textContent = label;

	return badge;
}

function getAppIdFromTile(tile: HTMLElement): number {
	const img = tile.querySelector('img[src*="/assets/"]') as HTMLImageElement | null;
	if (!img) return 0;
	const match = (img.src || '').match(/\/assets\/(\d+)\//);
	return match ? parseInt(match[1], 10) : 0;
}

async function processGridTiles(doc: Document) {
	const imgs = doc.querySelectorAll('img[src*="/assets/"][src*="library_"]') as NodeListOf<HTMLImageElement>;
	if (!imgs.length) return;

	// Exclude images inside the app details header
	const headerClass = appDetailsClasses?.Header;
	const headerEl = headerClass ? doc.querySelector(`.${headerClass}`) : null;

	const tiles: { tile: HTMLElement; appId: number }[] = [];
	for (const img of imgs) {
		const tile = img.parentElement?.parentElement;
		if (!tile || tile.querySelector(`.${GRID_BADGE_CLASS}`)) continue;
		if (headerEl && headerEl.contains(tile)) continue;

		const appId = getAppIdFromTile(tile);
		if (appId) tiles.push({ tile, appId });
	}

	if (!tiles.length) return;

	// Batch fetch all tiers at once
	const tiers = await getProtonTiers(tiles.map(t => t.appId));

	for (const { tile, appId } of tiles) {
		const tier = tiers.get(appId);
		if (!tier || tile.querySelector(`.${GRID_BADGE_CLASS}`)) continue;

		const badge = createGridBadge(doc, tier);
		tile.appendChild(badge);
	}
}

function setupGridObserver(doc: Document) {
	let debounceTimer: ReturnType<typeof setTimeout> | null = null;

	const observer = new MutationObserver(() => {
		if (debounceTimer) clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => processGridTiles(doc), 200);
	});

	observer.observe(doc.body, { childList: true, subtree: true });

	// Initial pass
	processGridTiles(doc);

	return observer;
}

// ── Main ──

export default async function PluginMain(): Promise<void> {
	console.log('[ProtonDB] Plugin loaded');

	while (typeof MainWindowBrowserManager === 'undefined' || typeof g_PopupManager === 'undefined') {
		await new Promise(r => setTimeout(r, 200));
	}

	let doc: Document | null = null;
	for (let i = 0; i < 100; i++) {
		doc = getDesktopDoc();
		if (doc?.body) break;
		await new Promise(r => setTimeout(r, 200));
	}

	if (!doc?.body) {
		console.error('[ProtonDB] Could not find desktop document');
		return;
	}

	const desktopDoc = doc;
	console.log('[ProtonDB] Desktop document ready');

	// ── Detail page badge ──
	let currentAppId = 0;

	const checkAndInject = async () => {
		try {
			const appId = getCurrentAppId();
			const badgeExists = !!desktopDoc.getElementById(BADGE_CONTAINER_ID);
			if (appId === currentAppId && badgeExists) return;

			desktopDoc.getElementById(BADGE_CONTAINER_ID)?.remove();
			currentAppId = appId;

			if (!appId) return;

			console.log('[ProtonDB] Navigated to app:', appId);
			await injectBadge(desktopDoc, appId);
		} catch (err) {
			console.error('[ProtonDB] checkAndInject error:', err);
		}
	};

	const onFinishedRequest = () => {
		const appId = getCurrentAppId();
		if (appId !== currentAppId) {
			desktopDoc.getElementById(BADGE_CONTAINER_ID)?.remove();
		}
		checkAndInject();
	};
	MainWindowBrowserManager.m_browser.on('finished-request', onFinishedRequest);
	checkAndInject();

	// ── Grid tile badges ──
	setupGridObserver(desktopDoc);

	console.log('[ProtonDB] Setup complete');
}
