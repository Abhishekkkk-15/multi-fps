import type { PlayerState, MapDefinition, Vector3Like } from '@multi-fps/shared';
import { mustGetElement } from './dom';

export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly size = 160; // matching CSS width/height
  private readonly range = 65; // visible map meters across diameter

  constructor() {
    this.canvas = mustGetElement('minimap') as HTMLCanvasElement;
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D context for minimap canvas');
    }
    this.ctx = context;
    // Set matching resolution
    this.canvas.width = this.size;
    this.canvas.height = this.size;
  }

  draw(
    selfPosition: Vector3Like,
    selfYaw: number,
    selfTeam: number,
    remotePlayers: readonly PlayerState[],
    map: MapDefinition
  ): void {
    const ctx = this.ctx;
    const cx = this.size / 2;
    const cy = this.size / 2;
    const radius = this.size / 2;
    const scale = this.size / this.range;

    // 1. Clear Canvas
    ctx.clearRect(0, 0, this.size, this.size);

    // 2. Clip to circle boundary
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
    ctx.clip();

    // 3. Draw Background
    ctx.fillStyle = '#060814';
    ctx.fillRect(0, 0, this.size, this.size);

    // Save state for map elements transformation
    ctx.save();
    // Move origin to center of minimap
    ctx.translate(cx, cy);
    // Rotate map opposite to player look yaw (keeps player looking UP on map)
    ctx.rotate(selfYaw);
    // Translate relative to player position
    ctx.translate(-selfPosition.x * scale, -selfPosition.z * scale);

    // Draw Grid Lines (10m spacing)
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
    ctx.lineWidth = 1;
    const startX = Math.floor((selfPosition.x - this.range) / 10) * 10;
    const endX = Math.ceil((selfPosition.x + this.range) / 10) * 10;
    const startZ = Math.floor((selfPosition.z - this.range) / 10) * 10;
    const endZ = Math.ceil((selfPosition.z + this.range) / 10) * 10;

    for (let xCoord = startX; xCoord <= endX; xCoord += 10) {
      ctx.beginPath();
      ctx.moveTo(xCoord * scale, (selfPosition.z - this.range) * scale);
      ctx.lineTo(xCoord * scale, (selfPosition.z + this.range) * scale);
      ctx.stroke();
    }
    for (let zCoord = startZ; zCoord <= endZ; zCoord += 10) {
      ctx.beginPath();
      ctx.moveTo((selfPosition.x - this.range) * scale, zCoord * scale);
      ctx.lineTo((selfPosition.x + this.range) * scale, zCoord * scale);
      ctx.stroke();
    }

    // 4. Draw Map Boundaries
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      -map.floor.width * 0.5 * scale,
      -map.floor.depth * 0.5 * scale,
      map.floor.width * scale,
      map.floor.depth * scale
    );

    // Helper to draw a box region
    const drawRegion = (box: { center: Vector3Like; size: Vector3Like }, isObstacle: boolean) => {
      ctx.save();
      const x = (box.center.x - box.size.x / 2) * scale;
      const z = (box.center.z - box.size.z / 2) * scale;
      const w = box.size.x * scale;
      const h = box.size.z * scale;

      // Color scheme based on height layer
      const isElevated = box.center.y > 2.0;
      if (isElevated) {
        ctx.fillStyle = 'rgba(224, 192, 26, 0.12)'; // Elevated / Catwalk (Yellow tint)
        ctx.strokeStyle = 'rgba(224, 192, 26, 0.4)';
      } else if (isObstacle) {
        ctx.fillStyle = 'rgba(0, 243, 255, 0.08)'; // Obstacle (Cyan tint)
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.25)';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'; // Normal wall (Gray tint)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      }

      ctx.fillRect(x, z, w, h);
      ctx.strokeRect(x, z, w, h);
      ctx.restore();
    };

    // Draw walls & obstacles
    for (const wall of map.walls) drawRegion(wall, false);
    for (const obs of map.obstacles) drawRegion(obs, true);

    // 5. Draw Remote Players
    for (const player of remotePlayers) {
      if (!player.alive) continue;
      
      // Ghost Cloak: Recon players with active ability are hidden from enemies' minimap
      const isTeammate = player.team === selfTeam;
      if (!isTeammate && player.abilityActive && player.characterType === 1) continue;

      // Blue/Cyan for Teammates, Red for Enemies
      const classColorStr = isTeammate ? '#33a1ff' : '#ff4d4d';

      ctx.save();
      ctx.translate(player.position.x * scale, player.position.z * scale);
      
      // Draw facing triangle
      // Adjust rotation: Canvas angle must account for player yaw
      ctx.rotate(-player.yaw);

      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-4, 4);
      ctx.lineTo(4, 4);
      ctx.closePath();

      ctx.fillStyle = classColorStr;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore(); // Restore map transformation

    // 6. Draw Local Player (Static at center of minimap pointing straight UP)
    // Draw look field-of-view cone
    ctx.save();
    const fovGradient = ctx.createRadialGradient(cx, cy, 5, cx, cy, 35);
    fovGradient.addColorStop(0, 'rgba(0, 243, 255, 0.2)');
    fovGradient.addColorStop(1, 'rgba(0, 243, 255, 0)');
    ctx.fillStyle = fovGradient;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    // Draw wedge pointing UP (from -135deg to -45deg)
    ctx.arc(cx, cy, 40, -Math.PI / 2 - Math.PI / 6, -Math.PI / 2 + Math.PI / 6);
    ctx.closePath();
    ctx.fill();

    // Local player dot
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#00f3ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // Restore clipping path

    // 7. Draw Compass Directions (N, S, E, W rotating around border)
    ctx.save();
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const labelRadius = radius - 8;
    const directions = [
      { label: 'N', angle: 0 },
      { label: 'E', angle: Math.PI / 2 },
      { label: 'S', angle: Math.PI },
      { label: 'W', angle: -Math.PI / 2 },
    ];

    for (const dir of directions) {
      // Rotate the direction markers based on local player's look yaw
      const finalAngle = dir.angle - selfYaw;
      const lx = cx + Math.sin(finalAngle) * labelRadius;
      const ly = cy - Math.cos(finalAngle) * labelRadius;

      ctx.fillStyle = dir.label === 'N' ? '#ff3b3b' : '#8892b0';
      ctx.fillText(dir.label, lx, ly);
    }
    ctx.restore();
  }
}
