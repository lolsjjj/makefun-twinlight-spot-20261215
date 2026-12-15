// Drawing only: world state in, pixels out (v2: time-pressure bar, evidence captions,
// fitted HUD, scaled curator portrait, clamped magnifier label). The 1280x720 stage is
// scaled to fit the window and centred. Layout, top to bottom: HUD bar (title, clock,
// score, combo, mistake slots, buttons), the twin panels with a remaining-count badge
// between them, then Curator Wren's dialogue box beside the evidence tray and scene
// progress dots. Title, pause, win and lose are overlays on the same stage.
import { BUTTONS, DIFF_COUNTS, DISPLAY_FONT, FIELD, FONT, MODE_CARDS, PALETTE, PANEL, RESULT_BUTTONS, RULES, SCENE_SECONDS } from './config.js';
import { SCENES, buildSceneProps, drawBackdrop, drawProp } from './scenes.js';
import { SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './world.js';

function rr(ctx, x, y, w, h, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, value, x, y, size, colour, align, weight, font) {
  ctx.fillStyle = colour;
  ctx.font = `${weight || 600} ${size}px ${font || FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, x, y, maxWidth, size, colour, lineHeight, align) {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = value.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else current = trial;
  }
  if (current) lines.push(current);
  lines.forEach((lineText, i) => text(ctx, lineText, x, y + i * lineHeight, size, colour, align || 'left'));
  return lines.length;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--';
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const thumbnails = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  /** Convert a pointer event's client position to stage coordinates. */
  function toStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function drawBackdropStage() {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, '#241a45');
    gradient.addColorStop(1, '#171126');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(242,201,76,0.07)';
    for (let x = 32; x < FIELD.width; x += 64) {
      for (let y = 32; y < FIELD.height; y += 64) {
        ctx.beginPath();
        ctx.arc(x + ((y / 64) % 2) * 32, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawButton(rect, label, active, disabled, mouse) {
    const hover = mouse.x >= rect.x && mouse.x <= rect.x + rect.width && mouse.y >= rect.y && mouse.y <= rect.y + rect.height;
    rr(ctx, rect.x, rect.y, rect.width, rect.height, 10, disabled ? '#3a3260' : active ? PALETTE.gold : hover ? '#4a3a7d' : '#382c63');
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(242,201,76,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 10);
    ctx.stroke();
    text(ctx, label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1, 16, disabled ? PALETTE.muted : active ? PALETTE.ink : PALETTE.cream, 'center', 700);
  }

  function drawHud(state) {
    const scene = SCENES[state.sceneIndex];
    text(ctx, 'TWINLIGHT ATELIER', 24, 24, 21, PALETTE.gold, 'left', 800, DISPLAY_FONT);
    const modeName = state.mode === 'story' ? 'Story' : state.mode === 'rush' ? 'Timed Rush' : 'Zen';
    text(ctx, `${modeName} · ${state.sceneIndex + 1}/12 · ${scene.name}`, 24, 50, 14.5, PALETTE.muted, 'left', 600);

    const stats = [
      { label: 'TIME', value: formatTime(state.timeLeft), x: 386, alert: state.timeLeft <= 15 && state.mode !== 'zen' },
      { label: 'SCORE', value: String(state.score), x: 506 },
      { label: 'COMBO', value: state.combo > 1 ? `x${state.combo} streak` : '—', x: 638, alert: state.combo >= 3 },
    ];
    for (const stat of stats) {
      rr(ctx, stat.x - 52, 10, 104, 46, 10, stat.alert ? '#6b2c3d' : '#2b1f4d');
      text(ctx, stat.label, stat.x, 22, 11, PALETTE.muted, 'center', 700);
      text(ctx, stat.value, stat.x, 43, 20, stat.alert ? '#ffb3a0' : PALETTE.cream, 'center', 800);
    }
    // Mistake slots: three frames that fill with a red cross as accusations fail.
    text(ctx, 'MISSES', 770, 22, 11, PALETTE.muted, 'center', 700);
    for (let i = 0; i < RULES.maxMistakes; i += 1) {
      const x = 736 + i * 34;
      rr(ctx, x, 32, 28, 24, 6, i < state.mistakes ? '#8e2f3d' : '#2b1f4d');
      if (i < state.mistakes) {
        ctx.strokeStyle = '#ffb3a0';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 7, 38);
        ctx.lineTo(x + 21, 50);
        ctx.moveTo(x + 21, 38);
        ctx.lineTo(x + 7, 50);
        ctx.stroke();
      }
    }
    drawButton(BUTTONS.hint, `Hint · ${state.hintsLeft}`, false, state.hintsLeft <= 0, state.mouse);
    drawButton(BUTTONS.zoom, state.zoom ? 'Zoom on' : 'Zoom (Z)', state.zoom, false, state.mouse);
    drawButton(BUTTONS.pause, 'Pause', state.screen === SCREEN_PAUSED, false, state.mouse);
    drawButton(BUTTONS.sound, state.muted ? 'Muted' : 'Sound', false, false, state.mouse);

    // Time-pressure bar: drains across the whole stage, turns coral under fifteen seconds.
    if (state.mode !== 'zen' && Number.isFinite(state.timeLeft)) {
      const full = state.mode === 'rush' ? RULES.rushSeconds : SCENE_SECONDS[state.sceneIndex];
      const fraction = Math.max(0, Math.min(1, state.timeLeft / full));
      rr(ctx, 24, 62, FIELD.width - 48, 7, 3.5, '#2b1f4d');
      if (fraction > 0) {
        rr(ctx, 24, 62, (FIELD.width - 48) * fraction, 7, 3.5, state.timeLeft <= 15 ? PALETTE.coral : PALETTE.mint);
      }
    }
  }

  /** One picture panel: backdrop, props in painter's order, found rings, frame, tag. */
  function drawPanel(state, props, originX, tag) {
    const scene = SCENES[state.sceneIndex];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(originX, PANEL.top, PANEL.width, PANEL.height, 14);
    ctx.clip();
    ctx.translate(originX, PANEL.top);
    drawBackdrop(ctx, scene);
    const ordered = props.slice().sort((a, b) => a.y - b.y);
    for (const prop of ordered) drawProp(ctx, prop);
    // Found differences are ringed on BOTH twins, gold with a cream inner ring.
    if (state.level) {
      for (const diff of state.level.differences) {
        if (!diff.found) continue;
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(diff.x, diff.y, diff.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253,246,227,0.95)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(diff.x, diff.y, diff.r - 4.5, 0, Math.PI * 2);
        ctx.stroke();
        circle(ctx, diff.x + diff.r * 0.72, diff.y - diff.r * 0.72, 10, PALETTE.gold);
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(diff.x + diff.r * 0.72 - 4.5, diff.y - diff.r * 0.72);
        ctx.lineTo(diff.x + diff.r * 0.72 - 1, diff.y - diff.r * 0.72 + 3.5);
        ctx.lineTo(diff.x + diff.r * 0.72 + 5, diff.y - diff.r * 0.72 - 4);
        ctx.stroke();
      }
      if (state.hintFx) {
        const pulse = 1 + Math.sin(state.hintFx.t * 7) * 0.16;
        ctx.strokeStyle = 'rgba(94,224,184,0.95)';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(state.hintFx.x, state.hintFx.y, (state.hintFx.r + 16) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        circle(ctx, state.hintFx.x, state.hintFx.y - (state.hintFx.r + 30) * pulse, 7, PALETTE.mint);
      }
    }
    ctx.restore();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(originX, PANEL.top, PANEL.width, PANEL.height, 14);
    ctx.stroke();
    rr(ctx, originX + 12, PANEL.top + 12, tag.length * 9.5 + 22, 26, 8, 'rgba(23,17,38,0.78)');
    text(ctx, tag, originX + 23, PANEL.top + 26, 14, PALETTE.cream, 'left', 800);
  }

  function drawEffects(state) {
    for (const effect of state.fx) {
      const originX = effect.panel === 'right' ? PANEL.rightX : PANEL.leftX;
      if (effect.kind === 'cross') {
        const x = originX + effect.x;
        const y = PANEL.top + effect.y;
        const alpha = Math.max(0, 1 - effect.t / 1.15);
        circle(ctx, x, y, 24, `rgba(142,47,61,${0.85 * alpha})`);
        ctx.strokeStyle = `rgba(255,179,160,${alpha})`;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 11, y - 11);
        ctx.lineTo(x + 11, y + 11);
        ctx.moveTo(x + 11, y - 11);
        ctx.lineTo(x - 11, y + 11);
        ctx.stroke();
        text(ctx, state.mode === 'zen' ? 'not there' : '-5s', x, y - 38, 17, `rgba(255,179,160,${alpha})`, 'center', 800);
      } else if (effect.kind === 'points') {
        const x = originX + effect.x;
        const y = PANEL.top + effect.y - effect.t * 34;
        text(ctx, effect.text, x, y, 21, `rgba(242,201,76,${Math.max(0, 1 - effect.t / 1.15)})`, 'center', 800);
      } else if (effect.kind === 'ring') {
        for (const ox of [PANEL.leftX, PANEL.rightX]) {
          ctx.strokeStyle = `rgba(94,224,184,${Math.max(0, 0.65 - effect.t * 0.8)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ox + effect.x, PANEL.top + effect.y, effect.r + 6 + effect.t * 30, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  function drawRemainingBadge(state) {
    const x = FIELD.width / 2;
    const y = PANEL.top + PANEL.height / 2;
    circle(ctx, x, y, 37, PALETTE.ink);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 37, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, String(state.remaining), x, y - 8, 30, PALETTE.cream, 'center', 800);
    text(ctx, 'LEFT', x, y + 17, 12, PALETTE.gold, 'center', 800);
    const total = state.level ? state.level.differences.length : 0;
    const caption = `${total - state.remaining} of ${total} found`;
    rr(ctx, x - 52, y + 46, 104, 24, 8, 'rgba(23,17,38,0.88)');
    text(ctx, caption, x, y + 59, 13, PALETTE.cream, 'center', 700);
  }

  /** Curator Wren herself: an owl with a monocle, bow tie and strong opinions. */
  function drawCuratorPortrait(cx, cy, scale) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    circle(ctx, 0, 0, 46, '#3d2c63');
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8e6cc8';
    ctx.beginPath();
    ctx.ellipse(0, 12, 27, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dcf7';
    ctx.beginPath();
    ctx.ellipse(0, 20, 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8e6cc8';
    ctx.beginPath();
    ctx.moveTo(-24, -24);
    ctx.lineTo(-30, -42);
    ctx.lineTo(-10, -32);
    ctx.closePath();
    ctx.moveTo(24, -24);
    ctx.lineTo(30, -42);
    ctx.lineTo(10, -32);
    ctx.closePath();
    ctx.fill();
    circle(ctx, -12, -16, 12.5, '#fdf6e3');
    circle(ctx, 12, -16, 12.5, '#fdf6e3');
    circle(ctx, -12, -16, 5.5, '#241a3d');
    circle(ctx, 12, -16, 5.5, '#241a3d');
    circle(ctx, -10, -18, 1.8, '#ffffff');
    circle(ctx, 14, -18, 1.8, '#ffffff');
    // Monocle on her left eye, chain down to the bow tie.
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(12, -16, 14.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.quadraticCurveTo(32, 16, 12, 34);
    ctx.stroke();
    ctx.fillStyle = '#f2a03d';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(5, -5);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(-15, 31);
    ctx.lineTo(-15, 45);
    ctx.closePath();
    ctx.moveTo(0, 38);
    ctx.lineTo(15, 31);
    ctx.lineTo(15, 45);
    ctx.closePath();
    ctx.fill();
    circle(ctx, 0, 38, 4.5, '#c94f4f');
    ctx.restore();
  }

  function drawCuratorBox(state) {
    rr(ctx, 24, 536, 596, 124, 14, '#2b1f4d');
    ctx.strokeStyle = 'rgba(242,201,76,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(24, 536, 596, 124, 14);
    ctx.stroke();
    drawCuratorPortrait(84, 598, 1);
    text(ctx, 'CURATOR WREN', 146, 560, 15, PALETTE.gold, 'left', 800);
    text(ctx, '· remembers every miss', 278, 560, 14, PALETTE.muted, 'left', 600);
    wrapText(ctx, `“${state.line}”`, 146, 592, 448, 19, PALETTE.cream, 25, 'left');
    const memory = state.curator;
    text(ctx, `Ledger — misses ${memory.misses} · hints ${memory.hints} · finds ${memory.finds} · scenes cleared ${memory.scenesCleared}`,
      146, 642, 13.5, PALETTE.muted, 'left', 600);
  }

  function drawEvidenceIcon(item, cx, cy) {
    const colour = item.colour || PALETTE.gold;
    if (item.kind === 'removed') {
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(cx - 13, cy - 13, 26, 26);
      ctx.setLineDash([]);
      text(ctx, '?', cx, cy + 1, 19, PALETTE.gold, 'center', 800);
    } else if (item.kind === 'recoloured') {
      rr(ctx, cx - 14, cy - 14, 14, 28, 4, colour);
      rr(ctx, cx, cy - 14, 14, 28, 4, PALETTE.cream);
    } else if (item.kind === 'moved') {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy);
      ctx.lineTo(cx + 15, cy);
      ctx.moveTo(cx + 7, cy - 8);
      ctx.lineTo(cx + 15, cy);
      ctx.lineTo(cx + 7, cy + 8);
      ctx.moveTo(cx - 7, cy - 8);
      ctx.lineTo(cx - 15, cy);
      ctx.lineTo(cx - 7, cy + 8);
      ctx.stroke();
    } else if (item.kind === 'resized') {
      rr(ctx, cx - 17, cy - 8, 34, 16, 3, '#e8dcc0');
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx - 13 + i * 7, cy - 8);
        ctx.lineTo(cx - 13 + i * 7, cy - 1);
        ctx.stroke();
      }
    } else if (item.kind === 'relabelled') {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy - 11);
      ctx.lineTo(cx + 6, cy - 11);
      ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx + 6, cy + 11);
      ctx.lineTo(cx - 15, cy + 11);
      ctx.closePath();
      ctx.fill();
      circle(ctx, cx - 9, cy, 3.4, PALETTE.ink);
    } else {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = i * Math.PI / 4;
        const radius = i % 2 === 0 ? 16 : 7;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawEvidenceTray(state) {
    rr(ctx, 640, 536, 616, 124, 14, '#2b1f4d');
    ctx.strokeStyle = 'rgba(242,201,76,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(640, 536, 616, 124, 14);
    ctx.stroke();
    const total = state.level ? state.level.differences.length : 0;
    text(ctx, `EVIDENCE TRAY — ${state.evidence.length} of ${total} keepsakes`, 664, 558, 15, PALETTE.gold, 'left', 800);
    const latest = state.evidence[state.evidence.length - 1];
    if (latest) text(ctx, `latest: ${latest.name}`, 1232, 558, 13.5, PALETTE.muted, 'right', 600);
    const slots = Math.max(total, 1);
    for (let i = 0; i < slots; i += 1) {
      const x = 664 + i * 66;
      rr(ctx, x, 574, 56, 50, 9, i < state.evidence.length ? '#3d2c63' : '#241a45');
      ctx.strokeStyle = i < state.evidence.length ? 'rgba(242,201,76,0.75)' : 'rgba(185,174,222,0.30)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x, 574, 56, 50, 9);
      ctx.stroke();
      if (i < state.evidence.length) drawEvidenceIcon(state.evidence[i], x + 28, 599);
      else text(ctx, '·', x + 28, 599, 20, PALETTE.muted, 'center', 800);
    }
    // Scene progress: twelve dots, gold once cleared, ringed where you stand.
    text(ctx, 'SCENES', 664, 644, 12, PALETTE.muted, 'left', 800);
    for (let i = 0; i < 12; i += 1) {
      const x = 736 + i * 38;
      circle(ctx, x, 644, 11, state.stars[i] > 0 ? PALETTE.gold : '#3a3260');
      text(ctx, String(i + 1), x, 645, 11.5, state.stars[i] > 0 ? PALETTE.ink : PALETTE.muted, 'center', 800);
      if (i === state.sceneIndex) {
        ctx.strokeStyle = PALETTE.mint;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(x, 644, 14.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawZoomLens(state) {
    if (!state.zoom || !state.level) return;
    const { x, y } = state.mouse;
    const inLeft = x >= PANEL.leftX && x <= PANEL.leftX + PANEL.width;
    const inRight = x >= PANEL.rightX && x <= PANEL.rightX + PANEL.width;
    if ((!inLeft && !inRight) || y < PANEL.top || y > PANEL.top + PANEL.height) return;
    const props = inLeft ? state.level.left : state.level.right;
    const originX = inLeft ? PANEL.leftX : PANEL.rightX;
    const radius = 112;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(1.9, 1.9);
    ctx.translate(-x, -y);
    ctx.translate(originX, PANEL.top);
    drawBackdrop(ctx, SCENES[state.sceneIndex]);
    for (const prop of props.slice().sort((a, b) => a.y - b.y)) drawProp(ctx, prop);
    ctx.restore();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + radius * 0.72, y + radius * 0.72);
    ctx.lineTo(x + radius * 1.12, y + radius * 1.12);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    const labelX = Math.max(80, Math.min(FIELD.width - 80, x));
    const labelY = Math.max(88, y - radius - 20);
    rr(ctx, labelX - 58, labelY - 12, 116, 24, 8, 'rgba(23,17,38,0.88)');
    text(ctx, 'MAGNIFIER 1.9x', labelX, labelY + 1, 12.5, PALETTE.gold, 'center', 800);
  }

  function thumbnail(index) {
    if (!thumbnails.has(index)) {
      const off = document.createElement('canvas');
      off.width = 176;
      off.height = 132;
      const octx = off.getContext('2d');
      octx.scale(176 / PANEL.width, 132 / PANEL.height);
      drawBackdrop(octx, SCENES[index]);
      for (const prop of buildSceneProps(index).sort((a, b) => a.y - b.y)) drawProp(octx, prop);
      thumbnails.set(index, off);
    }
    return thumbnails.get(index);
  }

  function drawTitle(state) {
    drawBackdropStage();
    text(ctx, 'TWINLIGHT ATELIER', FIELD.width / 2, 84, 58, PALETTE.cream, 'center', 800, DISPLAY_FONT);
    text(ctx, '12 scenes · 84 hidden differences · 3 modes · a curator who remembers every miss',
      FIELD.width / 2, 130, 21, PALETTE.gold, 'center', 700);
    text(ctx, 'Two near-identical pictures hang side by side. Click either twin where they disagree.',
      FIELD.width / 2, 164, 18, PALETTE.muted, 'center', 600);
    text(ctx, 'Wrong clicks burn 5 seconds and a mistake slot — three misses and Wren closes the gallery.',
      FIELD.width / 2, 190, 18, PALETTE.muted, 'center', 600);
    drawCuratorPortrait(118, 238, 1);
    wrapText(ctx, `“${state.line}” — Curator Wren`, 182, 228, 900, 19, PALETTE.cream, 26, 'left');
    for (const card of MODE_CARDS) {
      const hover = state.mouse.x >= card.x && state.mouse.x <= card.x + card.width
        && state.mouse.y >= card.y && state.mouse.y <= card.y + card.height;
      rr(ctx, card.x, card.y, card.width, card.height, 16, hover ? '#3d2c63' : '#2b1f4d');
      ctx.strokeStyle = hover ? PALETTE.gold : 'rgba(242,201,76,0.55)';
      ctx.lineWidth = hover ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(card.x, card.y, card.width, card.height, 16);
      ctx.stroke();
      text(ctx, card.title, card.x + card.width / 2, card.y + 38, 26, PALETTE.gold, 'center', 800, DISPLAY_FONT);
      card.lines.forEach((lineText, i) => text(ctx, lineText, card.x + card.width / 2, card.y + 78 + i * 26, 16.5, PALETTE.cream, 'center', 600));
    }
    text(ctx, 'THE TWELVE SCENES — click one to hang it first', FIELD.width / 2, 486, 15, PALETTE.muted, 'center', 800);
    for (let i = 0; i < 12; i += 1) {
      const x = 73 + i * 95;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, 502, 88, 66, 8);
      ctx.clip();
      ctx.drawImage(thumbnail(i), x, 502, 88, 66);
      ctx.restore();
      ctx.strokeStyle = state.stars[i] > 0 ? PALETTE.gold : 'rgba(185,174,222,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, 502, 88, 66, 8);
      ctx.stroke();
      text(ctx, `${i + 1} · ${DIFF_COUNTS[i]} hidden`, x + 44, 584, 12, PALETTE.muted, 'center', 700);
      if (state.stars[i] > 0) text(ctx, '★'.repeat(state.stars[i]), x + 44, 518, 14, PALETTE.gold, 'center', 800);
    }
    text(ctx, 'Keys: 1 / 2 / 3 modes · H hint · Z zoom magnifier · P pause · M mute · Enter confirm',
      FIELD.width / 2, 640, 16, PALETTE.muted, 'center', 600);
    if (state.bestScore > 0) text(ctx, `Best score this browser: ${state.bestScore}`, FIELD.width / 2, 672, 16, PALETTE.gold, 'center', 700);
  }

  function drawResult(state, won) {
    ctx.fillStyle = 'rgba(15,10,30,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    rr(ctx, 340, 118, 600, 462, 20, '#2b1f4d');
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(340, 118, 600, 462, 20);
    ctx.stroke();
    const scene = SCENES[state.sceneIndex];
    text(ctx, won ? 'SCENE CLEARED' : 'GALLERY CLOSED', FIELD.width / 2, 166, 40, won ? PALETTE.gold : '#ffb3a0', 'center', 800, DISPLAY_FONT);
    text(ctx, `${scene.name} · ${state.mode === 'rush' ? 'Timed Rush' : state.mode === 'zen' ? 'Zen' : 'Story'}`,
      FIELD.width / 2, 204, 18, PALETTE.muted, 'center', 600);
    if (won) {
      for (let i = 0; i < 3; i += 1) {
        text(ctx, '★', FIELD.width / 2 + (i - 1) * 74, 254, 56, i < state.lastStars ? PALETTE.gold : '#4a3f73', 'center', 800);
      }
    } else {
      text(ctx, state.loseReason === 'time' ? 'The clock ran out with differences still hiding.'
        : 'Three false accusations — the frames demanded a recess.',
      FIELD.width / 2, 250, 19, PALETTE.cream, 'center', 600);
    }
    const total = state.level ? state.level.differences.length : 0;
    const rows = [
      ['Differences found', `${total - state.remaining} of ${total}`],
      ['Score', String(state.score)],
      ['Best streak', state.bestCombo > 1 ? `x${state.bestCombo}` : '—'],
      ['Mistakes · hints used', `${state.mistakes} · ${state.hintsUsed}`],
      ['Wren remembers', `${state.curator.misses} misses · ${state.curator.finds} finds`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 302 + i * 29;
      text(ctx, label, 452, y, 17, PALETTE.muted, 'left', 600);
      text(ctx, value, 828, y, 17, PALETTE.cream, 'right', 800);
    });
    drawCuratorPortrait(422, 472, 0.78);
    wrapText(ctx, `“${won ? state.verdict : state.line}”`, 474, 456, 428, 16.5, PALETTE.cream, 22, 'left');
    const nextLabel = state.sceneIndex >= 11 && won ? 'Back to gallery' : won ? 'Next scene' : 'Try again';
    drawButton(RESULT_BUTTONS.next, nextLabel, true, false, state.mouse);
    drawButton(RESULT_BUTTONS.replay, 'Replay', false, false, state.mouse);
    drawButton(RESULT_BUTTONS.menu, 'Menu', false, false, state.mouse);
  }

  function draw(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawBackdropStage();
    drawHud(state);
    if (state.level) {
      drawPanel(state, state.level.left, PANEL.leftX, 'ORIGINAL');
      drawPanel(state, state.level.right, PANEL.rightX, 'THE TWIN');
      drawRemainingBadge(state);
      drawEffects(state);
      drawZoomLens(state);
    }
    drawCuratorBox(state);
    drawEvidenceTray(state);
    text(ctx, 'Click either picture where the twins disagree · H hint · Z zoom · P pause · M mute',
      FIELD.width / 2, 690, 15, PALETTE.muted, 'center', 600);
    if (state.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(15,10,30,0.72)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      rr(ctx, 440, 250, 400, 210, 18, '#2b1f4d');
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(440, 250, 400, 210, 18);
      ctx.stroke();
      text(ctx, 'PAUSED', FIELD.width / 2, 312, 40, PALETTE.cream, 'center', 800, DISPLAY_FONT);
      text(ctx, 'The twins wait. Wren is watching the clock for you.', FIELD.width / 2, 356, 16.5, PALETTE.muted, 'center', 600);
      text(ctx, 'Press P or click Pause to resume', FIELD.width / 2, 404, 17, PALETTE.gold, 'center', 700);
    } else if (state.screen === SCREEN_WIN) drawResult(state, true);
    else if (state.screen === SCREEN_LOSE) drawResult(state, false);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toStage };
}
