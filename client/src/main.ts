import { APP_NAME, CHARACTERS } from '@multi-fps/shared';
import { Game } from './core/Game';

console.log(`[${APP_NAME}] client starting`);

// In production LAN builds, VITE_SERVER_URL is injected at build time by lan-deploy.mjs
// Falls back to localhost for regular development
const SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'ws://localhost:3001';

const container = document.getElementById('app');
if (!container) {
  throw new Error('#app container not found');
}

const selectScreen = document.getElementById('character-select-screen');
const classGrid = document.getElementById('class-grid');
const nameInput = document.getElementById('player-name-input') as HTMLInputElement;
const deployBtn = document.getElementById('deploy-button');

if (selectScreen && classGrid && nameInput && deployBtn) {
  // Pre-fill a random callsign
  nameInput.value = `Operator${Math.floor(1000 + Math.random() * 9000)}`;

  let selectedIndex = 0;

  // Render cards
  CHARACTERS.forEach((char, index) => {
    const card = document.createElement('div');
    card.className = `class-card ${index === 0 ? 'selected' : ''}`;
    
    // Set custom CSS properties for colors
    const r = (char.color >> 16) & 255;
    const g = (char.color >> 8) & 255;
    const b = char.color & 255;
    card.style.setProperty('--theme-color', `#${char.color.toString(16).padStart(6, '0')}`);
    card.style.setProperty('--theme-color-rgb', `${r}, ${g}, ${b}`);

    // Inside card structure
    card.innerHTML = `
      <h3 class="class-name">${char.name}</h3>
      <p class="class-desc">${char.description}</p>
      <div class="class-specs">
        <div class="class-spec-item">Height: <span>x${char.heightScale.toFixed(2)}</span></div>
        <div class="class-spec-item">Shoulders: <span>x${char.shoulderScale.toFixed(2)}</span></div>
        <div class="class-spec-item">Helmet: <span>${char.helmetShape.toUpperCase()}</span></div>
      </div>
    `;

    card.addEventListener('click', () => {
      // De-select current
      const selected = classGrid.querySelector('.class-card.selected');
      if (selected) {
        selected.classList.remove('selected');
      }
      card.classList.add('selected');
      selectedIndex = index;
    });

    classGrid.appendChild(card);
  });

  // Handle Create Room
  const createBtn = document.getElementById('create-lobby-btn');
  if (createBtn) {
    createBtn.addEventListener('click', () => {
      const roomIdInput = document.getElementById('create-room-id') as HTMLInputElement | null;
      const roomId = roomIdInput?.value.trim().toLowerCase() || `room-${Math.floor(1000 + Math.random() * 9000)}`;

      const botCountInput = document.getElementById('bot-count-input') as HTMLInputElement | null;
      const botDiffSelect = document.getElementById('bot-difficulty-select') as HTMLSelectElement | null;
      const botCount = botCountInput ? parseInt(botCountInput.value, 10) : 6;
      const botDiff = botDiffSelect ? botDiffSelect.value : 'balanced';

      createBtn.innerText = 'CREATING...';
      createBtn.setAttribute('disabled', 'true');

      const tempSocket = new WebSocket(SERVER_URL);
      tempSocket.onopen = () => {
        tempSocket.send(JSON.stringify({
          t: 'createRoom',
          roomId,
          botCount,
          difficulty: botDiff
        }));
      };

      tempSocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.t === 'disconnected') {
            if (data.reason === 'Room Created') {
              const joinRoomInput = document.getElementById('join-room-id') as HTMLInputElement | null;
              if (joinRoomInput) joinRoomInput.value = roomId;
              alert(`Room "${roomId}" created! Enter your callsign and click DEPLOY.`);
            } else {
              alert(`Creation failed: ${data.reason}`);
            }
          }
        } catch (e) {
          console.error(e);
        }
      };

      tempSocket.onclose = () => {
        createBtn.innerText = 'CREATE ROOM';
        createBtn.removeAttribute('disabled');
      };
    });
  }

  // Handle Deploy (Join Room)
  deployBtn.addEventListener('click', () => {
    const joinRoomInput = document.getElementById('join-room-id') as HTMLInputElement | null;
    const roomId = joinRoomInput?.value.trim().toLowerCase();
    if (!roomId) {
      alert('Please enter an Active Room ID to deploy.');
      return;
    }

    const name = nameInput.value.trim() || `Player${Math.floor(1000 + Math.random() * 9000)}`;
    
    // Hide overlay
    selectScreen.classList.add('hidden');

    // Start game
    new Game(container, SERVER_URL, name, selectedIndex, roomId);
  });
} else {
  // Fallback if UI is missing
  new Game(container, SERVER_URL, `Operator${Math.floor(1000 + Math.random() * 9000)}`, 0, 'lobby');
}
