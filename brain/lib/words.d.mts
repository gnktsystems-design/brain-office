export type SectionKind = 'stopped' | 'next' | 'goal' | 'decisions' | '';
export function plain(s: string): string;
export function sectionKind(title: string): SectionKind;
export function isLinksLine(l: string): boolean;
