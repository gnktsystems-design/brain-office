// Temas de sala (puros): tapetes em tons de joia, parede creme, madeira e filete dourado. Sementes consecutivas (slots vizinhos)
// recebem temas diferentes; a ordem da lista alterna famílias de cor de propósito.
import type { RoomTheme } from './api';

const THEMES: readonly RoomTheme[] = [
  { carpet: '#8f3246', carpet2: '#822b3f', wall: { base: '#f4e7d0', trim: '#8c5a35', pattern: 'wood_panel' }, accent: '#3f7fd8', deskVariant: 'wood', chairVariant: 'black' },
  { carpet: '#3a4f7c', carpet2: '#33466f', wall: { base: '#f1e6d3', trim: '#b58a3c', pattern: 'plain' }, accent: '#ec8a3c', deskVariant: 'dark', chairVariant: 'red' },
  { carpet: '#46705a', carpet2: '#3e6551', wall: { base: '#f0ead6', trim: '#7c5233', pattern: 'wood_panel' }, accent: '#4cae6a', deskVariant: 'wood', chairVariant: 'green' },
  { carpet: '#6a4872', carpet2: '#5f4067', wall: { base: '#f3e7e0', trim: '#8a3a48', pattern: 'stripes' }, accent: '#8d66cf', deskVariant: 'white', chairVariant: 'gray' },
  { carpet: '#a85f3d', carpet2: '#9b5535', wall: { base: '#f6e6cf', trim: '#8c5a35', pattern: 'plain' }, accent: '#e2604f', deskVariant: 'dark', chairVariant: 'black' },
  { carpet: '#35707a', carpet2: '#2e646d', wall: { base: '#efe8d6', trim: '#b58a3c', pattern: 'stripes' }, accent: '#36b0b0', deskVariant: 'wood', chairVariant: 'green' },
  { carpet: '#574c55', carpet2: '#4c424a', wall: { base: '#bd7f66', trim: '#5f3428', pattern: 'brick' }, accent: '#f2c14e', deskVariant: 'dark', chairVariant: 'red' },
  { carpet: '#a5506a', carpet2: '#99475f', wall: { base: '#f7e8df', trim: '#b58a3c', pattern: 'plain' }, accent: '#e47aa8', deskVariant: 'white', chairVariant: 'red' },
  { carpet: '#44659c', carpet2: '#3c5b8f', wall: { base: '#f2e7d3', trim: '#7c4a35', pattern: 'wood_panel' }, accent: '#5b8fe0', deskVariant: 'wood', chairVariant: 'blue' },
  { carpet: '#a37a36', carpet2: '#966e2e', wall: { base: '#f4e6cc', trim: '#8a3a48', pattern: 'stripes' }, accent: '#c9713f', deskVariant: 'dark', chairVariant: 'gray' },
];

export const THEME_COUNT = THEMES.length;

export function roomTheme(seed: number): RoomTheme {
  const n = THEMES.length;
  const t = THEMES[((Math.floor(seed) % n) + n) % n];
  return { ...t, wall: { ...t.wall } };
}
