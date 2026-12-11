import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Network,
  Radio,
  Shield,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  isFogOfWarActive,
  isNpcVisibleToPlayer,
  isZoneShrouded,
  type MapOverlayMode,
  type NpcAgent,
  type ThemeStyle,
  type Vec2,
  type WorldState,
  type WorldZone,
} from '@worldloom/shared';
import {
  getCharacterVisualProfile,
  MOOD_VISUALS,
  type CharacterVisualProfile,
} from '../art/characterArt.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  selectedNpcId: string | null;
  selectedZoneId: string | null;
  liveThoughtToast: { npcName: string; text: string; kind: 'thought' | 'message' } | null;
  compactStoryMode?: boolean;
  onSelectNpc: (npcId: string) => void;
  onSelectZone: (zoneId: string) => void;
  onMovePlayer: (pos: Vec2) => void;
}

const WORLD_W = 1000;
const WORLD_H = 640;

interface AnimEntityState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const cr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= 2) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < 2) lines.push(current);
  if (lines.length === 2 && text.length > lines.join('').length) {
    lines[1] = lines[1].slice(0, -1) + '…';
  }
  return lines;
}

// ============================================================================
// Thematic Architectural Interior Floor Props Renderer (All 4 Worlds)
// Drawn softly inside each building courtyard below header plaque (y + 44)
// ============================================================================
function drawZoneInteriorProps(
  ctx: CanvasRenderingContext2D,
  zone: WorldZone,
  theme: ThemeStyle,
  t: number,
  isDark: boolean
) {
  const ix = zone.x + 12;
  const iy = zone.y + 44;
  const iw = zone.width - 24;
  const ih = zone.height - 54;
  const cx = zone.x + zone.width / 2;
  const cy = iy + ih / 2;

  ctx.save();
  drawRoundedRect(ctx, zone.x + 2, zone.y + 28, zone.width - 4, zone.height - 30, 10);
  ctx.clip();

  // Subtle floor tiling texture matching theme
  if (theme === 'changan') {
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.065)';
    ctx.lineWidth = 0.8;
    for (let x = zone.x + 18; x < zone.x + zone.width; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, zone.y + 30);
      ctx.lineTo(x, zone.y + zone.height);
      ctx.stroke();
    }
    for (let y = zone.y + 42; y < zone.y + zone.height; y += 22) {
      ctx.beginPath();
      ctx.moveTo(zone.x, y);
      ctx.lineTo(zone.x + zone.width, y);
      ctx.stroke();
    }
  } else if (theme === 'frostpunk') {
    // Steel diamond plate floor seams
    ctx.strokeStyle = 'rgba(130, 180, 200, 0.055)';
    ctx.lineWidth = 0.9;
    for (let x = zone.x + 12; x < zone.x + zone.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, zone.y + 30);
      ctx.lineTo(x, zone.y + zone.height);
      ctx.stroke();
    }
  } else if (theme === 'coastal') {
    // Warm timber plank or stone lines
    ctx.strokeStyle = 'rgba(200, 175, 130, 0.055)';
    ctx.lineWidth = 0.9;
    for (let y = zone.y + 38; y < zone.y + zone.height; y += 14) {
      ctx.beginPath();
      ctx.moveTo(zone.x + 4, y);
      ctx.lineTo(zone.x + zone.width - 4, y);
      ctx.stroke();
    }
  }

  // ---- Zone-Kind & Theme Specific Architectural Props ----
  if (zone.kind === 'executive') {
    // Executive Suite: Obsidian oval boardroom table + golden holo-ring + chairs
    ctx.fillStyle = 'rgba(212, 163, 89, 0.08)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, iw * 0.36, ih * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(16, 22, 34, 0.85)';
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, iw * 0.28, ih * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pulsing strategic projection ring on table center
    const pulseR = 7 + Math.sin(t * 2.4) * 1.5;
    ctx.strokeStyle = 'rgba(75, 163, 155, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, pulseR, 0, Math.PI * 2);
    ctx.stroke();
    // Chairs around boardroom table
    ctx.fillStyle = 'rgba(212, 163, 89, 0.28)';
    for (let a = 0; a < 6; a++) {
      const ang = (a * Math.PI) / 3;
      const chx = cx + Math.cos(ang) * (iw * 0.33);
      const chy = cy + 2 + Math.sin(ang) * (ih * 0.33);
      ctx.beginPath();
      ctx.arc(chx, chy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (zone.kind === 'office') {
    if (theme === 'coastal') {
      // Consortium Tech Pavilion: Futuristic holographic datacenter plinth
      ctx.fillStyle = 'rgba(91, 155, 213, 0.1)';
      drawRoundedRect(ctx, cx - 56, cy - 22, 112, 46, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 168, 214, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Holographic cooling tower rings
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = `rgba(110, 200, 240, ${0.18 + Math.sin(t * 2.6 + i) * 0.08})`;
        ctx.fillRect(cx - 38 + i * 30, cy - 10, 16, 22);
      }
    } else {
      // Corporate R&D Open Floor: Dual rows of engineering desks & glowing dual monitors
      const cols = 3;
      const rows = 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = ix + 12 + c * ((iw - 24) / cols);
          const dy = iy + 10 + r * (ih * 0.48);
          ctx.fillStyle = 'rgba(26, 36, 52, 0.85)';
          ctx.strokeStyle = 'rgba(75, 163, 155, 0.28)';
          ctx.lineWidth = 1;
          drawRoundedRect(ctx, dx, dy, 50, 24, 4);
          ctx.fill();
          ctx.stroke();
          // Glowing monitor screens
          const glowOn = Math.sin(t * 1.8 + c * 2 + r) > -0.3;
          ctx.fillStyle = glowOn ? 'rgba(103, 214, 204, 0.62)' : 'rgba(232, 190, 118, 0.45)';
          ctx.fillRect(dx + 6, dy + 4, 15, 5);
          ctx.fillRect(dx + 25, dy + 4, 15, 5);
        }
      }
    }
  } else if (zone.kind === 'server') {
    if (theme === 'coastal') {
      // Podcast Studio: Glowing neon soundstage rug, desk & live audio equalizer bars
      ctx.fillStyle = 'rgba(224, 90, 71, 0.1)';
      drawRoundedRect(ctx, ix + 16, iy + 8, iw - 32, ih - 16, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 90, 71, 0.42)';
      ctx.stroke();
      // Live waveform equalizer bars
      for (let i = 0; i < 12; i++) {
        const barH = 6 + Math.abs(Math.sin(t * 5.2 + i * 0.7)) * 22;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 90, 71, 0.65)' : 'rgba(232, 190, 118, 0.55)';
        ctx.fillRect(cx - 48 + i * 8, cy + 14 - barH, 4.5, barH);
      }
      ctx.fillStyle = 'rgba(224, 90, 71, 0.85)';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillText('● ON AIR', ix + 24, iy + 20);
    } else {
      // Core Datacenter: Rows of GPU server racks with animated blinking status LEDs!
      const rackCols = 4;
      for (let i = 0; i < rackCols; i++) {
        const rx = ix + 12 + i * ((iw - 20) / rackCols);
        const ry = iy + 10;
        const rw = 34;
        const rh = ih - 22;
        ctx.fillStyle = 'rgba(13, 19, 30, 0.92)';
        ctx.strokeStyle = 'rgba(110, 133, 183, 0.48)';
        ctx.lineWidth = 1.1;
        drawRoundedRect(ctx, rx, ry, rw, rh, 3);
        ctx.fill();
        ctx.stroke();
        // Blinking LEDs on each rack blade
        for (let b = 0; b < 5; b++) {
          const blink = Math.sin(t * 4.5 + i * 1.9 + b * 1.3) > 0;
          ctx.fillStyle = blink ? '#63E2D5' : b === 2 ? '#E8A849' : '#2C4259';
          ctx.fillRect(rx + 5, ry + 7 + b * 12, 16, 2.5);
          ctx.fillStyle = blink ? '#E8BE76' : '#E05A47';
          ctx.fillRect(rx + 25, ry + 7 + b * 12, 3.5, 2.5);
        }
      }
    }
  } else if (zone.kind === 'cafe') {
    if (theme === 'frostpunk') {
      // Hydroponic Dome: Purple UV grow-lights & lush green planter troughs
      const uvGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, iw * 0.55);
      uvGrad.addColorStop(0, 'rgba(148, 108, 224, 0.24)');
      uvGrad.addColorStop(1, 'rgba(91, 163, 127, 0.04)');
      ctx.fillStyle = uvGrad;
      ctx.fillRect(ix, iy, iw, ih);
      for (let r = 0; r < 2; r++) {
        const py = iy + 12 + r * 38;
        ctx.fillStyle = 'rgba(20, 42, 34, 0.85)';
        ctx.strokeStyle = 'rgba(91, 163, 127, 0.5)';
        drawRoundedRect(ctx, ix + 14, py, iw - 28, 22, 5);
        ctx.fill();
        ctx.stroke();
        // Little green crop tufts
        for (let p = 0; p < 6; p++) {
          ctx.fillStyle = p % 2 === 0 ? '#5BA37F' : '#7BC99F';
          ctx.beginPath();
          ctx.arc(ix + 28 + p * 26, py + 11, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Espresso Bar Counter + Steaming Coffee Machine + Round Bistro Tables
      ctx.fillStyle = 'rgba(138, 86, 54, 0.35)';
      ctx.strokeStyle = 'rgba(200, 125, 85, 0.55)';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, ix + 10, iy + 6, iw - 20, 22, 6);
      ctx.fill();
      ctx.stroke();
      // Brass espresso machine + animated rising steam wisps
      ctx.fillStyle = '#D4A359';
      ctx.fillRect(cx - 14, iy + 10, 28, 12);
      ctx.strokeStyle = 'rgba(240, 232, 215, 0.38)';
      ctx.lineWidth = 1.1;
      for (let s = 0; s < 3; s++) {
        const sy = iy + 8 - ((t * 14 + s * 6) % 14);
        ctx.beginPath();
        ctx.arc(cx - 6 + s * 6 + Math.sin(t * 3 + s) * 2, sy, 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 3 cozy bistro tables
      for (let tb = 0; tb < 3; tb++) {
        const tx = ix + 34 + tb * ((iw - 68) / 2);
        const ty = iy + ih - 24;
        ctx.fillStyle = 'rgba(200, 125, 85, 0.24)';
        ctx.strokeStyle = 'rgba(232, 190, 118, 0.38)';
        ctx.beginPath();
        ctx.arc(tx, ty, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (zone.kind === 'reactor') {
    // FrostRing Geothermal Reactor Core: Pulsing fiery thermal coils & steel catwalks
    const pulse = 1 + Math.sin(t * 2.8) * 0.08;
    const heat = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52 * pulse);
    heat.addColorStop(0, 'rgba(255, 168, 76, 0.68)');
    heat.addColorStop(0.45, 'rgba(224, 90, 71, 0.32)');
    heat.addColorStop(1, 'rgba(224, 90, 71, 0)');
    ctx.fillStyle = heat;
    ctx.beginPath();
    ctx.arc(cx, cy, 54 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // Steel catwalk crossbeams
    ctx.strokeStyle = 'rgba(180, 196, 210, 0.24)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ix, cy);
    ctx.lineTo(ix + iw, cy);
    ctx.moveTo(cx, iy);
    ctx.lineTo(cx, iy + ih);
    ctx.stroke();
    // Concentric glowing coils
    ctx.strokeStyle = '#F2AE66';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FF6E54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 14 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFE4A8';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.kind === 'harbor') {
    // Old Harbor Pier: Animated teal sea water ripples + timber dock planks + moored fishing boat
    const waterGrad = ctx.createLinearGradient(zone.x, iy, zone.x + zone.width, iy);
    waterGrad.addColorStop(0, 'rgba(34, 118, 146, 0.45)');
    waterGrad.addColorStop(0.6, 'rgba(24, 88, 118, 0.24)');
    waterGrad.addColorStop(1, 'rgba(24, 88, 118, 0.05)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(zone.x + 2, iy - 6, iw * 0.56, ih + 14);
    // Gentle animated wave ripples
    ctx.strokeStyle = 'rgba(125, 206, 218, 0.42)';
    ctx.lineWidth = 1.1;
    for (let w = 0; w < 4; w++) {
      const wy = iy + 12 + w * 22;
      const shift = Math.sin(t * 2 + w) * 6;
      ctx.beginPath();
      ctx.moveTo(zone.x + 10 + shift, wy);
      ctx.quadraticCurveTo(zone.x + 36 + shift, wy - 4, zone.x + 62 + shift, wy);
      ctx.stroke();
    }
    // Timber wooden pier decking on right half
    ctx.fillStyle = 'rgba(130, 92, 58, 0.42)';
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.35)';
    drawRoundedRect(ctx, cx - 18, iy + 12, iw * 0.54, ih - 24, 4);
    ctx.fill();
    ctx.stroke();
    // Gently bobbing moored wooden boat
    const boatY = cy + Math.sin(t * 2.2) * 2.5;
    ctx.fillStyle = '#2A4D5E';
    ctx.strokeStyle = '#7DC4B8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(zone.x + 56, boatY, 22, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (zone.kind === 'market') {
    // Chang'an West Grain Exchange: Wooden market stalls, rice sacks & glowing red lanterns!
    for (let s = 0; s < 2; s++) {
      const sx = ix + 10 + s * (iw * 0.52);
      ctx.fillStyle = 'rgba(156, 98, 48, 0.36)';
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.52)';
      drawRoundedRect(ctx, sx, iy + 8, iw * 0.42, 26, 4);
      ctx.fill();
      ctx.stroke();
      // Awning stripes
      ctx.fillStyle = 'rgba(224, 90, 71, 0.38)';
      ctx.fillRect(sx + 4, iy + 8, 14, 10);
      ctx.fillRect(sx + 32, iy + 8, 14, 10);
      // Plump rice sacks stacked beside stall
      ctx.fillStyle = 'rgba(224, 202, 158, 0.55)';
      ctx.beginPath();
      ctx.ellipse(sx + 16, iy + 48, 9, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 32, iy + 50, 9, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 24, iy + 42, 8, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing Tang red paper lanterns at corners
    const lGlow = 0.72 + Math.sin(t * 3.1) * 0.18;
    [
      [ix + 10, iy + ih - 12],
      [ix + iw - 10, iy + ih - 12],
    ].forEach(([lx, ly]) => {
      ctx.fillStyle = `rgba(232, 96, 68, ${lGlow})`;
      ctx.shadowColor = '#FF7A54';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  } else if (zone.kind === 'teahouse') {
    // Chang'an Moonlight Teahouse: Storytelling stage, octagonal tea tables & warm lanterns
    ctx.fillStyle = 'rgba(139, 127, 214, 0.16)';
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.48)';
    drawRoundedRect(ctx, ix + 10, iy + 8, 72, ih - 18, 6);
    ctx.fill();
    ctx.stroke();
    // Octagonal tea tables on right
    for (let tb = 0; tb < 2; tb++) {
      const tx = ix + 124 + tb * 58;
      const ty = cy + (tb === 0 ? -10 : 12);
      ctx.fillStyle = 'rgba(132, 84, 52, 0.45)';
      ctx.strokeStyle = 'rgba(232, 190, 118, 0.45)';
      ctx.beginPath();
      ctx.arc(tx, ty, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E8BE76';
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Swaying warm red lantern
    ctx.fillStyle = 'rgba(235, 108, 76, 0.85)';
    ctx.shadowColor = '#E8A849';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(ix + iw - 14, iy + 14, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (zone.kind === 'council') {
    if (theme === 'corporate') {
      // HR Glassbox: 3 frosted glass interview booths with red status LEDs
      for (let b = 0; b < 3; b++) {
        const bx = ix + 6 + b * ((iw - 12) / 3);
        const bw = (iw - 24) / 3;
        ctx.fillStyle = 'rgba(224, 90, 71, 0.08)';
        ctx.strokeStyle = 'rgba(224, 150, 140, 0.42)';
        drawRoundedRect(ctx, bx, iy + 8, bw, ih - 16, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b === 1 ? '#E05A47' : '#D4A359';
        ctx.beginPath();
        ctx.arc(bx + bw - 8, iy + 15, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'changan') {
      // Yamen Court: Vermilion pillars + justice dais + iconic red Grievance Drum
      ctx.fillStyle = 'rgba(176, 68, 48, 0.22)';
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.48)';
      drawRoundedRect(ctx, cx - 54, iy + 6, 108, 28, 4);
      ctx.fill();
      ctx.stroke();
      // Grievance Drum at lower-left entrance
      ctx.fillStyle = '#B83D2E';
      ctx.strokeStyle = '#E8BE76';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ix + 24, iy + ih - 16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Semicircular Council Chamber / Town Hall amphitheater rings
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, iy + 14, 24, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, iy + 14, 42, 0, Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(212, 163, 89, 0.45)';
      ctx.beginPath();
      ctx.arc(cx, iy + 16, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (zone.kind === 'clinic') {
    // Medical Bay: Clean cross emblem + 3 hospital cots + live pulsing ECG line
    ctx.fillStyle = 'rgba(103, 183, 164, 0.14)';
    ctx.fillRect(cx - 12, cy - 4, 24, 8);
    ctx.fillRect(cx - 4, cy - 12, 8, 24);
    for (let c = 0; c < 3; c++) {
      const bx = ix + 12 + c * ((iw - 24) / 3);
      ctx.fillStyle = 'rgba(215, 232, 238, 0.16)';
      ctx.strokeStyle = 'rgba(103, 183, 164, 0.42)';
      drawRoundedRect(ctx, bx, iy + 10, 48, 22, 4);
      ctx.fill();
      ctx.stroke();
    }
    // Live ECG wave line
    ctx.strokeStyle = 'rgba(103, 224, 188, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const ecgY = iy + ih - 16;
    for (let ex = 0; ex <= iw - 24; ex += 6) {
      const phase = (ex + t * 40) % 48;
      const dy = phase > 20 && phase < 26 ? -8 : phase >= 26 && phase < 30 ? 5 : 0;
      if (ex === 0) ctx.moveTo(ix + 12 + ex, ecgY + dy);
      else ctx.lineTo(ix + 12 + ex, ecgY + dy);
    }
    ctx.stroke();
  } else if (zone.kind === 'granary') {
    // Sector C Vault / Imperial Granary: Sealed storage crates / grain bins + security chevrons
    for (let c = 0; c < 4; c++) {
      const cxBox = ix + 14 + c * ((iw - 28) / 4);
      ctx.fillStyle = theme === 'changan' ? 'rgba(164, 128, 76, 0.34)' : 'rgba(92, 108, 124, 0.34)';
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.45)';
      drawRoundedRect(ctx, cxBox, iy + 12, 36, 30, 4);
      ctx.fill();
      ctx.stroke();
      // Crimson seal strip
      ctx.fillStyle = 'rgba(224, 90, 71, 0.68)';
      ctx.fillRect(cxBox + 14, iy + 16, 8, 22);
    }
  } else if (zone.kind === 'press') {
    // Newsroom / Press Lobby: Editorial layout desk & glowing broadcast ticker strip
    ctx.fillStyle = 'rgba(139, 127, 214, 0.14)';
    ctx.strokeStyle = 'rgba(166, 120, 222, 0.42)';
    drawRoundedRect(ctx, ix + 16, iy + 12, iw - 32, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 190, 118, 0.38)';
    ctx.fillRect(ix + 24, iy + 22, iw - 48, 4);
  } else if (zone.kind === 'gate') {
    // Airlock & Radio / South Gate Post: Heavy gate arch + pulsing radio wave rings or braziers
    if (theme === 'frostpunk') {
      ctx.strokeStyle = 'rgba(124, 142, 196, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.stroke();
      const waveR = 12 + ((t * 22) % 34);
      ctx.strokeStyle = `rgba(125, 212, 240, ${Math.max(0, 0.6 - waveR / 56)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Tang South Gate arches + twin glowing braziers
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 46, iy + 10, 92, ih - 22);
      [cx - 56, cx + 56].forEach((bx) => {
        ctx.fillStyle = isDark ? '#FF9052' : '#E07A47';
        ctx.shadowColor = '#FF9052';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(bx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    }
  } else if (zone.kind === 'alley') {
    // Chang'an Artisan Alley: Glowing blacksmith hearth & warm red lantern
    const hearth = ctx.createRadialGradient(ix + 34, cy, 3, ix + 34, cy, 26);
    hearth.addColorStop(0, 'rgba(255, 134, 72, 0.65)');
    hearth.addColorStop(1, 'rgba(255, 134, 72, 0)');
    ctx.fillStyle = hearth;
    ctx.beginPath();
    ctx.arc(ix + 34, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332620';
    ctx.strokeStyle = '#E07A5F';
    drawRoundedRect(ctx, ix + 24, cy - 10, 20, 20, 4);
    ctx.fill();
    ctx.stroke();
  } else {
    // Plaza (Clocktower Square / Ration Hall / Drum Tower Plaza / Smoking Balcony)
    ctx.strokeStyle = `${zone.accentColor}44`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(iw, ih) * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `${zone.accentColor}22`;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// Expressive 2.5D Stylized Character Sprite Renderer (driven by characterArt.ts)
// ============================================================================
function drawExpressiveNpcSprite(
  ctx: CanvasRenderingContext2D,
  npc: NpcAgent,
  profile: CharacterVisualProfile,
  anim: AnimEntityState,
  t: number,
  isSelected: boolean,
  isHovered: boolean,
  factionColor: string,
  isPlayerRole = false,
  isSpotlight = false
) {
  const speed = Math.hypot(anim.vx, anim.vy);
  const walking = speed > 0.35;
  const walkPhase = t * 9.5 + npc.avatarSeed * 1.7;
  const stride = walking ? Math.sin(walkPhase) * 2.6 : 0;
  const sway = walking ? Math.sin(walkPhase) * 0.08 : Math.sin(t * 2.2 + npc.avatarSeed) * 0.015;
  const bob = walking ? Math.abs(Math.cos(walkPhase)) * -2.6 : Math.sin(t * 3.0 + npc.avatarSeed) * 1.1;
  const panicJitter = npc.dominantMood === 'panicked' ? Math.sin(t * 28 + npc.avatarSeed) * 0.9 : 0;

  const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
  const isVip = npc.influence >= 8;
  const isBroken = Boolean(npc.breakingPointTriggered);
  const x = anim.x + panicJitter;
  const y = anim.y;

  // 0. Pulsing Golden Spotlight Halo for this turn's key drama actors!
  if (isSpotlight) {
    const spotPulse = 27 + Math.sin(t * 4.4 + npc.avatarSeed) * 3.5;
    const spotGrad = ctx.createRadialGradient(x, y - 2, 4, x, y - 2, spotPulse + 8);
    spotGrad.addColorStop(0, 'rgba(246, 212, 132, 0.34)');
    spotGrad.addColorStop(0.55, 'rgba(212, 163, 89, 0.14)');
    spotGrad.addColorStop(1, 'rgba(212, 163, 89, 0)');
    ctx.fillStyle = spotGrad;
    ctx.beginPath();
    ctx.arc(x, y - 2, spotPulse + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y - 1);
    ctx.rotate(-t * 0.65);
    ctx.strokeStyle = 'rgba(248, 214, 134, 0.86)';
    ctx.lineWidth = 1.9;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, spotPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 0b. Warm Gold Player-Role Floor Aura
  if (isPlayerRole) {
    const roleGrad = ctx.createRadialGradient(x, y + 8, 2, x, y + 8, 26);
    roleGrad.addColorStop(0, 'rgba(245, 208, 122, 0.42)');
    roleGrad.addColorStop(1, 'rgba(212, 163, 89, 0)');
    ctx.fillStyle = roleGrad;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1. Ground Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 12.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. VIP Rotating Brass-Gold Aura Ring
  if (isVip) {
    ctx.save();
    ctx.translate(x, y + 11);
    ctx.scale(1, 0.42);
    ctx.rotate(t * 0.9);
    ctx.strokeStyle = 'rgba(232, 190, 118, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 3. Selection / Hover / Breaking Point / Panic / Whisper Halo
  if (isSelected || isHovered || isBroken || npc.dominantMood === 'panicked' || npc.pendingWhispers.length > 0) {
    const haloR = isSelected ? 21 + Math.sin(t * 5.2) * 2 : isBroken ? 22 + Math.sin(t * 7) * 2.5 : 18;
    ctx.beginPath();
    ctx.arc(x, y - 1, haloR, 0, Math.PI * 2);
    ctx.strokeStyle = isBroken
      ? '#FF4E42'
      : isSelected
        ? '#F2CE82'
        : npc.pendingWhispers.length > 0
          ? '#A494F8'
          : moodSpec.color;
    ctx.lineWidth = isSelected || isBroken ? 2.4 : 1.5;
    if (npc.dominantMood === 'scheming') ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(sway);

  // 4. Animated Feet / Boots
  ctx.fillStyle = '#141821';
  ctx.beginPath();
  ctx.ellipse(-3.6, 10 + stride * 0.4, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(3.6, 10 - stride * 0.4, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5. Back Hair Silhouette (for longer hairstyles)
  const longHair =
    profile.hairStyle === 'wavy_bob' ||
    profile.hairStyle === 'asym_bob' ||
    profile.hairStyle === 'half_ponytail' ||
    profile.hairStyle === 'long_disheveled' ||
    profile.hairStyle === 'braided_side' ||
    profile.hairStyle === 'tang_lady_bun';
  if (longHair) {
    ctx.fillStyle = profile.hairColor;
    drawRoundedRect(ctx, -9.2, -16, 18.4, 15, 6);
    ctx.fill();
  }
  if (profile.hairStyle === 'hooded_cowl') {
    ctx.fillStyle = profile.outfitPrimary;
    ctx.strokeStyle = '#0A0D12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -10, 10.2, Math.PI, Math.PI * 2);
    ctx.lineTo(10.2, 2);
    ctx.lineTo(-10.2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 6. Stylized Expressive Outfit Torso
  const isRobe =
    profile.outfitStyle.startsWith('tang_') ||
    profile.outfitStyle === 'silk_kaftan' ||
    profile.outfitStyle === 'prophet_cloak' ||
    profile.outfitStyle === 'trenchcoat';

  ctx.fillStyle = profile.outfitPrimary;
  ctx.strokeStyle = '#0A0D12';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (isRobe) {
    ctx.moveTo(-8.5, -3);
    ctx.quadraticCurveTo(0, -6, 8.5, -3);
    ctx.lineTo(10.2, 10);
    ctx.lineTo(-10.2, 10);
    ctx.closePath();
  } else {
    drawRoundedRect(ctx, -8.8, -4, 17.6, 14, 5);
  }
  ctx.fill();
  ctx.stroke();

  // Outfit inner detail (tie / collar / fur ruff / hanfu sash / overalls / apron)
  if (profile.outfitStyle === 'pinstripe_suit') {
    ctx.fillStyle = profile.outfitSecondary;
    ctx.beginPath();
    ctx.moveTo(-3.5, -3.5);
    ctx.lineTo(3.5, -3.5);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = profile.outfitTrim;
    ctx.fillRect(-1.1, -2.5, 2.2, 9.5);
  } else if (profile.outfitStyle === 'arctic_greatcoat' || profile.outfitStyle === 'fur_parka') {
    // Plush fur collar ruff
    ctx.fillStyle = profile.outfitSecondary;
    ctx.beginPath();
    ctx.ellipse(0, -3, 9.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.outfitStyle === 'lab_coat') {
    ctx.fillStyle = profile.outfitSecondary;
    ctx.fillRect(-2.6, -3.5, 5.2, 12.5);
  } else if (profile.outfitStyle === 'barista_apron') {
    ctx.fillStyle = profile.outfitSecondary;
    ctx.fillRect(-8, -3.5, 16, 4);
    ctx.fillStyle = profile.outfitPrimary;
    ctx.fillRect(-6, 0, 12, 9.5);
  } else if (profile.outfitStyle === 'miner_boiler' || profile.outfitStyle === 'engineer_vest') {
    ctx.fillStyle = profile.outfitSecondary;
    ctx.fillRect(-4.5, -3, 9, 12);
    ctx.fillStyle = profile.outfitTrim;
    ctx.fillRect(-6.5, 1, 2.5, 2);
    ctx.fillRect(4, 1, 2.5, 2);
  } else if (profile.outfitStyle === 'tang_official') {
    // Embroidered square rank chest badge
    ctx.fillStyle = profile.outfitTrim;
    ctx.fillRect(-3.6, 0, 7.2, 5.5);
  } else if (profile.outfitStyle.startsWith('tang_') || profile.outfitStyle === 'silk_kaftan') {
    // Cross-collar sash line
    ctx.strokeStyle = profile.outfitTrim;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-5, -3.5);
    ctx.lineTo(4.5, 8.5);
    ctx.stroke();
  } else {
    // Hoodie / blazer lapel trim
    ctx.strokeStyle = profile.outfitTrim;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 9.5);
    ctx.stroke();
  }

  // Scarf / Stethoscope / Neck Headphones on collar
  if (profile.accessory === 'scarf' || profile.secondaryAccessory === 'scarf') {
    ctx.fillStyle = profile.outfitTrim;
    drawRoundedRect(ctx, -7.2, -4.8, 14.4, 3.8, 2);
    ctx.fill();
  }
  if (profile.accessory === 'stethoscope') {
    ctx.strokeStyle = '#1A242E';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -1, 4.8, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = '#63C9BD';
    ctx.beginPath();
    ctx.arc(0, 4.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (profile.accessory === 'neck_headphones') {
    ctx.fillStyle = '#242D3D';
    ctx.fillRect(-7.5, -4, 3.2, 4.8);
    ctx.fillRect(4.3, -4, 3.2, 4.8);
  }

  // 7. Side-held Props (Folding Fan / Wrench / Scroll)
  if (profile.accessory === 'folding_fan') {
    ctx.save();
    ctx.translate(9.5 * anim.facing, 1);
    ctx.fillStyle = '#F2E7D0';
    ctx.strokeStyle = '#7A5632';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.arc(0, 4, 8, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (profile.accessory === 'wrench') {
    ctx.strokeStyle = '#B8C4D0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(9 * anim.facing, 5);
    ctx.lineTo(11 * anim.facing, -7);
    ctx.stroke();
  } else if (profile.accessory === 'scroll_bundle') {
    ctx.fillStyle = '#EFE4CC';
    ctx.fillRect(-10.5 * anim.facing, -1, 3.5, 9);
  }

  // 8. Sculpted Head with Character Skin Tone
  ctx.fillStyle = profile.skinTone;
  ctx.strokeStyle = '#151B26';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -10.5, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Facial hair
  if (profile.facialHair === 'full_beard' || profile.facialHair === 'scholar_beard') {
    ctx.fillStyle = profile.hairColor;
    ctx.beginPath();
    ctx.arc(0, -8.5, 6.6, 0.2, Math.PI - 0.2);
    ctx.fill();
  } else if (profile.facialHair === 'goatee' || profile.facialHair === 'mustache') {
    ctx.fillStyle = profile.hairColor;
    ctx.fillRect(-2.6, -6.5, 5.2, 1.5);
  }

  // 9. LIVE Mood-Reactive Mini Face (Eyes + Catchlights + Brows + Mood Micro-Emblem)
  const fx = anim.facing * 1.1;
  ctx.fillStyle = '#141821';
  const eyeR = npc.dominantMood === 'panicked' ? 1.4 : 1.1;
  ctx.beginPath();
  ctx.arc(-2.6 + fx, -10.4, eyeR, 0, Math.PI * 2);
  ctx.arc(2.6 + fx, -10.4, eyeR, 0, Math.PI * 2);
  ctx.fill();
  // Specular eye catchlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-2.2 + fx, -10.8, 0.42, 0, Math.PI * 2);
  ctx.arc(3.0 + fx, -10.8, 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Subtle panicked sweat droplet on sprite temple
  if (npc.dominantMood === 'panicked') {
    ctx.fillStyle = '#9AD8F5';
    ctx.beginPath();
    ctx.arc(5.8, -12.6, 1.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (npc.dominantMood === 'angry') {
    ctx.strokeStyle = '#FF6C54';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5.6, -15);
    ctx.lineTo(7.4, -13.2);
    ctx.moveTo(7.4, -15);
    ctx.lineTo(5.6, -13.2);
    ctx.stroke();
  }

  // Expressive eyebrows
  ctx.strokeStyle = profile.hairColor;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  if (npc.dominantMood === 'angry') {
    ctx.moveTo(-4.4 + fx, -13.2);
    ctx.lineTo(-1.1 + fx, -11.9);
    ctx.moveTo(4.4 + fx, -13.2);
    ctx.lineTo(1.1 + fx, -11.9);
  } else if (npc.dominantMood === 'anxious' || npc.dominantMood === 'panicked') {
    ctx.moveTo(-4.4 + fx, -12.0);
    ctx.lineTo(-1.2 + fx, -13.3);
    ctx.moveTo(4.4 + fx, -12.0);
    ctx.lineTo(1.2 + fx, -13.3);
  } else if (npc.dominantMood === 'scheming') {
    ctx.moveTo(-4.4 + fx, -12.3);
    ctx.lineTo(-1.2 + fx, -12.0);
    ctx.moveTo(1.2 + fx, -12.2);
    ctx.lineTo(4.4 + fx, -13.4);
  } else {
    ctx.moveTo(-4.2 + fx, -12.5);
    ctx.lineTo(-1.2 + fx, -12.5);
    ctx.moveTo(1.2 + fx, -12.5);
    ctx.lineTo(4.2 + fx, -12.5);
  }
  ctx.stroke();

  // 10. Distinct Front Hair Cap
  ctx.fillStyle = profile.hairColor;
  ctx.beginPath();
  ctx.arc(0, -11.5, 7.9, Math.PI * 1.04, Math.PI * 1.96);
  if (profile.hairStyle === 'pompadour' || profile.hairStyle === 'rebel_undercut') {
    ctx.quadraticCurveTo(3, -21, -5, -17.5);
  } else if (profile.hairStyle === 'spiky_youth') {
    ctx.lineTo(6, -18);
    ctx.lineTo(1, -20.5);
    ctx.lineTo(-4, -18.5);
  }
  ctx.closePath();
  ctx.fill();

  // Bun / Topknot / Hairpin
  if (profile.hairStyle === 'tang_topknot' || profile.hairStyle === 'tang_lady_bun' || profile.hairStyle === 'swept_updo') {
    ctx.fillStyle = profile.hairColor;
    ctx.beginPath();
    ctx.arc(0, -19.2, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (profile.hairStyle === 'cloth_headband') {
    ctx.fillStyle = profile.outfitTrim;
    ctx.fillRect(-7.6, -15.5, 15.2, 2.3);
  }

  // 11. Signature Head & Face Accessories (Glasses, Goggles, Hats, Futou, Headset)
  if (
    profile.accessory === 'gold_glasses' ||
    profile.accessory === 'thick_glasses' ||
    profile.accessory === 'round_glasses'
  ) {
    ctx.strokeStyle = profile.accessory === 'gold_glasses' ? '#E8BE76' : '#151A24';
    ctx.lineWidth = 1.05;
    ctx.strokeRect(-5 + fx, -11.8, 3.8, 2.8);
    ctx.strokeRect(1.2 + fx, -11.8, 3.8, 2.8);
    ctx.beginPath();
    ctx.moveTo(-1.2 + fx, -10.5);
    ctx.lineTo(1.2 + fx, -10.5);
    ctx.stroke();
  } else if (profile.accessory === 'brass_monocle') {
    ctx.strokeStyle = '#E8BE76';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(2.6 + fx, -10.4, 2.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (profile.accessory === 'forehead_goggles' || profile.accessory === 'snow_goggles') {
    ctx.fillStyle = profile.accessory === 'snow_goggles' ? '#70B8EB' : '#E59A54';
    ctx.strokeStyle = '#1D222B';
    ctx.lineWidth = 0.9;
    drawRoundedRect(ctx, -5.6, -16.8, 4.8, 3.2, 1.4);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 0.8, -16.8, 4.8, 3.2, 1.4);
    ctx.fill();
    ctx.stroke();
  } else if (profile.accessory === 'broadcast_headset') {
    ctx.strokeStyle = '#202634';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -11, 8.8, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = profile.outfitTrim;
    ctx.fillRect(-9.5, -13, 2.8, 5.2);
    ctx.fillRect(6.7, -13, 2.8, 5.2);
  }

  // Hats & Headpieces
  if (profile.accessory === 'futou_hat') {
    // Iconic Tang Winged Official Hat (幞头)!
    ctx.fillStyle = '#181B22';
    ctx.strokeStyle = '#D4A359';
    ctx.lineWidth = 0.7;
    drawRoundedRect(ctx, -6.5, -20.5, 13, 6.2, 2.5);
    ctx.fill();
    ctx.stroke();
    // Signature horizontal side wings!
    ctx.fillStyle = '#1A1E26';
    ctx.fillRect(-14.5, -17.5, 8.5, 2.2);
    ctx.fillRect(6, -17.5, 8.5, 2.2);
  } else if (profile.accessory === 'captain_cap' || profile.accessory === 'sheriff_cap') {
    ctx.fillStyle = profile.accessory === 'captain_cap' ? '#1A3447' : '#203148';
    drawRoundedRect(ctx, -8.2, -20, 16.4, 5.8, 2.5);
    ctx.fill();
    ctx.fillStyle = '#0D121A';
    ctx.fillRect(-9.2, -15, 18.4, 2);
    ctx.fillStyle = '#E8BE76';
    ctx.beginPath();
    ctx.arc(0, -17.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.accessory === 'turban_cap') {
    ctx.fillStyle = '#8A3B28';
    ctx.beginPath();
    ctx.ellipse(0, -17.2, 8.6, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E8BE76';
    ctx.beginPath();
    ctx.arc(0, -17.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.accessory === 'jade_hairpin') {
    ctx.strokeStyle = '#E8BE76';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-8, -19.5);
    ctx.lineTo(8.5, -18);
    ctx.stroke();
    ctx.fillStyle = '#63C9BD';
    ctx.beginPath();
    ctx.arc(8.5, -18, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.accessory === 'jade_crown') {
    ctx.fillStyle = '#4BA39B';
    ctx.strokeStyle = '#E8BE76';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-3.4, -22, 6.8, 3.6);
    ctx.strokeRect(-3.4, -22, 6.8, 3.6);
  }

  ctx.restore(); // end sway/bob sprite transform

  // 12. Mood Status Gem + VIP Gold Star Crest
  ctx.fillStyle = moodSpec.color;
  ctx.beginPath();
  ctx.arc(x + 10, y - 14 + bob, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0A0D12';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (isVip && !isPlayerRole) {
    ctx.fillStyle = '#F2CE82';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', x - 10, y - 13 + bob);
  }

  // 12b. Distinctive Golden Crown/Badge "★ 你" above player's played NPC
  if (isPlayerRole) {
    const floatY = y - 38 + bob + Math.sin(t * 3.4) * 1.4;
    const badgeLabel = '★ 你';
    ctx.save();
    ctx.font = '800 10px "Noto Sans SC", sans-serif';
    const bw = ctx.measureText(badgeLabel).width + 14;
    const bh = 17;
    const bx = x - bw / 2;
    const by = floatY - bh / 2;

    const goldGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    goldGrad.addColorStop(0, '#FAE09B');
    goldGrad.addColorStop(1, '#D49E48');
    ctx.shadowColor = 'rgba(242, 206, 130, 0.72)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = goldGrad;
    drawRoundedRect(ctx, bx, by, bw, bh, 8.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#FFF3CE';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Small downward pointer stem
    ctx.fillStyle = '#E5B45F';
    ctx.beginPath();
    ctx.moveTo(x - 3.5, by + bh - 0.5);
    ctx.lineTo(x, by + bh + 4);
    ctx.lineTo(x + 3.5, by + bh - 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#140E05';
    ctx.textAlign = 'center';
    ctx.fillText(badgeLabel, x, by + 12);
    ctx.restore();
  }

  // 13. Crisp Editorial Nameplate with Faction Emblem Pip (concise label for long titles)
  const displayName =
    npc.name.length > 7
      ? (npc.name.includes('·') ? npc.name.split('·')[1] : npc.name).slice(0, 5)
      : npc.name;
  ctx.font =
    isSelected || isHovered || isPlayerRole
      ? '700 10.5px "Noto Sans SC", sans-serif'
      : '500 9.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(displayName).width + 16;
  ctx.fillStyle = isSelected
    ? 'rgba(212, 163, 89, 0.94)'
    : isPlayerRole
      ? 'rgba(34, 26, 14, 0.94)'
      : 'rgba(10, 14, 20, 0.84)';
  drawRoundedRect(ctx, x - tw / 2, y + 14, tw, 15.5, 4.5);
  ctx.fill();
  ctx.strokeStyle = isSelected
    ? '#F5D692'
    : isPlayerRole
      ? '#F2CE82'
      : isSpotlight
        ? 'rgba(242, 206, 130, 0.85)'
        : `${factionColor}66`;
  ctx.lineWidth = isPlayerRole || isSpotlight ? 1.25 : 0.9;
  ctx.stroke();

  // Faction diamond emblem left of name
  ctx.fillStyle = isSelected ? '#161008' : isPlayerRole ? '#F2CE82' : factionColor;
  ctx.beginPath();
  ctx.arc(x - tw / 2 + 6, y + 21.6, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isSelected ? '#0E0B06' : isPlayerRole ? '#FCE6AE' : '#EDE5D2';
  ctx.fillText(displayName, x + 3, y + 25);
  ctx.textAlign = 'left';
}

// ============================================================================
// Fog of War: Shrouded Zone Dark-Indigo Mist Veil & Mysterious "?" Silhouettes
// ============================================================================
function drawShroudedZoneFogVeil(ctx: CanvasRenderingContext2D, zone: WorldZone, t: number) {
  ctx.save();
  drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
  ctx.clip();

  // Translucent dark-indigo atmospheric fog veil across the room interior (keeping header plaque crisp)
  const veilTop = zone.y + 27;
  const veilH = Math.max(20, zone.height - 27);
  const veilGrad = ctx.createLinearGradient(zone.x, veilTop, zone.x + zone.width, zone.y + zone.height);
  veilGrad.addColorStop(0, 'rgba(14, 13, 36, 0.8)');
  veilGrad.addColorStop(0.5, 'rgba(26, 22, 62, 0.76)');
  veilGrad.addColorStop(1, 'rgba(13, 12, 32, 0.84)');
  ctx.fillStyle = veilGrad;
  ctx.fillRect(zone.x, veilTop, zone.width, veilH);

  // Soft drifting mist plumes
  for (let i = 0; i < 3; i++) {
    const driftX = zone.x + zone.width * (0.22 + i * 0.28) + Math.sin(t * 0.45 + i * 2.1 + zone.x * 0.01) * 16;
    const driftY = veilTop + veilH * (0.45 + (i % 2) * 0.2) + Math.cos(t * 0.38 + i * 1.6) * 8;
    const mistR = Math.max(46, Math.min(zone.width, zone.height) * 0.44);
    const mistGrad = ctx.createRadialGradient(driftX, driftY, 4, driftX, driftY, mistR);
    mistGrad.addColorStop(0, 'rgba(128, 114, 220, 0.2)');
    mistGrad.addColorStop(0.6, 'rgba(72, 62, 146, 0.09)');
    mistGrad.addColorStop(1, 'rgba(20, 18, 46, 0)');
    ctx.fillStyle = mistGrad;
    ctx.beginPath();
    ctx.arc(driftX, driftY, mistR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle centered watermark: "迷雾区 · 情报未明"
  const cx = zone.x + zone.width / 2;
  const cy = veilTop + veilH / 2;
  ctx.font = '700 11px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(210, 202, 252, 0.62)';
  ctx.fillText('迷雾区 · 情报未明', cx, cy + 4);
  ctx.textAlign = 'left';

  ctx.restore();

  // Dashed indigo mist outline around the shrouded zone
  ctx.save();
  ctx.strokeStyle = 'rgba(154, 138, 238, 0.52)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawShroudedNpcSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  seed: number
) {
  const pulse = 0.72 + Math.sin(t * 2.2 + seed * 1.4) * 0.14;
  const bob = Math.sin(t * 1.9 + seed) * 1.1;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(6, 5, 18, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Misty indigo halo
  const halo = ctx.createRadialGradient(x, y - 3, 2, x, y - 3, 20);
  halo.addColorStop(0, `rgba(148, 132, 236, ${0.32 * pulse})`);
  halo.addColorStop(1, 'rgba(148, 132, 236, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y - 3, 20, 0, Math.PI * 2);
  ctx.fill();

  // Cloaked mystery silhouette torso
  ctx.fillStyle = 'rgba(26, 23, 56, 0.92)';
  ctx.strokeStyle = `rgba(176, 162, 250, ${0.58 * pulse})`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x - 7.5, y - 2 + bob);
  ctx.quadraticCurveTo(x, y - 5 + bob, x + 7.5, y - 2 + bob);
  ctx.lineTo(x + 9.5, y + 10 + bob);
  ctx.lineTo(x - 9.5, y + 10 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hooded head silhouette
  ctx.beginPath();
  ctx.arc(x, y - 10 + bob, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp glowing "?" glyph
  ctx.font = '800 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(226, 218, 255, ${0.92 * pulse})`;
  ctx.fillText('?', x, y - 6 + bob);

  // Subtle unknown tag underneath
  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(176, 166, 230, 0.72)';
  ctx.fillText('???', x, y + 22);
  ctx.textAlign = 'left';
  ctx.restore();
}

// ============================================================================
// Live Confrontation Dramatic Sparks & Spotlight Ring Renderer
// ============================================================================
function drawConfrontationClash(
  ctx: CanvasRenderingContext2D,
  fromPos: Vec2,
  toPos: Vec2,
  t: number,
  label?: string
): { x: number; y: number; w: number; h: number } {
  const mx = (fromPos.x + toPos.x) / 2;
  const my = (fromPos.y + toPos.y) / 2;
  const dist = Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y);
  const ringR = Math.max(30, Math.min(68, dist * 0.5 + 16));

  ctx.save();
  // Pulsing dramatic crimson-gold arena spotlight ring
  const pulse = 1 + Math.sin(t * 7) * 0.08;
  const spotGrad = ctx.createRadialGradient(mx, my, 4, mx, my, ringR * pulse);
  spotGrad.addColorStop(0, 'rgba(255, 110, 82, 0.34)');
  spotGrad.addColorStop(0.6, 'rgba(224, 90, 71, 0.14)');
  spotGrad.addColorStop(1, 'rgba(224, 90, 71, 0)');
  ctx.fillStyle = spotGrad;
  ctx.beginPath();
  ctx.arc(mx, my, ringR * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 126, 98, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(mx, my, ringR * 0.85 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Jagged lightning clash arc connecting the two rivals
  ctx.strokeStyle = '#FFD37A';
  ctx.shadowColor = '#FF5E47';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(fromPos.x, fromPos.y - 6);
  const segments = 5;
  for (let i = 1; i < segments; i++) {
    const ratio = i / segments;
    const lx = fromPos.x + (toPos.x - fromPos.x) * ratio;
    const ly = fromPos.y - 6 + (toPos.y - fromPos.y) * ratio;
    const jitter = Math.sin(t * 24 + i * 4.1) * 7;
    ctx.lineTo(lx + jitter * 0.5, ly - 10 + jitter);
  }
  ctx.lineTo(toPos.x, toPos.y - 6);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Crossed glowing clash sparks at midpoint
  for (let s = 0; s < 6; s++) {
    const ang = t * 4.5 + (s * Math.PI) / 3;
    const sr = 6 + ((t * 28 + s * 4) % 14);
    ctx.strokeStyle = s % 2 === 0 ? '#FFE296' : '#FF6C54';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(ang) * (sr - 4), my - 10 + Math.sin(ang) * (sr - 4));
    ctx.lineTo(mx + Math.cos(ang) * sr, my - 10 + Math.sin(ang) * sr);
    ctx.stroke();
  }

  // Crisp compact editorial clash badge (clamped cleanly inside diorama bounds)
  const raw = (label || '当面对峙').replace(/^⚡\s*/, '');
  const shortText = raw.includes('铁证') || raw.includes('证据') ? '铁证质询' : raw.length > 6 ? '当面对峙' : raw;
  const badge = `⚡ ${shortText}`;
  ctx.font = '700 9.5px "Noto Sans SC", sans-serif';
  const bw = ctx.measureText(badge).width + 14;
  const bh = 17;
  const bx = Math.max(26, Math.min(WORLD_W - bw - 26, mx - bw / 2));
  const by = Math.max(24, Math.min(WORLD_H - bh - 26, my - 36));
  ctx.fillStyle = 'rgba(28, 11, 13, 0.94)';
  drawRoundedRect(ctx, bx, by, bw, bh, 6);
  ctx.fill();
  ctx.strokeStyle = '#FF745C';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#FFD99E';
  ctx.textAlign = 'center';
  ctx.fillText(badge, bx + bw / 2, by + 11.8);
  ctx.textAlign = 'left';

  ctx.restore();
  return { x: bx, y: by, w: bw, h: bh };
}

export const WorldCanvas2D: React.FC<Props> = ({
  world,
  selectedNpcId,
  selectedZoneId,
  liveThoughtToast,
  compactStoryMode = false,
  onSelectNpc,
  onSelectZone,
  onMovePlayer,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef(world);
  worldRef.current = world;

  const compactStoryModeRef = useRef(compactStoryMode);
  compactStoryModeRef.current = compactStoryMode;

  const selectedNpcRef = useRef(selectedNpcId);
  selectedNpcRef.current = selectedNpcId;
  const selectedZoneRef = useRef(selectedZoneId);
  selectedZoneRef.current = selectedZoneId;

  const [overlay, setOverlay] = useState<MapOverlayMode>('diorama');
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  const [hoveredNpcId, setHoveredNpcId] = useState<string | null>(null);
  const hoveredNpcRef = useRef<string | null>(null);
  hoveredNpcRef.current = hoveredNpcId;

  // Camera transform in screen pixels
  const camRef = useRef({ zoom: 1, panX: 0, panY: 0, initialized: false });
  const userMovedCamRef = useRef(false);
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  // Smooth interpolated visual positions + velocity + facing for all NPCs + Player
  const animPosRef = useRef<Map<string, AnimEntityState>>(new Map());
  const particlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number }>>(
    Array.from({ length: 64 }, (_, i) => ({
      x: (i * 97) % WORLD_W,
      y: (i * 61) % WORLD_H,
      vx: -0.35 - (i % 4) * 0.15,
      vy: 0.9 + (i % 5) * 0.35,
      size: 1.2 + (i % 3) * 0.9,
      alpha: 0.2 + (i % 4) * 0.12,
    }))
  );

  // Fit world cleanly into container with generous viewport fill & crisp HUD clearance
  const resetCamera = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const isStory = compactStoryModeRef.current;
    const scaleX = (rect.width - (isStory ? 12 : 14)) / (isStory ? 968 : 932);
    const scaleY = (rect.height - (isStory ? 24 : 92)) / (isStory ? 616 : 596);
    const zoom = Math.max(0.55, Math.min(1.36, Math.min(scaleX, scaleY)));
    camRef.current = {
      zoom,
      panX: (rect.width - WORLD_W * zoom) / 2,
      panY: (rect.height - WORLD_H * zoom) / 2 - (isStory ? 0 : 4),
      initialized: true,
    };
    userMovedCamRef.current = false;
  };

  // Re-fit camera smoothly when switching world or Story/Director canvas layout
  useEffect(() => {
    resetCamera();
  }, [world.worldId, compactStoryMode]);

  // Keyboard WASD / Arrow support in Director Player Mode (skip when inhabiting a cast NPC role)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (worldRef.current.playMode !== 'player') return;
      if (compactStoryModeRef.current || worldRef.current.playerPersona?.mode === 'role') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const step = 38;
      const p = worldRef.current.player.position;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        onMovePlayer({ x: p.x, y: p.y - step });
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        onMovePlayer({ x: p.x, y: p.y + step });
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        onMovePlayer({ x: p.x - step, y: p.y });
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        onMovePlayer({ x: p.x + step, y: p.y });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onMovePlayer]);

  // Main 60fps Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      if (!camRef.current.initialized || (compactStoryModeRef.current && !userMovedCamRef.current)) {
        resetCamera();
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    const render = (timeMs: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const curWorld = worldRef.current;
      const cam = camRef.current;
      const t = timeMs / 1000;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Background Theme Atmosphere
      const bgColors: Record<WorldState['theme'], [string, string]> = {
        corporate: ['#0D131D', '#090D14'],
        frostpunk: ['#0C151C', '#080E14'],
        coastal: ['#0E1721', '#091119'],
        changan: ['#16120E', '#0D0B08'],
      };
      const [cTop, cBot] = bgColors[curWorld.theme] || bgColors.corporate;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, cTop);
      grad.addColorStop(1, cBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // World transform
      ctx.save();
      ctx.translate(cam.panX, cam.panY);
      ctx.scale(cam.zoom, cam.zoom);

      // 2. Illustrated Cartographic Diorama Board Base
      ctx.save();
      drawRoundedRect(ctx, 16, 14, WORLD_W - 32, WORLD_H - 28, 18);
      ctx.fillStyle =
        curWorld.theme === 'changan'
          ? '#1A1510'
          : curWorld.theme === 'frostpunk'
            ? '#0F1A22'
            : curWorld.theme === 'coastal'
              ? '#111C27'
              : '#111824';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.clip();

      // Subtle architectural blueprint grid
      ctx.strokeStyle =
        curWorld.theme === 'changan'
          ? 'rgba(212, 163, 89, 0.055)'
          : 'rgba(232, 223, 200, 0.036)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < WORLD_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, WORLD_H - 14);
        ctx.stroke();
      }
      for (let gy = 40; gy < WORLD_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(16, gy);
        ctx.lineTo(WORLD_W - 16, gy);
        ctx.stroke();
      }

      // Theme-specific environmental landscape motifs
      if (curWorld.theme === 'coastal') {
        const waterGrad = ctx.createLinearGradient(16, 0, 145, 0);
        waterGrad.addColorStop(0, 'rgba(42, 128, 164, 0.34)');
        waterGrad.addColorStop(1, 'rgba(42, 128, 164, 0)');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(16, 14, 130, WORLD_H - 28);
        // Animated coastal ocean swells on western shoreline
        ctx.strokeStyle = 'rgba(120, 205, 224, 0.22)';
        ctx.lineWidth = 1.2;
        for (let wy = 45; wy < WORLD_H - 35; wy += 48) {
          const shift = Math.sin(t * 1.4 + wy * 0.04) * 8;
          ctx.beginPath();
          ctx.moveTo(22 + shift, wy);
          ctx.quadraticCurveTo(48 + shift, wy - 7, 74 + shift, wy);
          ctx.stroke();
        }
        // Rotating golden lighthouse beam from Harbor Cafe
        ctx.save();
        ctx.translate(790, 290);
        ctx.rotate(t * 0.26);
        const beam = ctx.createLinearGradient(0, 0, 280, 0);
        beam.addColorStop(0, 'rgba(238, 198, 122, 0.16)');
        beam.addColorStop(1, 'rgba(238, 198, 122, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(280, -32);
        ctx.lineTo(280, 32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (curWorld.theme === 'frostpunk') {
        // Concentric thermal rings radiating from central Reactor Core
        const pulse = 1 + Math.sin(t * 2.1) * 0.04;
        for (let r = 90; r <= 360; r += 75) {
          ctx.beginPath();
          ctx.arc(500, 298, r * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(224, 122, 95, ${Math.max(0.03, 0.16 - r / 2600)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      } else if (curWorld.theme === 'changan') {
        // Traditional Tang-dynasty ward double-border ornaments & corner frets
        ctx.strokeStyle = 'rgba(212, 163, 89, 0.2)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(28, 26, WORLD_W - 56, WORLD_H - 52);
        ctx.strokeStyle = 'rgba(212, 163, 89, 0.1)';
        ctx.strokeRect(34, 32, WORLD_W - 68, WORLD_H - 64);
      } else {
        // Corporate: Subtle warm architectural atrium spotlight glow
        const atriumGlow = ctx.createRadialGradient(500, 300, 30, 500, 300, 420);
        atriumGlow.addColorStop(0, 'rgba(212, 163, 89, 0.055)');
        atriumGlow.addColorStop(1, 'rgba(17, 24, 36, 0)');
        ctx.fillStyle = atriumGlow;
        ctx.fillRect(16, 14, WORLD_W - 32, WORLD_H - 28);
      }

      // 3. Draw Theme-Styled Roads, Cobblestones & Corridors connecting zones
      const zoneMap = new Map<string, WorldZone>(curWorld.zones.map((z) => [z.id, z]));
      for (const road of curWorld.roads) {
        const zA = zoneMap.get(road.fromZoneId);
        const zB = zoneMap.get(road.toZoneId);
        if (!zA || !zB) continue;
        const ax = zA.x + zA.width / 2;
        const ay = zA.y + zA.height / 2;
        const bx = zB.x + zB.width / 2;
        const by = zB.y + zB.height / 2;

        // Road bed
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.strokeStyle =
          curWorld.theme === 'changan'
            ? 'rgba(186, 146, 86, 0.12)'
            : curWorld.theme === 'frostpunk'
              ? 'rgba(116, 164, 188, 0.11)'
              : 'rgba(232, 223, 200, 0.075)';
        ctx.lineWidth = road.style === 'avenue' ? 16 : 10;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Center architectural paving / pipe / corridor line
        ctx.beginPath();
        ctx.setLineDash(road.style === 'alley' ? [4, 6] : curWorld.theme === 'changan' ? [10, 6] : [8, 8]);
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.strokeStyle =
          curWorld.theme === 'frostpunk'
            ? 'rgba(224, 142, 90, 0.28)'
            : 'rgba(212, 163, 89, 0.26)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4. Draw 2.5D Oblique Architectural Zones + Rich Interior Floor Props
      const curOverlay: MapOverlayMode = compactStoryModeRef.current ? 'diorama' : overlayRef.current;
      const factionColorMap = new Map(curWorld.factions.map((f) => [f.id, f.color]));
      const isDark = curWorld.environment.hourOfDay < 7 || curWorld.environment.hourOfDay >= 18;
      const fogActive = isFogOfWarActive(curWorld);

      for (const zone of curWorld.zones) {
        const isSelected = selectedZoneRef.current === zone.id;
        const zoneShrouded = fogActive && isZoneShrouded(curWorld, zone.id);
        const occupants = curWorld.npcs.filter((n) => n.zoneId === zone.id);
        const depth = 12;

        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        drawRoundedRect(ctx, zone.x + 6, zone.y + depth + 6, zone.width, zone.height, 12);
        ctx.fill();

        // Extruded 2.5D front facade wall
        ctx.fillStyle = curWorld.theme === 'changan' ? '#17110C' : '#0D121A';
        drawRoundedRect(ctx, zone.x, zone.y + depth, zone.width, zone.height, 12);
        ctx.fill();
        ctx.strokeStyle = `${zone.accentColor}48`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Main interior floor surface
        const floorGrad = ctx.createLinearGradient(zone.x, zone.y, zone.x, zone.y + zone.height);
        if (curWorld.theme === 'changan') {
          floorGrad.addColorStop(0, '#241C14');
          floorGrad.addColorStop(1, '#19130E');
        } else if (curWorld.theme === 'frostpunk') {
          floorGrad.addColorStop(0, '#18242F');
          floorGrad.addColorStop(1, '#111A23');
        } else {
          floorGrad.addColorStop(0, '#1C2636');
          floorGrad.addColorStop(1, '#131B27');
        }
        ctx.fillStyle = floorGrad;
        drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
        ctx.fill();

        // Rich Thematic Architectural Interior Props!
        drawZoneInteriorProps(ctx, zone, curWorld.theme, t, isDark);

        // Overlay Lenses tinting
        if (curOverlay === 'emotion') {
          const heat = Math.min(1, zone.tension / 100);
          const heatGrad = ctx.createRadialGradient(
            zone.x + zone.width / 2,
            zone.y + zone.height / 2,
            10,
            zone.x + zone.width / 2,
            zone.y + zone.height / 2,
            zone.width * 0.65
          );
          heatGrad.addColorStop(0, `rgba(224, 90, 71, ${0.14 + heat * 0.48})`);
          heatGrad.addColorStop(1, 'rgba(224, 90, 71, 0.04)');
          ctx.fillStyle = heatGrad;
          drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
          ctx.fill();
        } else if (curOverlay === 'rumor') {
          const rHeat = Math.min(1, zone.rumorHeat / 100);
          ctx.fillStyle = `rgba(139, 127, 214, ${0.08 + rHeat * 0.36})`;
          drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
          ctx.fill();
        } else if (curOverlay === 'faction' && zone.dominantFactionId) {
          const fc = factionColorMap.get(zone.dominantFactionId) || zone.accentColor;
          ctx.fillStyle = `${fc}2A`;
          drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
          ctx.fill();
        }

        // Top accent cornice strip (dark-indigo mist tint when shrouded)
        ctx.fillStyle = zoneShrouded ? 'rgba(62, 52, 128, 0.58)' : `${zone.accentColor}34`;
        drawRoundedRect(ctx, zone.x + 1, zone.y + 1, zone.width - 2, 27, 11);
        ctx.fill();

        // Warm dusk/night window lights along extruded 2.5D facade bevel
        const winCount = Math.max(3, Math.floor((zone.width - 40) / 28));
        for (let wi = 0; wi < winCount; wi++) {
          const wx = zone.x + 20 + wi * 28;
          const wy = zone.y + zone.height + 3.5;
          ctx.fillStyle = isDark
            ? (wi + curWorld.environment.tick) % 3 === 0
              ? 'rgba(240, 198, 122, 0.78)'
              : 'rgba(212, 163, 89, 0.36)'
            : 'rgba(232, 223, 200, 0.16)';
          ctx.fillRect(wx, wy, 12, 4.5);
        }

        // Border highlight
        ctx.strokeStyle = isSelected
          ? '#F2CE82'
          : fogActive && !zoneShrouded
            ? 'rgba(232, 190, 118, 0.82)'
            : `${zone.accentColor}80`;
        ctx.lineWidth = isSelected || (fogActive && !zoneShrouded) ? 2.4 : 1.25;
        drawRoundedRect(ctx, zone.x, zone.y, zone.width, zone.height, 12);
        ctx.stroke();

        // Chang'an upturned Tang roof eave corner finials
        if (curWorld.theme === 'changan') {
          ctx.strokeStyle = 'rgba(232, 190, 118, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(zone.x - 4, zone.y + 4);
          ctx.quadraticCurveTo(zone.x + 2, zone.y - 4, zone.x + 14, zone.y);
          ctx.moveTo(zone.x + zone.width + 4, zone.y + 4);
          ctx.quadraticCurveTo(zone.x + zone.width - 2, zone.y - 4, zone.x + zone.width - 14, zone.y);
          ctx.stroke();
        }

        // Zone Header Plaque (Chinese Name + Archival English + Occupancy Pill)
        ctx.fillStyle = zoneShrouded ? '#CBC4EA' : '#F2EAD9';
        ctx.font = '700 12.5px "Noto Sans SC", sans-serif';
        ctx.fillText(zone.name, zone.x + 11, zone.y + 18);

        ctx.fillStyle = zoneShrouded ? 'rgba(182, 172, 232, 0.55)' : 'rgba(232, 223, 200, 0.45)';
        ctx.font = '600 8.5px "JetBrains Mono", monospace';
        ctx.fillText(zone.enName, zone.x + 11, zone.y + 38.5);

        // Live occupant badge & mini tension bar top-right (masked when shrouded)
        const badgeText = zoneShrouded ? '迷雾 · ?' : fogActive ? `现场 ${occupants.length}人` : `${occupants.length}人`;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const bw = ctx.measureText(badgeText).width + 12;
        ctx.fillStyle = zoneShrouded ? 'rgba(24, 20, 54, 0.85)' : 'rgba(10, 14, 20, 0.72)';
        drawRoundedRect(ctx, zone.x + zone.width - bw - 8, zone.y + 5, bw, 17, 6);
        ctx.fill();
        ctx.fillStyle = zoneShrouded
          ? '#BDB2F2'
          : zone.tension > 70
            ? '#FF8B7B'
            : '#E8BE76';
        ctx.fillText(badgeText, zone.x + zone.width - bw - 2, zone.y + 17);

        // Mini tension meter under badge (hidden in shrouded zones to avoid leaking intel)
        if (!zoneShrouded) {
          const barW = 46;
          const barX = zone.x + zone.width - barW - 10;
          const barY = zone.y + 33;
          ctx.fillStyle = 'rgba(255,255,255,0.09)';
          ctx.fillRect(barX, barY, barW, 3);
          ctx.fillStyle = zone.tension > 70 ? '#E05A47' : zone.tension > 45 ? '#D4A359' : '#4BA39B';
          ctx.fillRect(barX, barY, (barW * Math.min(100, zone.tension)) / 100, 3);
        }

        // Atmospheric translucent dark-indigo fog veil over shrouded zones
        if (zoneShrouded) {
          drawShroudedZoneFogVeil(ctx, zone, t);
        }
      }

      // 5. Smoothly Interpolate NPC & Player Positions (clamped strictly inside zone padding with anti-stacking!)
      const npcsByZone = new Map<string, NpcAgent[]>();
      for (const npc of curWorld.npcs) {
        const list = npcsByZone.get(npc.zoneId) || [];
        list.push(npc);
        npcsByZone.set(npc.zoneId, list);
      }

      const safeTargets = new Map<string, Vec2>();
      for (const [zId, occupants] of npcsByZone.entries()) {
        const z = zoneMap.get(zId);
        if (!z) {
          for (const n of occupants) safeTargets.set(n.id, n.position);
          continue;
        }
        const padX = 28;
        const padTop = 58;
        const padBottom = 30;
        const minX = z.x + padX;
        const maxX = Math.max(minX + 10, z.x + z.width - padX);
        const minY = z.y + padTop;
        const maxY = Math.max(minY + 10, z.y + z.height - padBottom);

        const placedInZone: Vec2[] = [];
        occupants.forEach((n, idx) => {
          let tx = Math.max(minX, Math.min(maxX, n.position.x));
          let ty = Math.max(minY, Math.min(maxY, n.position.y));
          // Gently separate sprites if two NPCs overlap in the same room
          const tooClose = placedInZone.some((p) => Math.hypot(p.x - tx, p.y - ty) < 34);
          if (tooClose) {
            const cols = Math.min(3, Math.max(2, Math.ceil(occupants.length / 2)));
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const rows = Math.max(1, Math.ceil(occupants.length / cols));
            tx = minX + ((maxX - minX) * (col + 0.5)) / cols;
            ty = minY + ((maxY - minY) * (row + 0.5)) / rows;
          }
          placedInZone.push({ x: tx, y: ty });
          safeTargets.set(n.id, { x: tx, y: ty });
        });
      }

      for (const npc of curWorld.npcs) {
        const target = safeTargets.get(npc.id) || npc.position;
        const prev = animPosRef.current.get(npc.id);
        if (!prev) {
          animPosRef.current.set(npc.id, {
            x: target.x,
            y: target.y,
            vx: 0,
            vy: 0,
            facing: npc.avatarSeed % 2 === 0 ? 1 : -1,
          });
        } else {
          const dx = (target.x - prev.x) * 0.12;
          const dy = (target.y - prev.y) * 0.12;
          prev.vx = dx;
          prev.vy = dy;
          if (Math.abs(dx) > 0.25) prev.facing = dx >= 0 ? 1 : -1;
          prev.x += dx;
          prev.y += dy;
        }
      }
      const pAnim = animPosRef.current.get('__player__');
      const pZone = zoneMap.get(curWorld.player.zoneId);
      const pTargetX = pZone
        ? Math.max(pZone.x + 26, Math.min(pZone.x + pZone.width - 26, curWorld.player.position.x))
        : Math.max(40, Math.min(WORLD_W - 40, curWorld.player.position.x));
      const pTargetY = pZone
        ? Math.max(pZone.y + 56, Math.min(pZone.y + pZone.height - 28, curWorld.player.position.y))
        : Math.max(36, Math.min(WORLD_H - 40, curWorld.player.position.y));
      if (!pAnim) {
        animPosRef.current.set('__player__', {
          x: pTargetX,
          y: pTargetY,
          vx: 0,
          vy: 0,
          facing: 1,
        });
      } else {
        const dx = (pTargetX - pAnim.x) * 0.16;
        const dy = (pTargetY - pAnim.y) * 0.16;
        pAnim.vx = dx;
        pAnim.vy = dy;
        if (Math.abs(dx) > 0.25) pAnim.facing = dx >= 0 ? 1 : -1;
        pAnim.x += dx;
        pAnim.y += dy;
      }

      // 6. Draw Relationship / Rumor Pulses & Live Confrontation Clashes!
      const npcLookup = new Map<string, NpcAgent>(curWorld.npcs.map((n) => [n.id, n]));
      const placedBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];
      const renderedClashPairs = new Set<string>();
      for (const pulse of curWorld.pulses) {
        const fromNpc = npcLookup.get(pulse.fromNpcId);
        const toNpc = npcLookup.get(pulse.toNpcId);
        if (
          fogActive &&
          ((fromNpc && !isNpcVisibleToPlayer(curWorld, fromNpc)) ||
            (toNpc && !isNpcVisibleToPlayer(curWorld, toNpc)))
        ) {
          continue;
        }
        const fromPos = animPosRef.current.get(pulse.fromNpcId);
        const toPos = animPosRef.current.get(pulse.toNpcId);
        if (!fromPos || !toPos) continue;

        if (pulse.kind === 'confrontation') {
          const pairKey = [pulse.fromNpcId, pulse.toNpcId].sort().join(':');
          renderedClashPairs.add(pairKey);
          const clashBox = drawConfrontationClash(ctx, fromPos, toPos, t, pulse.label || '当面对峙');
          placedBoxes.push(clashBox);
          continue;
        }

        const mx = (fromPos.x + toPos.x) / 2;
        const my = (fromPos.y + toPos.y) / 2 - 34;
        const pColor =
          pulse.kind === 'rumor'
            ? '#E8A849'
            : pulse.kind === 'conflict'
              ? '#E05A47'
              : pulse.kind === 'ally'
                ? '#4BA39B'
                : '#8B7FD6';

        ctx.beginPath();
        ctx.moveTo(fromPos.x, fromPos.y);
        ctx.quadraticCurveTo(mx, my, toPos.x, toPos.y);
        ctx.strokeStyle = `${pColor}99`;
        ctx.lineWidth = curOverlay === 'rumor' ? 2.4 : 1.7;
        if (pulse.kind === 'conflict') ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated traveling photon orb along curve
        const u = (t * 0.75 + (pulse.id.charCodeAt(pulse.id.length - 1) % 10) * 0.1) % 1;
        const ox = (1 - u) * (1 - u) * fromPos.x + 2 * (1 - u) * u * mx + u * u * toPos.x;
        const oy = (1 - u) * (1 - u) * fromPos.y + 2 * (1 - u) * u * my + u * u * toPos.y;
        ctx.beginPath();
        ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = pColor;
        ctx.shadowColor = pColor;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Milder conflict pulse sparks
        if (pulse.kind === 'conflict') {
          const pairKey = [pulse.fromNpcId, pulse.toNpcId].sort().join(':');
          if (!renderedClashPairs.has(pairKey)) {
            ctx.strokeStyle = 'rgba(255, 130, 96, 0.7)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(mx - 5, my + 8);
            ctx.lineTo(mx + 5, my + 18);
            ctx.moveTo(mx + 5, my + 8);
            ctx.lineTo(mx - 5, my + 18);
            ctx.stroke();
          }
        }
      }

      // Also spotlight active/recent Live Confrontations from world.confrontations!
      if (curWorld.confrontations && curWorld.confrontations.length > 0) {
        const recentClashes = curWorld.confrontations.filter(
          (c) => curWorld.environment.tick - c.tick <= 1 && (!fogActive || !isZoneShrouded(curWorld, c.zoneId))
        );
        for (const clash of recentClashes) {
          const pairKey = [clash.initiatorId, clash.targetId].sort().join(':');
          if (renderedClashPairs.has(pairKey)) continue;
          const pA = animPosRef.current.get(clash.initiatorId);
          const pB = animPosRef.current.get(clash.targetId);
          if (pA && pB) {
            renderedClashPairs.add(pairKey);
            const clashBox = drawConfrontationClash(ctx, pA, pB, t, '当面对峙');
            placedBoxes.push(clashBox);
          }
        }
      }

      // In Rumor Lens mode, draw static belief web for top active rumor
      if (curOverlay === 'rumor' && curWorld.rumors[0]) {
        const topR = curWorld.rumors[0];
        const originPos = animPosRef.current.get(topR.originActorId);
        if (originPos) {
          for (const cId of topR.carrierIds) {
            if (cId === topR.originActorId) continue;
            const cPos = animPosRef.current.get(cId);
            if (!cPos) continue;
            ctx.beginPath();
            ctx.moveTo(originPos.x, originPos.y);
            ctx.lineTo(cPos.x, cPos.y);
            ctx.strokeStyle = 'rgba(232, 168, 73, 0.36)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      }

      // 7. Draw Expressive 2.5D Stylized Character Sprites (Y-sorted for true depth!)
      const sortedNpcs = [...curWorld.npcs].sort((a, b) => {
        const pa = animPosRef.current.get(a.id)?.y ?? a.position.y;
        const pb = animPosRef.current.get(b.id)?.y ?? b.position.y;
        return pa - pb;
      });

      const bubblesToDraw: Array<{ npc: NpcAgent; x: number; y: number }> = [];
      const playerRoleNpcId =
        curWorld.playerPersona?.mode === 'role' ? curWorld.playerPersona.npcId : undefined;
      const spotlightSet = new Set(curWorld.latestTurnBeat?.spotlightNpcIds || []);
      const hasEmbeddedRoleNpc = Boolean(
        playerRoleNpcId && curWorld.npcs.some((n) => n.id === playerRoleNpcId)
      );

      for (const npc of sortedNpcs) {
        const anim = animPosRef.current.get(npc.id) || {
          x: npc.position.x,
          y: npc.position.y,
          vx: 0,
          vy: 0,
          facing: 1 as const,
        };

        // In active Fog of War, hide exact NPC sprites & speech bubbles in shrouded zones behind "?" silhouettes
        if (fogActive && !isNpcVisibleToPlayer(curWorld, npc)) {
          drawShroudedNpcSilhouette(ctx, anim.x, anim.y, t, npc.avatarSeed);
          continue;
        }

        const isSel = selectedNpcRef.current === npc.id;
        const isHov = hoveredNpcRef.current === npc.id;
        const isRoleNpc = Boolean(playerRoleNpcId && npc.id === playerRoleNpcId);
        const isSpot = spotlightSet.has(npc.id);
        const profile = getCharacterVisualProfile(npc, curWorld.theme);
        const fc = factionColorMap.get(npc.factionId) || npc.avatarColor;

        drawExpressiveNpcSprite(ctx, npc, profile, anim, t, isSel, isHov, fc, isRoleNpc, isSpot);

        if (npc.currentBubble) {
          bubblesToDraw.push({ npc, x: anim.x, y: anim.y - (isRoleNpc ? 44 : 26) });
        }
      }

      // 8. Draw Protagonist Avatar in Player Mode (only when NOT inhabiting a cast NPC role)
      if (curWorld.playMode === 'player' && !hasEmbeddedRoleNpc) {
        const pp = animPosRef.current.get('__player__') || {
          x: curWorld.player.position.x,
          y: curWorld.player.position.y,
          vx: 0,
          vy: 0,
          facing: 1 as const,
        };
        const pBob = Math.sin(t * 3.8) * 1.4;
        const pPulse = 22 + Math.sin(t * 4.2) * 3;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, pPulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(238, 198, 122, 0.62)';
        ctx.lineWidth = 1.7;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(pp.x, pp.y + 12, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cloaked Protagonist Torso
        ctx.fillStyle = '#2B2318';
        ctx.strokeStyle = '#E8BE76';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pp.x - 9, pp.y - 3 + pBob);
        ctx.lineTo(pp.x + 9, pp.y - 3 + pBob);
        ctx.lineTo(pp.x + 11, pp.y + 11 + pBob);
        ctx.lineTo(pp.x - 11, pp.y + 11 + pBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Golden scarf
        ctx.fillStyle = '#E8BE76';
        drawRoundedRect(ctx, pp.x - 7, pp.y - 5 + pBob, 14, 3.6, 2);
        ctx.fill();

        // Head & Fedora/Traveler Hat
        ctx.fillStyle = '#F2DEC6';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y - 10 + pBob, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1C1712';
        ctx.strokeStyle = '#E8BE76';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(pp.x, pp.y - 14.5 + pBob, 11.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, pp.x - 6.5, pp.y - 20 + pBob, 13, 5.5, 2);
        ctx.fill();

        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#F2CE82';
        ctx.fillText('你 · 潜行者', pp.x, pp.y + 25);
        ctx.textAlign = 'left';
      }

      // 9. Draw Crisp Comic Speech & Thought Bubbles (max 1 per zone, strictly zero-overlap!)
      bubblesToDraw.sort((a, b) => {
        const aPrio =
          (a.npc.id === selectedNpcRef.current ? 100 : 0) +
          (a.npc.id === hoveredNpcRef.current ? 50 : 0) +
          (a.npc.currentBubble?.tick ?? 0) * 2 +
          a.npc.influence * 0.2;
        const bPrio =
          (b.npc.id === selectedNpcRef.current ? 100 : 0) +
          (b.npc.id === hoveredNpcRef.current ? 50 : 0) +
          (b.npc.currentBubble?.tick ?? 0) * 2 +
          b.npc.influence * 0.2;
        return bPrio - aPrio;
      });

      const usedBubbleZones = new Set<string>();
      const selectedBubbles: Array<{ npc: NpcAgent; x: number; y: number }> = [];
      for (const b of bubblesToDraw) {
        if (usedBubbleZones.has(b.npc.zoneId)) continue;
        usedBubbleZones.add(b.npc.zoneId);
        selectedBubbles.push(b);
        if (selectedBubbles.length >= 3) break;
      }

      const boxOverlaps = (x: number, y: number, w: number, h: number) =>
        placedBoxes.some(
          (p) => x < p.x + p.w + 10 && x + w + 10 > p.x && y < p.y + p.h + 10 && y + h + 10 > p.y
        );

      const zoneHeaderBoxes = curWorld.zones.map((z) => ({
        x: z.x + 2,
        y: z.y,
        w: z.width - 4,
        h: 44,
      }));
      const overlapsZoneHeader = (x: number, y: number, w: number, h: number) =>
        zoneHeaderBoxes.some(
          (p) => x < p.x + p.w + 4 && x + w + 4 > p.x && y < p.y + p.h + 4 && y + h + 4 > p.y
        );

      for (const b of selectedBubbles) {
        const bubble = b.npc.currentBubble;
        if (!bubble) continue;
        ctx.font = '500 10.5px "Noto Sans SC", sans-serif';
        const lines = wrapText(ctx, bubble.text, 152);
        const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 48);
        const bw = maxW + 18;
        const bh = lines.length * 14 + 12;

        const clampX = (vx: number) => Math.max(24, Math.min(WORLD_W - bw - 24, vx));
        const clampY = (vy: number) => Math.max(20, Math.min(WORLD_H - bh - 24, vy));
        const npcZone = zoneMap.get(b.npc.zoneId);
        const belowHeaderY = npcZone ? Math.max(b.y + 4, npcZone.y + 48) : b.y + 10;

        // Try multiple non-overlapping slots (preferring clear of zone headers in Story Mode)
        const candidates: Array<{ x: number; y: number; below: boolean }> = [
          { x: clampX(b.x - bw / 2), y: clampY(b.y - bh - 12), below: false },
          { x: clampX(b.x - bw / 2), y: clampY(b.y + 56), below: true },
          { x: clampX(b.x + 20), y: clampY(belowHeaderY), below: true },
          { x: clampX(b.x - bw - 20), y: clampY(belowHeaderY), below: true },
          { x: clampX(b.x + 18), y: clampY(b.y - bh - 8), below: false },
          { x: clampX(b.x - bw - 18), y: clampY(b.y - bh - 8), below: false },
          { x: clampX(b.x - bw / 2), y: clampY(b.y - bh - 34), below: false },
        ];

        const chosen =
          (compactStoryModeRef.current
            ? candidates.find(
                (c) => !boxOverlaps(c.x, c.y, bw, bh) && !overlapsZoneHeader(c.x, c.y, bw, bh)
              )
            : undefined) || candidates.find((c) => !boxOverlaps(c.x, c.y, bw, bh));
        if (!chosen) continue;
        const bx = chosen.x;
        const by = chosen.y;
        placedBoxes.push({ x: bx, y: by, w: bw, h: bh });

        const borderCol =
          bubble.kind === 'whisper'
            ? '#9C8BF0'
            : bubble.kind === 'rumor'
              ? '#E8A849'
              : bubble.kind === 'alert'
                ? '#E05A47'
                : 'rgba(232, 223, 200, 0.42)';

        ctx.fillStyle = 'rgba(12, 17, 25, 0.94)';
        drawRoundedRect(ctx, bx, by, bw, bh, 8);
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Pointer stem directed smoothly toward speaker
        if (!chosen.below) {
          ctx.beginPath();
          ctx.moveTo(Math.max(bx + 10, Math.min(bx + bw - 10, b.x - 4)), by + bh);
          ctx.lineTo(b.x, Math.min(b.y - 2, by + bh + 9));
          ctx.lineTo(Math.max(bx + 14, Math.min(bx + bw - 6, b.x + 4)), by + bh);
          ctx.fillStyle = 'rgba(12, 17, 25, 0.94)';
          ctx.fill();
        }

        ctx.fillStyle = bubble.kind === 'whisper' ? '#D5CCFF' : '#F4ECDE';
        lines.forEach((line, idx) => {
          ctx.fillText(line, bx + 9, by + 16 + idx * 14);
        });
      }

      // 10. Dynamic Weather & Day/Night Lighting Overlay
      const weather = curWorld.environment.weather;
      if (
        weather === 'snow' ||
        weather === 'rain' ||
        weather === 'storm' ||
        weather === 'neon_drizzle' ||
        weather === 'lantern_dusk'
      ) {
        for (const p of particlesRef.current) {
          p.x += weather === 'lantern_dusk' ? Math.sin(t + p.size) * 0.2 : p.vx * (weather === 'storm' ? 2.4 : 1);
          p.y += weather === 'lantern_dusk' ? -0.35 : p.vy * (weather === 'rain' || weather === 'storm' ? 3.2 : 1);
          if (p.x < 16) p.x = WORLD_W - 18;
          if (p.x > WORLD_W - 16) p.x = 18;
          if (p.y > WORLD_H - 16) p.y = 18;
          if (p.y < 16) p.y = WORLD_H - 18;

          if (weather === 'rain' || weather === 'storm' || weather === 'neon_drizzle') {
            ctx.strokeStyle =
              weather === 'neon_drizzle'
                ? `rgba(125, 196, 184, ${p.alpha * 0.65})`
                : `rgba(165, 196, 224, ${p.alpha * 0.7})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 3, p.y + 10);
            ctx.stroke();
          } else if (weather === 'lantern_dusk') {
            ctx.fillStyle = `rgba(238, 188, 102, ${p.alpha * 0.72})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 1.15, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(225, 240, 255, ${p.alpha * 0.82})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Subtle Day/Night ambient color wash
      const hr = curWorld.environment.hourOfDay;
      if (hr >= 20 || hr < 6) {
        ctx.fillStyle = 'rgba(7, 13, 28, 0.2)';
        ctx.fillRect(16, 14, WORLD_W - 32, WORLD_H - 28);
      } else if (hr >= 17 && hr < 20) {
        ctx.fillStyle = 'rgba(212, 128, 62, 0.075)';
        ctx.fillRect(16, 14, WORLD_W - 32, WORLD_H - 28);
      }

      ctx.restore(); // end clip
      ctx.restore(); // end world transform

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Coordinate helper: screen -> world
  const screenToWorld = (clientX: number, clientY: number): Vec2 => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 500, y: 320 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    return {
      x: (sx - cam.panX) / cam.zoom,
      y: (sy - cam.panY) / cam.zoom,
    };
  };

  const findNpcAt = (wx: number, wy: number): NpcAgent | undefined => {
    const fogActive = isFogOfWarActive(world);
    let best: NpcAgent | undefined;
    let bestDist = 26;
    for (const npc of world.npcs) {
      if (fogActive && !isNpcVisibleToPlayer(world, npc)) continue;
      const pos = animPosRef.current.get(npc.id) || npc.position;
      const d = Math.hypot(wx - pos.x, wy - (pos.y - 4));
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: camRef.current.panX,
      origPanY: camRef.current.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (d.dragging) {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.hypot(dx, dy) > 4) {
        d.moved = true;
        userMovedCamRef.current = true;
      }
      camRef.current.panX = d.origPanX + dx;
      camRef.current.panY = d.origPanY + dy;
      return;
    }

    const wp = screenToWorld(e.clientX, e.clientY);
    const hitNpc = findNpcAt(wp.x, wp.y);
    setHoveredNpcId(hitNpc ? hitNpc.id : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (wasMoved) return;

    const wp = screenToWorld(e.clientX, e.clientY);
    const hitNpc = findNpcAt(wp.x, wp.y);
    if (hitNpc) {
      onSelectNpc(hitNpc.id);
      return;
    }

    const hasEmbeddedRole =
      world.playerPersona?.mode === 'role' &&
      Boolean(world.playerPersona.npcId && world.npcs.some((n) => n.id === world.playerPersona?.npcId));
    if (world.playMode === 'player' && !hasEmbeddedRole && !compactStoryMode) {
      onMovePlayer(wp);
      return;
    }

    const hitZone = world.zones.find(
      (z) => wp.x >= z.x && wp.x <= z.x + z.width && wp.y >= z.y && wp.y <= z.y + z.height
    );
    if (hitZone) {
      onSelectZone(hitZone.id);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cam = camRef.current;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.5, Math.min(2.1, cam.zoom * factor));
    cam.panX = mx - ((mx - cam.panX) / cam.zoom) * nextZoom;
    cam.panY = my - ((my - cam.panY) / cam.zoom) * nextZoom;
    cam.zoom = nextZoom;
    userMovedCamRef.current = true;
  };

  const fogActiveNow = isFogOfWarActive(world);
  const hoveredNpc = hoveredNpcId
    ? world.npcs.find((n) => n.id === hoveredNpcId && (!fogActiveNow || isNpcVisibleToPlayer(world, n))) || null
    : null;
  const hoveredFaction = hoveredNpc ? world.factions.find((f) => f.id === hoveredNpc.factionId) : null;

  return (
    <div ref={containerRef} style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.dragging = false;
          setHoveredNpcId(null);
        }}
        onWheel={handleWheel}
        style={{
          display: 'block',
          cursor: hoveredNpcId ? 'pointer' : world.playMode === 'player' ? 'crosshair' : 'grab',
        }}
      />

      {/* Top-left floating Fog of War Indicator (Story & Director Modes) */}
      {fogActiveNow && (
        <div
          data-testid="canvas-fog-badge"
          style={{
            position: 'absolute',
            top: compactStoryMode ? 10 : 44,
            left: 12,
            pointerEvents: 'none',
            zIndex: 8,
          }}
        >
          <span
            className="pill"
            style={{
              background: 'rgba(20, 17, 44, 0.9)',
              borderColor: 'rgba(156, 139, 240, 0.6)',
              color: '#E2DCFF',
              fontSize: 10.5,
              padding: '3px 9px',
              boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
            }}
          >
            <EyeOff size={11} color="#C3B4FF" />
            战争迷雾生效中 · 远地情报已遮蔽
          </span>
        </div>
      )}

      {/* Top-left floating Play Mode hint (hidden in Story Mode for clean theater look) */}
      {!compactStoryMode && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            display: 'flex',
            gap: 6,
            pointerEvents: 'none',
          }}
        >
          <div
            className="pill"
            style={{
              background: 'rgba(13, 18, 26, 0.85)',
              borderColor: 'rgba(212, 163, 89, 0.35)',
              color: '#EDE5D2',
            }}
          >
            <Compass size={12} color="#D4A359" />
            {world.playMode === 'player'
              ? '潜行者模式：点击地图或按 WASD 移动，点击 NPC 交谈'
              : '造物主模式：点击任意角色透视内心独白 · 滚轮缩放拖拽平移'}
          </div>
        </div>
      )}

      {/* Live Character Thinking Streaming Banner (Sanitized: ZERO raw JSON keys! Hidden during Fog of War) */}
      {liveThoughtToast && !fogActiveNow && (() => {
        const raw = liveThoughtToast.text;
        let preview = '';
        if (liveThoughtToast.kind === 'thought') {
          preview = raw.trim().slice(-110);
        } else {
          // Extract human-readable Chinese/text field from streamed JSON instead of showing raw JSON keys
          const matches = [
            ...raw.matchAll(
              /"(?:innerMonologue|innerThought|reply|publicSpeech|speech|clashSummary|headline|answer|consequence)"\s*:\s*"([^"]*)/g
            ),
          ];
          if (matches.length > 0) {
            preview = matches[matches.length - 1][1]
              .replace(/\\n/g, ' ')
              .replace(/\\"/g, '"')
              .trim()
              .slice(-110);
          } else if (!/["{}[\]]|attitudeDelta|moodDelta|clashSummary|npcId|reactions|chosenAction|causalChain/.test(raw)) {
            preview = raw.replace(/\s+/g, ' ').trim().slice(-110);
          }
        }
        if (!preview || /\b(?:attitudeDelta|moodDelta|clashSummary|reactions|npcId|isDeceptive|chosenAction|causalChain)\b/i.test(preview)) {
          preview = '正在推演心理动机与下一步应对策略…';
        }
        return (
          <div
            style={{
              position: 'absolute',
              top: 46,
              left: 12,
              maxWidth: 380,
              background: 'rgba(20, 18, 36, 0.92)',
              border: '1px solid rgba(139, 127, 214, 0.55)',
              borderRadius: 10,
              padding: '8px 12px',
              fontSize: 12,
              color: '#DFD8FF',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              pointerEvents: 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 3 }}>
              <Sparkles size={12} color="#9C8BF0" />
              <span>角色实时心声 · {liveThoughtToast.npcName}</span>
            </div>
            <div style={{ opacity: 0.9, lineHeight: 1.45 }}>{preview}</div>
          </div>
        );
      })()}

      {/* Illustrated Hover Quick Dossier Tooltip with Live Character Portrait! */}
      {hoveredNpc && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 266,
            background: 'rgba(13, 18, 26, 0.96)',
            border: `1px solid ${hoveredFaction?.color || 'rgba(212, 163, 89, 0.55)'}`,
            borderRadius: 12,
            padding: '10px 12px',
            pointerEvents: 'none',
            boxShadow: '0 12px 32px rgba(0,0,0,0.58)',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <CharacterPortrait
            npc={hoveredNpc}
            theme={world.theme}
            factionColor={hoveredFaction?.color}
            size="sm"
            showVipBadge
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 3 }}>
              <span style={{ fontWeight: 700, fontSize: 13.5, color: '#F5ECDA', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {hoveredNpc.name}
              </span>
              <span
                className="pill"
                style={{
                  borderColor: MOOD_VISUALS[hoveredNpc.dominantMood].color,
                  color: MOOD_VISUALS[hoveredNpc.dominantMood].color,
                  fontSize: 10,
                  padding: '1px 6px',
                }}
              >
                {MOOD_VISUALS[hoveredNpc.dominantMood].label}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#A4AEC0', marginBottom: 5 }}>{hoveredNpc.role}</div>
            <div style={{ fontSize: 11, color: '#E8BE76', marginBottom: 4 }}>
              动向：{hoveredNpc.currentActivity}
            </div>
            <div className="mono" style={{ display: 'flex', gap: 7, fontSize: 10, color: '#9BA4B5' }}>
              <span>恐慌 {Math.round(hoveredNpc.emotions.fear)}</span>
              <span>怒气 {Math.round(hoveredNpc.emotions.anger)}</span>
              <span>希望 {Math.round(hoveredNpc.emotions.hope)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls: Clean minimal corner zoom controls in Story Mode; full lens + legend in Director Mode */}
      {compactStoryMode ? (
        <div
          style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            background: 'rgba(12, 16, 24, 0.78)',
            border: '1px solid rgba(232, 223, 200, 0.12)',
            borderRadius: 8,
            padding: 3,
            backdropFilter: 'blur(8px)',
          }}
        >
          <button
            className="btn btn-sm btn-ghost"
            title="放大舞台"
            style={{ padding: '4px 6px' }}
            onClick={() => {
              camRef.current.zoom = Math.min(2.0, camRef.current.zoom * 1.15);
            }}
          >
            <ZoomIn size={13} />
          </button>
          <button
            className="btn btn-sm btn-ghost"
            title="缩小舞台"
            style={{ padding: '4px 6px' }}
            onClick={() => {
              camRef.current.zoom = Math.max(0.5, camRef.current.zoom * 0.87);
            }}
          >
            <ZoomOut size={13} />
          </button>
          <button
            className="btn btn-sm btn-ghost"
            title="重置舞台视角"
            style={{ padding: '4px 6px' }}
            onClick={resetCamera}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      ) : (
        <>
          {/* Bottom-left Tactical Lens Switcher + Camera Controls */}
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(13, 18, 26, 0.9)',
              border: '1px solid rgba(232, 223, 200, 0.14)',
              borderRadius: 10,
              padding: 4,
              backdropFilter: 'blur(8px)',
            }}
          >
            {(
              [
                { id: 'diorama', label: '沙盘实景', icon: Eye },
                { id: 'emotion', label: '情绪热力', icon: Flame },
                { id: 'rumor', label: '谣言流向', icon: Radio },
                { id: 'faction', label: '阵营势力', icon: Shield },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = overlay === item.id;
              return (
                <button
                  key={item.id}
                  className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setOverlay(item.id)}
                  style={{ padding: '4px 9px' }}
                >
                  <Icon size={12} />
                  {item.label}
                </button>
              );
            })}

            <div style={{ width: 1, height: 18, background: 'rgba(232, 223, 200, 0.14)', margin: '0 2px' }} />

            <button
              className="btn btn-sm btn-ghost"
              title="放大"
              onClick={() => {
                camRef.current.zoom = Math.min(2.0, camRef.current.zoom * 1.15);
              }}
            >
              <ZoomIn size={13} />
            </button>
            <button
              className="btn btn-sm btn-ghost"
              title="缩小"
              onClick={() => {
                camRef.current.zoom = Math.max(0.5, camRef.current.zoom * 0.87);
              }}
            >
              <ZoomOut size={13} />
            </button>
            <button className="btn btn-sm btn-ghost" title="重置视角" onClick={resetCamera}>
              <Maximize2 size={13} />
            </button>
          </div>

          {/* Bottom-right compact faction legend */}
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              right: 12,
              display: 'flex',
              gap: 5,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              maxWidth: 320,
              pointerEvents: 'none',
            }}
          >
            {world.factions.map((f) => (
              <span
                key={f.id}
                className="pill"
                style={{ background: 'rgba(12, 16, 24, 0.86)', borderColor: `${f.color}55`, color: '#EDE5D2', fontSize: 10, padding: '2px 7px' }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: f.color }} />
                {f.name}
              </span>
            ))}
            <span className="pill" style={{ background: 'rgba(12, 16, 24, 0.86)', color: '#9BA4B5', fontSize: 10, padding: '2px 7px' }}>
              <Network size={10} color="#D4A359" />
              {world.graph.nodes.length}N / {world.graph.edges.length}E
            </span>
          </div>
        </>
      )}
    </div>
  );
};
