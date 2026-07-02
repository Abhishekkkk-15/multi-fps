import * as THREE from 'three';

export function createSciFiFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Background dark metallic plate
  ctx.fillStyle = '#1e222b';
  ctx.fillRect(0, 0, size, size);

  // Subtle panel details
  ctx.strokeStyle = '#2d3341';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  // Sci-fi neon grid lines
  ctx.strokeStyle = '#00f3ff';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00f3ff';
  ctx.shadowBlur = 10;
  
  // Neon cross/grid lines
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  // Reset shadow for performance
  ctx.shadowBlur = 0;

  // Add small hardware dots at corners
  ctx.fillStyle = '#56637a';
  const corners = [20, size - 20];
  corners.forEach(x => {
    corners.forEach(y => {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(25, 25);
  return texture;
}

export function createSciFiWallTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Metal wall panel background
  ctx.fillStyle = '#2d323f';
  ctx.fillRect(0, 0, size, size);

  // Border grooves
  ctx.strokeStyle = '#12141a';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, size - 12, size - 12);

  // Subtle highlight on top-left of panels
  ctx.strokeStyle = '#4e566b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(12, size - 12);
  ctx.lineTo(12, 12);
  ctx.lineTo(size - 12, 12);
  ctx.stroke();

  // Center tech emblem / ventilation lines
  ctx.fillStyle = '#1c202a';
  ctx.fillRect(size / 4, size / 4, size / 2, size / 2);

  ctx.strokeStyle = '#3a4253';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const y = size / 3 + i * 25;
    ctx.moveTo(size / 3, y);
    ctx.lineTo(size * 2 / 3, y);
  }
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createSciFiObstacleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Hazard orange panel background
  ctx.fillStyle = '#ff7b00';
  ctx.fillRect(0, 0, size, size);

  // Dark industrial hazard stripes
  ctx.fillStyle = '#111';
  ctx.lineWidth = 20;
  for (let i = -size; i < size * 2; i += 50) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 30, 0);
    ctx.lineTo(i + 30 - size, size);
    ctx.lineTo(i - size, size);
    ctx.closePath();
    ctx.fill();
  }

  // Border highlight
  ctx.strokeStyle = '#ffe5a3';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
