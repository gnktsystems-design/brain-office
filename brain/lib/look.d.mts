export interface Look { icon: string; color: string }
export const COLORS: string[];
export function subject(text: string): [RegExp, string, string] | undefined;
export function dress(projects: readonly { name: string; title: string }[], saved: Record<string, Look>): boolean;
