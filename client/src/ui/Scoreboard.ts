import type { PlayerState } from '@multi-fps/shared';
import { CHARACTERS } from '@multi-fps/shared';
import { mustGetElement } from './dom';

/** Tab-to-show roster sorted by kills. No ping column -- there's no RTT tracking in this prototype. */
export class Scoreboard {
  private readonly root: HTMLElement;
  private readonly body: HTMLElement;

  constructor() {
    this.root = mustGetElement('scoreboard');
    this.body = mustGetElement('scoreboard-body');
  }

  show(): void {
    this.root.classList.remove('hidden');
  }

  hide(): void {
    this.root.classList.add('hidden');
  }

  update(players: readonly PlayerState[]): void {
    // Sort by team first, then by score descending
    const sorted = [...players].sort((a, b) => {
      if (a.team !== b.team) return a.team - b.team;
      return b.score - a.score;
    });

    this.body.replaceChildren(
      ...sorted.map((player) => {
        const row = document.createElement('tr');
        
        const name = document.createElement('td');
        name.textContent = player.name;
        if (player.team === 1) {
          name.style.color = '#ff4d4d'; // Red Team
        } else if (player.team === 2) {
          name.style.color = '#33a1ff'; // Blue Team
        }
        name.style.fontWeight = '600';
        
        const cls = document.createElement('td');
        const charDef = CHARACTERS[player.characterType] || CHARACTERS[0]!;
        cls.textContent = charDef.name;
        cls.style.color = `#${charDef.color.toString(16).padStart(6, '0')}`;
        cls.style.fontWeight = '700';
        
        const score = document.createElement('td');
        score.textContent = String(player.score);
        
        row.append(name, cls, score);
        return row;
      }),
    );
  }
}
