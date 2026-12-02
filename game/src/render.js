// All on-screen drawing: track, cars, particles and HUD.
// The camera frames the whole circuit, pulled slightly toward the player
// with a touch of shake at high speed, so one screenshot shows the race.
import { CAR_LENGTH, CAR_WIDTH, LAPS, ROAD_HALF } from './config.js';
import { formatMs } from './physics.js';
import { PLAYER_CARS } from './cars.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

const VIEW_W = 1280;
const VIEW_H = 800;

/** Title-screen card rectangles, shared by the renderer and click tests. */
export function getTitleLayout() {
  const cardW = 300;
  const gap = 24;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (VIEW_W - totalW) / 2;
  const tracks = [0, 1, 2].map((i) => ({ x: x0 + i * (cardW + gap), y: 296, w: cardW, h: 158, index: i }));
  const cars = [0, 1, 2].map((i) => ({ x: x0 + i * (cardW + gap), y: 488, w: cardW, h: 112, index: i }));
  return { tracks, cars, start: { x: (VIEW_W - 320) / 2, y: 628, w: 320, h: 56 } };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function trackPath(track) {
    ctx.beginPath();
    ctx.moveTo(track.pts[0].x, track.pts[0].y);
    for (let i = 1; i < track.pts.length; i += 1) ctx.lineTo(track.pts[i].x, track.pts[i].y);
    ctx.closePath();
  }

  function cameraFor(race) {
    const track = race.track;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of track.pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const bw = maxX - minX + ROAD_HALF * 2 + 40;
    const bh = maxY - minY + ROAD_HALF * 2 + 40;
    const scale = Math.min((VIEW_W - 30) / bw, (VIEW_H - 30) / bh);
    const cx = (minX + maxX) / 2 + (race.player.x - (minX + maxX) / 2) * 0.1;
    const cy = (minY + maxY) / 2 + (race.player.y - (minY + maxY) / 2) * 0.1;
    const shake = Math.min(1, Math.abs(race.player.speed) / 500) * 3;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    return { scale, ox: VIEW_W / 2 - cx * scale + sx, oy: VIEW_H / 2 - cy * scale + sy };
  }

  // Ground is drawn in screen space: the camera shows the whole circuit,
  // so the terrain is a full-screen backdrop rather than a world rect
  // that would leave black bands around the edges.
  function drawGround(race) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, race.track.def.ground[0]);
    g.addColorStop(1, race.track.def.ground[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (race.track.def.sea) {
      ctx.fillStyle = '#2f7fb8';
      ctx.fillRect(0, VIEW_H - 46, VIEW_W, 46);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let x = 20; x < VIEW_W; x += 90) {
        ctx.beginPath();
        ctx.arc(x, VIEW_H - 24, 16, Math.PI, 0);
        ctx.stroke();
      }
    }
  }

  function drawDecorations(race) {
    for (const d of race.track.decorations) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      if (d.kind === 'palm') {
        ctx.strokeStyle = '#6b4a26';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -16);
        ctx.stroke();
        ctx.strokeStyle = '#2f7a3a';
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.quadraticCurveTo(Math.cos(a) * 12, -16 + Math.sin(a) * 12 - 6, Math.cos(a) * 18, -16 + Math.sin(a) * 18 + 4);
          ctx.stroke();
        }
      } else if (d.kind === 'pine') {
        ctx.fillStyle = '#2c5e2e';
        ctx.beginPath();
        ctx.moveTo(0, -d.r);
        ctx.lineTo(d.r * 0.8, d.r * 0.6);
        ctx.lineTo(-d.r * 0.8, d.r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1e4a22';
        ctx.beginPath();
        ctx.moveTo(0, -d.r * 0.4);
        ctx.lineTo(d.r * 0.6, d.r * 0.9);
        ctx.lineTo(-d.r * 0.6, d.r * 0.9);
        ctx.closePath();
        ctx.fill();
      } else if (d.kind === 'container') {
        ctx.fillStyle = ['#c94f3d', '#3d7ac9', '#c9a13d', '#4fc94f'][Math.floor(d.rot * 10) % 4];
        ctx.fillRect(-18, -9, 36, 18);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        for (let x = -12; x <= 12; x += 6) {
          ctx.beginPath();
          ctx.moveTo(x, -9);
          ctx.lineTo(x, 9);
          ctx.stroke();
        }
      } else if (d.kind === 'crane') {
        ctx.strokeStyle = '#d8b13c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-14, 14);
        ctx.lineTo(-14, -22);
        ctx.lineTo(16, -22);
        ctx.moveTo(-14, -22);
        ctx.lineTo(-2, 14);
        ctx.stroke();
      } else if (d.kind === 'umbrella') {
        ctx.fillStyle = '#e84c8a';
        ctx.beginPath();
        ctx.arc(0, 0, 12, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = '#7a3a4a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 12);
        ctx.stroke();
      } else if (d.kind === 'barrel') {
        ctx.fillStyle = '#8a6d3b';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'rock') {
        ctx.fillStyle = '#8d8d94';
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawTrack(race) {
    const track = race.track;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Kerbs on the outside of sharp corners: alternating red/white blocks,
    // sampled every third centreline point so they read as a dashed edge.
    trackPath(track);
    ctx.strokeStyle = track.def.edge;
    ctx.lineWidth = ROAD_HALF * 2 + 14;
    ctx.stroke();
    trackPath(track);
    ctx.strokeStyle = track.def.asphalt;
    ctx.lineWidth = ROAD_HALF * 2;
    ctx.stroke();
    for (let i = 0; i < track.pts.length; i += 3) {
      if (Math.abs(track.curve[i]) < 0.0035) continue;
      const p = track.pts[i];
      const a = track.angle[i];
      const side = track.curve[i] > 0 ? 1 : -1;
      const nx = Math.cos(a + Math.PI / 2) * side;
      const ny = Math.sin(a + Math.PI / 2) * side;
      ctx.save();
      ctx.translate(p.x + nx * (ROAD_HALF + 5), p.y + ny * (ROAD_HALF + 5));
      ctx.rotate(a);
      ctx.fillStyle = Math.floor(i / 9) % 2 === 0 ? '#e33' : '#f5f5f5';
      ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
    // Centre dashes.
    trackPath(track);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 30]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Boost pads: cyan chevrons.
    for (const pad of track.boostPads) {
      const p = track.pts[pad];
      const a = track.angle[pad];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a);
      ctx.fillStyle = '#29e6ff';
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 12 - 8, -26);
        ctx.lineTo(k * 12 + 8, 0);
        ctx.lineTo(k * 12 - 8, 26);
        ctx.lineTo(k * 12 - 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Chequered start/finish line.
    const s = track.pts[0];
    const sa = track.angle[0];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(sa);
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 10; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(-8 + r * 8, -ROAD_HALF + c * (ROAD_HALF * 2 / 10), 8, ROAD_HALF * 2 / 10);
      }
    }
    ctx.restore();
  }

  function drawSkids(race) {
    ctx.strokeStyle = 'rgba(20,20,20,0.45)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of race.skids) {
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(race) {
    for (const p of race.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - a) * 1.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car, isPlayer, frame) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow under the body.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 3, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = car.def.body;
    if (body === 'speedster') {
      ctx.fillStyle = '#151515';
      ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 2, 8, 6);
      ctx.fillRect(-CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 4, 8, 6);
      ctx.fillRect(CAR_LENGTH / 2 - 6, -CAR_WIDTH / 2 - 2, 8, 6);
      ctx.fillRect(CAR_LENGTH / 2 - 6, CAR_WIDTH / 2 - 4, 8, 6);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.moveTo(-CAR_LENGTH / 2 + 4, -6);
      ctx.lineTo(CAR_LENGTH / 2 - 2, -4);
      ctx.lineTo(CAR_LENGTH / 2 + 4, 0);
      ctx.lineTo(CAR_LENGTH / 2 - 2, 4);
      ctx.lineTo(-CAR_LENGTH / 2 + 4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = car.def.dark;
      ctx.fillRect(-CAR_LENGTH / 2 - 4, -9, 5, 18);
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(-2, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (body === 'hatch') {
      ctx.fillStyle = car.def.color;
      roundRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 7);
      ctx.fill();
      ctx.fillStyle = car.def.dark;
      roundRect(-6, -CAR_WIDTH / 2 + 3, 14, CAR_WIDTH - 6, 4);
      ctx.fill();
      ctx.fillStyle = '#dfe9f2';
      ctx.fillRect(4, -CAR_WIDTH / 2 + 4, 6, CAR_WIDTH - 8);
      ctx.fillStyle = '#151515';
      ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2, 4, CAR_WIDTH);
    } else {
      ctx.fillStyle = car.def.color;
      roundRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
      ctx.fill();
      ctx.fillStyle = '#1c2733';
      roundRect(-4, -CAR_WIDTH / 2 + 3, 13, CAR_WIDTH - 6, 4);
      ctx.fill();
      ctx.fillStyle = car.def.dark;
      ctx.fillRect(-CAR_LENGTH / 2 + 1, -CAR_WIDTH / 2 + 2, 4, CAR_WIDTH - 4);
      ctx.fillStyle = '#fff6c9';
      ctx.fillRect(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 3, 2, 4);
      ctx.fillRect(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 7, 2, 4);
    }
    // Race number on the roof.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), 0, 0);
    ctx.restore();
    if (isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y - 30 + Math.sin(frame / 12) * 2);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-7, -4);
      ctx.lineTo(7, -4);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', 0, -10);
      ctx.restore();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSpeedLines(race) {
    const ratio = Math.min(1, Math.abs(race.player.speed) / 540);
    if (ratio < 0.72) return;
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${(ratio - 0.7) * 1.6})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const seed = (race.frame * 7 + i * 53) % 100;
      const edge = i % 4;
      let x1;
      let y1;
      let x2;
      let y2;
      if (edge === 0) { x1 = (seed / 100) * VIEW_W; y1 = 0; x2 = x1; y2 = 46 + ratio * 60; }
      else if (edge === 1) { x1 = (seed / 100) * VIEW_W; y1 = VIEW_H; x2 = x1; y2 = VIEW_H - 46 - ratio * 60; }
      else if (edge === 2) { x1 = 0; y1 = (seed / 100) * VIEW_H; x2 = 46 + ratio * 60; y2 = y1; }
      else { x1 = VIEW_W; y1 = (seed / 100) * VIEW_H; x2 = VIEW_W - 46 - ratio * 60; y2 = y1; }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHUD(race, screen) {
    const player = race.player;
    const pos = race.standings.findIndex((c) => c === player) + 1;
    // Top-left: position and lap.
    panel(16, 14, 168, 92);
    ctx.fillStyle = pos === 1 ? '#ffd94d' : '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`P${pos}`, 30, 58);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`/ ${race.cars.length}`, 92, 56);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 92);
    // Top-centre: race time plus countdown lights.
    panel(VIEW_W / 2 - 110, 14, 220, 58);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(formatMs(race.raceMs), VIEW_W / 2, 52);
    if (screen === SCREEN_COUNTDOWN) {
      const left = Math.ceil(race.countdownMs / 1000);
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(VIEW_W / 2 - 44 + i * 44, 108, 17, 0, Math.PI * 2);
        ctx.fillStyle = i < 3 - left ? '#e33' : 'rgba(255,255,255,0.2)';
        if (left <= 0) ctx.fillStyle = '#37d67a';
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText(left > 0 ? String(left) : 'GO!', VIEW_W / 2, 210);
    }
    // Top-right: speed and nitro.
    panel(VIEW_W - 204, 14, 188, 92);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(Math.abs(player.speed) * 0.55)), VIEW_W - 66, 58);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4c8';
    ctx.fillText('km/h', VIEW_W - 30, 56);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(VIEW_W - 188, 82, 156, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.nitro > 25 ? '#29e6ff' : '#e33';
    roundRect(VIEW_W - 188, 82, 156 * (player.nitro / 100), 10, 5);
    ctx.fill();
    ctx.fillStyle = '#9fb4c8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NITRO — SHIFT', VIEW_W - 188, 76);
    // Right edge: live standings with gaps.
    panel(VIEW_W - 204, 120, 188, 24 + race.cars.length * 22);
    ctx.font = 'bold 13px ui-monospace, monospace';
    race.standings.forEach((c, i) => {
      const y = 142 + i * 22;
      const gap = i === 0 ? '—' : `+${((race.standings[0].distance - c.distance) / 380).toFixed(1)}s`;
      ctx.fillStyle = c === player ? '#ffd94d' : '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}`, VIEW_W - 192, y);
      ctx.fillStyle = c.def.color;
      ctx.fillRect(VIEW_W - 176, y - 9, 10, 10);
      ctx.fillStyle = c === player ? '#ffd94d' : '#dfe9f2';
      ctx.fillText(c.name.toUpperCase(), VIEW_W - 160, y);
      ctx.textAlign = 'right';
      ctx.fillText(c.finished ? formatMs(c.finishMs) : gap, VIEW_W - 28, y);
    });
    // Bottom-right: lap times.
    panel(VIEW_W - 204, VIEW_H - 78, 188, 62);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAST LAP', VIEW_W - 192, VIEW_H - 54);
    ctx.fillText('BEST LAP', VIEW_W - 192, VIEW_H - 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(formatMs(player.lastLapMs), VIEW_W - 28, VIEW_H - 54);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(formatMs(player.bestLapMs ?? race.bestLapMs), VIEW_W - 28, VIEW_H - 30);
    // Bottom-left: minimap.
    const mw = 200;
    const mh = 128;
    const mx = 16;
    const my = VIEW_H - mh - 16;
    panel(mx, my, mw, mh);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of race.track.pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const ms = Math.min((mw - 24) / (maxX - minX), (mh - 24) / (maxY - minY));
    const ox = mx + 12 + ((mw - 24) - (maxX - minX) * ms) / 2 - minX * ms;
    const oy = my + 12 + ((mh - 24) - (maxY - minY) * ms) / 2 - minY * ms;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < race.track.pts.length; i += 6) {
      const p = race.track.pts[i];
      if (i === 0) ctx.moveTo(p.x * ms + ox, p.y * ms + oy);
      else ctx.lineTo(p.x * ms + ox, p.y * ms + oy);
    }
    ctx.closePath();
    ctx.stroke();
    const s0 = race.track.pts[0];
    ctx.fillStyle = '#fff';
    ctx.fillRect(s0.x * ms + ox - 3, s0.y * ms + oy - 3, 6, 6);
    for (const c of race.cars) {
      ctx.fillStyle = c.def.color;
      ctx.beginPath();
      ctx.arc(c.x * ms + ox, c.y * ms + oy, c === player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (c === player) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#9fb4c8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(race.track.def.name.toUpperCase(), mx + 12, my + mh - 8);
    // Centre message.
    if (race.message && race.raceMs < race.message.until) {
      ctx.globalAlpha = Math.min(1, (race.message.until - race.raceMs) / 400);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 52px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 12;
      ctx.fillText(race.message.text, VIEW_W / 2, 300);
      if (race.message.sub) {
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText(race.message.sub, VIEW_W / 2, 336);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    // Controls hint.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Arrows / WASD drive · SPACE drift · SHIFT nitro · P pause · M mute', VIEW_W / 2, VIEW_H - 14);
  }

  function drawTitle(race) {
    ctx.fillStyle = 'rgba(8,10,18,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const grad = ctx.createLinearGradient(VIEW_W / 2 - 320, 0, VIEW_W / 2 + 320, 0);
    grad.addColorStop(0, '#ffb347');
    grad.addColorStop(0.5, '#ff5a3c');
    grad.addColorStop(1, '#b45cff');
    ctx.fillStyle = grad;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DUSKFALL GRAND PRIX', VIEW_W / 2, 108);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('3 circuits · 8 cars · 3 laps — sunset, neon and alpine', VIEW_W / 2, 142);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c8d4e0';
    ctx.fillText('Pick a circuit and a car, then hit the lights. Brake early, drift the hairpins, mind the boost pads.', VIEW_W / 2, 170);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.textAlign = 'left';
    ctx.fillText('1 · CHOOSE YOUR CIRCUIT', 128, 282);
    ctx.fillText('2 · CHOOSE YOUR CAR', 128, 474);
    const layout = getTitleLayout();
    layout.tracks.forEach((card, i) => {
      const def = race.trackDefs[i];
      const selected = race.trackIndex === i;
      ctx.fillStyle = selected ? 'rgba(255,217,77,0.16)' : 'rgba(10,14,20,0.78)';
      roundRect(card.x, card.y, card.w, card.h, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.stroke();
      // Mini track outline.
      const pts = race.trackOutlines[i];
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach((p, j) => {
        const x = card.x + 16 + p[0] * (card.w - 32);
        const y = card.y + 14 + p[1] * 92;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(def.name, card.x + 16, card.y + 130);
      ctx.fillStyle = '#9fb4c8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(`${def.turns} turns · ${def.lengthKm} km · par ${formatMs(def.parLap * 1000)}`, card.x + 16, card.y + 150);
    });
    layout.cars.forEach((card, i) => {
      const car = PLAYER_CARS[i];
      const selected = race.carIndex === i;
      ctx.fillStyle = selected ? 'rgba(255,217,77,0.16)' : 'rgba(10,14,20,0.78)';
      roundRect(card.x, card.y, card.w, card.h, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = selected ? 3 : 1;
      ctx.stroke();
      // Mini car, top-down.
      ctx.save();
      ctx.translate(card.x + 44, card.y + 56);
      ctx.fillStyle = car.color;
      roundRect(-22, -11, 44, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#1c2733';
      roundRect(-6, -8, 16, 16, 4);
      ctx.fill();
      ctx.restore();
      const stats = [
        ['SPD', car.topSpeed / 600],
        ['ACC', car.accel],
        ['GRP', car.grip],
      ];
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(car.name, card.x + 78, card.y + 34);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#9fb4c8';
      ctx.fillText(car.blurb, card.x + 78, card.y + 52, card.w - 94);
      stats.forEach((s, j) => {
        const y = card.y + 72 + j * 13;
        ctx.fillStyle = '#9fb4c8';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.fillText(s[0], card.x + 78, y);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(card.x + 112, y - 8, 150, 7);
        ctx.fillStyle = car.color;
        ctx.fillRect(card.x + 112, y - 8, 150 * Math.min(1, s[1]), 7);
      });
    });
    const b = layout.start;
    ctx.fillStyle = '#ffd94d';
    roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = '#14100a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START RACE', VIEW_W / 2, b.y + 36);
    ctx.fillStyle = '#c8d4e0';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Click a card to choose · 1/2/3 circuit · ENTER quick race', VIEW_W / 2, b.y + 82);
  }

  function drawResults(race) {
    ctx.fillStyle = 'rgba(8,10,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const pos = race.standings.findIndex((c) => c === race.player) + 1;
    ctx.fillStyle = pos === 1 ? '#ffd94d' : '#fff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pos === 1 ? 'YOU WIN THE DUSKFALL!' : 'RACE COMPLETE', VIEW_W / 2, 130);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`You finished P${pos} of ${race.cars.length} · ${race.track.def.name}`, VIEW_W / 2, 168);
    const panelW = 560;
    const panelH = 60 + race.cars.length * 34;
    panel((VIEW_W - panelW) / 2, 200, panelW, panelH);
    ctx.font = 'bold 18px ui-monospace, monospace';
    race.standings.forEach((c, i) => {
      const y = 240 + i * 34;
      ctx.fillStyle = c === race.player ? '#ffd94d' : '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}`, (VIEW_W - panelW) / 2 + 28, y);
      ctx.fillStyle = c.def.color;
      ctx.fillRect((VIEW_W - panelW) / 2 + 62, y - 13, 16, 16);
      ctx.fillStyle = c === race.player ? '#ffd94d' : '#dfe9f2';
      ctx.fillText(c.name.toUpperCase(), (VIEW_W - panelW) / 2 + 92, y);
      ctx.textAlign = 'right';
      ctx.fillText(c.finished ? formatMs(c.finishMs) : 'DNF', (VIEW_W - panelW) / 2 + panelW - 28, y);
    });
    ctx.fillStyle = '#9fb4c8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Best lap ${formatMs(race.player.bestLapMs)}  ·  Your all-time best ${formatMs(race.bestLapMs)}`, VIEW_W / 2, 200 + panelH + 34);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('R — race again · T — change circuit · Click to race again', VIEW_W / 2, 200 + panelH + 66);
  }

  function draw(race, screen) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawGround(race);
    const cam = cameraFor(race);
    ctx.save();
    ctx.translate(cam.ox, cam.oy);
    ctx.scale(cam.scale, cam.scale);
    drawTrack(race);
    drawDecorations(race);
    drawSkids(race);
    drawParticles(race);
    const order = [...race.cars].sort((a, b) => (a === race.player ? 1 : 0) - (b === race.player ? 1 : 0));
    for (const car of order) drawCar(car, car === race.player, race.frame);
    ctx.restore();
    drawSpeedLines(race);
    if (screen === SCREEN_TITLE) drawTitle(race);
    else drawHUD(race, screen);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,10,18,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW_W / 2, 380);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('P — resume · R — restart race', VIEW_W / 2, 420);
    }
    if (screen === SCREEN_RESULTS) drawResults(race);
  }

  return { draw, VIEW_W, VIEW_H };
}
