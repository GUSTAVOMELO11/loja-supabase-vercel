/**
 * Ícones vetoriais próprios para características de produto (ex.: Praxis Petit).
 * Mesma grade 24×24 e traço arredondado da biblioteca Lucide, então respeitam tamanho, cor e espessura
 * como os demais ícones do seletor. Sem arquivos de imagem: só SVG inline.
 */
import { createLucideIcon } from 'lucide-react';

/** Mini máquina de lavar: painel com indicadores de programas e tambor frontal com água. */
export const WasherPrograms = createLucideIcon('washer-programs', [
  ['rect', { x: '3.5', y: '2', width: '17', height: '20', rx: '2.75', key: 'body' }],
  ['path', { d: 'M7 5.5h.01M9.5 5.5h.01M12 5.5h.01M14.5 5.5h.01M17 5.5h.01', key: 'leds' }],
  ['circle', { cx: '12', cy: '14', r: '5', key: 'drum' }],
  ['path', { d: 'M8.2 15c1.27-.9 2.53-.9 3.8 0s2.53.9 3.8 0', key: 'water' }],
]);

/** Cronômetro com linhas de velocidade (lavagem rápida). */
export const FastTimer = createLucideIcon('fast-timer', [
  ['path', { d: 'M9.2 8.2A7.5 7.5 0 1 1 9.2 18.8', key: 'dial' }],
  ['path', { d: 'M14.5 6V3M12.25 3h4.5', key: 'crown' }],
  ['path', { d: 'm14.5 13.5 2.8-2.8', key: 'hand' }],
  ['path', { d: 'M3.5 10.25h4M2 13.5h4.5M3.5 16.75h3.5', key: 'speed' }],
]);

/** Alto-falante com ondas curtas (motor silencioso). */
export const QuietSpeaker = createLucideIcon('quiet-speaker', [
  ['path', { d: 'M3 9.75A1.75 1.75 0 0 1 4.75 8H7l4.5-3.75v15.5L7 16H4.75A1.75 1.75 0 0 1 3 14.25z', key: 'cone' }],
  ['path', { d: 'M15.5 9a4 4 0 0 1 0 6', key: 'wave1' }],
  ['path', { d: 'M18.75 6.25a8 8 0 0 1 0 11.5', key: 'wave2' }],
]);

/** Folha com a letra A (eficiência energética nota A). */
export const EcoLeafA = createLucideIcon('eco-leaf-a', [
  ['path', { d: 'M5.5 18.5C1.5 9.5 9.5 2.5 21 3c1 11.5-6 19-15.5 15.5z', key: 'leaf' }],
  ['path', { d: 'm2.5 21.5 4.5-4.5', key: 'stem' }],
  ['path', { d: 'm9.6 15.2 2.7-7.2 2.7 7.2M10.6 12.6h3.4', key: 'letter' }],
]);
