export const PLAYER_COLORS = ['#e5484d', '#3e8ef7', '#30a46c', '#f5a524'] as const;

export const colorOf = (index: number): string => PLAYER_COLORS[index % PLAYER_COLORS.length]!;
