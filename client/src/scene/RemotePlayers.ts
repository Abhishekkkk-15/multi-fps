import * as THREE from 'three';
import { PLAYER_HEIGHT, PLAYER_RADIUS, type PlayerState } from '@multi-fps/shared';

function createAvatar(): THREE.Group {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(PLAYER_RADIUS, PLAYER_HEIGHT - PLAYER_RADIUS * 2, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xe0524c }),
  );
  body.position.y = PLAYER_HEIGHT / 2;
  group.add(body);

  // Facing indicator -- a capsule alone is rotationally symmetric, so
  // without this there'd be no way to see which way another player is looking.
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  nose.rotation.x = -Math.PI / 2; // point the cone toward -Z (forward, yaw = 0)
  nose.position.set(0, PLAYER_HEIGHT * 0.75, -PLAYER_RADIUS - 0.2);
  group.add(nose);

  return group;
}

function updateAvatar(group: THREE.Group, state: PlayerState): void {
  group.position.set(state.position.x, state.position.y, state.position.z);
  group.rotation.y = state.yaw;
}

/**
 * Owns one avatar mesh per remote player, syncing to the raw (un-interpolated)
 * snapshot each call -- positions will visibly snap between updates until
 * interpolation is added in M5.
 */
export class RemotePlayerManager {
  readonly root = new THREE.Group();
  private readonly avatars = new Map<string, THREE.Group>();

  sync(players: ReadonlyMap<string, PlayerState>, selfId: string | null): void {
    for (const id of [...this.avatars.keys()]) {
      if (players.has(id) && id !== selfId) continue;
      const avatar = this.avatars.get(id);
      if (avatar) this.root.remove(avatar);
      this.avatars.delete(id);
    }

    for (const [id, state] of players) {
      if (id === selfId) continue;
      let avatar = this.avatars.get(id);
      if (!avatar) {
        avatar = createAvatar();
        this.avatars.set(id, avatar);
        this.root.add(avatar);
      }
      updateAvatar(avatar, state);
    }
  }
}
