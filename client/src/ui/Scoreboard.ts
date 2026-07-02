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
    const sorted = [...players].sort((a, b) => b.score - a.score);
    this.body.replaceChildren(
      ...sorted.map((player) => {
        const row = document.createElement('tr');
        
        const name = document.createElement('td');
        name.textContent = player.name;
        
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
