export const TIER_COLORS: Record<string, { background: string; color: string }> = {
	native:   { background: 'rgb(50, 180, 50)',   color: '#000' },
	platinum: { background: 'rgb(180, 199, 220)', color: '#000' },
	gold:     { background: 'rgb(207, 181, 59)',  color: '#000' },
	silver:   { background: 'rgb(166, 166, 166)', color: '#000' },
	bronze:   { background: 'rgb(205, 127, 50)',  color: '#000' },
	borked:   { background: 'rgb(255, 0, 0)',     color: '#000' },
	pending:  { background: 'rgb(68, 68, 68)',    color: '#fff' },
};

export const TIER_LABELS: Record<string, string> = {
	native:   'NATIVE',
	platinum: 'PLATINUM',
	gold:     'GOLD',
	silver:   'SILVER',
	bronze:   'BRONZE',
	borked:   'BORKED',
	pending:  'PENDING',
};
