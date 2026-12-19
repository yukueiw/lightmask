/**
 * LightMask's own pixel creatures for the 像素分身 scene. Original designs, drawn
 * as character maps so each one can be recoloured from the subject's outfit:
 *
 *   .  clear      o  outline         m  main colour
 *   d  darker     l  lighter         a  accent colour
 *   w  eye white  k  pupil
 */
export interface Creature {
  id: string
  /** Floats near the head, or stands on the ground by the feet. */
  place: 'air' | 'ground'
  /** Height as a share of the subject's height. */
  size: number
  rows: string[]
}

export const CREATURES: Creature[] = [
  {
    id: 'puff',
    place: 'air',
    size: 0.26,
    rows: [
      '......oooooooo......',
      '....oommmmmmmmoo....',
      '...ommmmmmmmmmmmo...',
      '..omllmmmmmmmmmmmo..',
      '..omlmmmmmmmmmmmmo..',
      '.omlmmwwmmmmwwmmmmo.',
      '.ommmwwkmmmmwwkmmmo.',
      '.ommmwwkmmmmwwkmmmo.',
      '.ommmmmmmmmmmmmmmmo.',
      '.ommmmmmaaaammmmmmo.',
      '.ommmmmmmaammmmmmmo.',
      '.ommmmmmmmmmmmmmmmo.',
      '.omdmmmmmmmmmmmmdmo.',
      '.omddmmmmmmmmmmddmo.',
      '.omdddmmmmmmmmdddmo.',
      '.omddmdmmmmmmdmddmo.',
      '.odd.oddmmmmddo.ddo.',
      '.oo...oodmmdoo...oo.',
      '........oddo........',
      '.........oo.........',
    ],
  },
  {
    id: 'fox',
    place: 'ground',
    size: 0.3,
    rows: [
      '..o.......o...............',
      '.oao.....oao..............',
      '.omao...omao..............',
      '.ommmoooommmo.............',
      'ommmmmmmmmmmo.............',
      'ommwkmmmmwkmmo..........o.',
      'ommwkmmmmwkmmmo........oao',
      'olmmmmmoommmmmmo......omao',
      'ollmmmmmmmmmmmmmooooooomao',
      '.olllmmmmmmmmmmmmmmmmmmmo.',
      '..ollllmmmmmmmmmmmmmmmmo..',
      '...ollmmmmmmmmmmmmmmmmmo..',
      '...ommmmmmmmmmmmmmmmmmdo..',
      '...omddmmmmmmmmmmmmmddo...',
      '...omdo.omdo...omdo.omdo..',
      '...omdo.omdo...omdo.omdo..',
      '...ooo..ooo....ooo..ooo...',
    ],
  },
  {
    id: 'finch',
    place: 'air',
    size: 0.2,
    rows: [
      '........oooo..........',
      '......oommmmoo........',
      '.....ommmmmmmmo.......',
      '....ommwkmmmmmmo......',
      '..ooommwkmmmmmmo......',
      '.oaaaommmmmmmmmmo.....',
      '..oooommmmmmmmmmmoo...',
      '.....olllmmmmmmmmmmo..',
      '....ollllmmmmmmmdddmoo',
      '....ollllmmmmmmddddddo',
      '.....olllmmmmmdddddoo.',
      '......ollmmmmmmmdoo...',
      '.......oommmmmmoo.....',
      '.........oaooao.......',
      '.........oaooao.......',
      '........ooo..ooo......',
    ],
  },
]
