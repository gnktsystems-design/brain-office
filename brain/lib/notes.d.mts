export interface Item { text: string; done: boolean }
export interface Note {
  name: string; title: string; status: string; path: string; protected: boolean; hidden: boolean; when: string;
  checklist: Item[]; stopped: string; next: string; links: string[];
}
export interface Project extends Note { text: string; file: string; changed: number }
export interface General { name: string; title: string; when: string; file: string; text: string }
export const BRAIN_DIR: string;
export function validName(n: string): boolean;
export function parseNote(text: string, name: string): Note;
export function readProjects(dir?: string): Project[];
export function readGeneral(dir?: string): General[];
export function setItem(text: string, item: string, done: boolean): string | null;
export function setHidden(text: string, hidden: boolean): string;
export function normal(p: string): string;
export function inside(p: string, base: string): boolean;
export function projectOf<T extends { path: string }>(path: string, projects: readonly T[]): T | undefined;
export function git(args: string[], dir?: string): Promise<string>;
