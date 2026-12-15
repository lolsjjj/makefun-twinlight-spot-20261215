// The twelve hand-designed scenes of Twinlight Atelier and the procedural art that draws
// them (v2: denser set dressing, four new prop kinds, fitted sign lettering, floor and
// rail detailing in the backdrops). A scene is data: a backdrop recipe (sky, horizon,
// far silhouette, ground) plus a list of props, each {kind, x, y, s, c, c2, label, flip,
// v} in panel coordinates (592x444, x/y the prop's centre, s its rough height). Both
// panels render the same list; differences.js mutates a copy for the right-hand panel.
// No image files anywhere: every boat, book and cat below is canvas vector shapes, so
// the game plays fully offline.
import { createRandom, intRange, pick, range } from './random.js';

// ---- tiny drawing helpers shared by every prop -------------------------------------------

function rect(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function tri(ctx, x1, y1, x2, y2, x3, y3, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Lettering that always fits its board: long words shrink instead of spilling. */
function labelText(ctx, text, x, y, maxWidth, colour) {
  let size = 17;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > 9) {
    size -= 1;
    ctx.font = `700 ${size}px system-ui, sans-serif`;
  }
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// ---- the prop catalogue: one painter per kind --------------------------------------------
// Each painter draws centred on (p.x, p.y) at height ~p.s, in p.c with accent p.c2.
// p.v is a small variant number (window pattern, hat style, book order...) and p.flip
// mirrors the prop. Painters never read game state, so a prop looks identical in both
// panels unless the difference engine changed its data.

const PAINTERS = {
  building(ctx, p) {
    const w = p.s * 0.62;
    rect(ctx, p.x - w / 2, p.y - p.s / 2, w, p.s, p.c);
    rect(ctx, p.x - w / 2 - 3, p.y - p.s / 2 - 6, w + 6, 8, p.c2);
    const rows = Math.max(2, Math.floor(p.s / 34));
    for (let r = 0; r < rows; r += 1) {
      for (let col = 0; col < 3; col += 1) {
        const lit = (r * 3 + col + p.v) % 3 !== 0;
        rect(ctx, p.x - w / 2 + 8 + col * (w - 16) / 3, p.y - p.s / 2 + 12 + r * (p.s - 24) / rows, (w - 28) / 3, 13, lit ? '#ffe9a3' : '#3a4470');
      }
    }
    rect(ctx, p.x - 8, p.y + p.s / 2 - 26, 16, 26, p.c2); // door
    circle(ctx, p.x + 4.5, p.y + p.s / 2 - 13, 2, '#f2c94c');
  },
  house(ctx, p) {
    const w = p.s * 0.95;
    rect(ctx, p.x - w / 2, p.y - p.s * 0.18, w, p.s * 0.68, p.c);
    tri(ctx, p.x - w / 2 - 8, p.y - p.s * 0.16, p.x + w / 2 + 8, p.y - p.s * 0.16, p.x, p.y - p.s * 0.62, p.c2);
    rect(ctx, p.x - 9, p.y + p.s * 0.12, 18, p.s * 0.38, '#5b3a29');
    circle(ctx, p.x + 5, p.y + p.s * 0.3, 2.4, '#f2c94c');
    rect(ctx, p.x - w / 2 + 10, p.y - p.s * 0.02, 16, 16, '#ffe9a3');
    rect(ctx, p.x + w / 2 - 26, p.y - p.s * 0.02, 16, 16, '#ffe9a3');
    rect(ctx, p.x + w * 0.24, p.y - p.s * 0.58, 11, 22, '#8a5a44');
    circle(ctx, p.x + w * 0.24 + 5, p.y - p.s * 0.66, 5, 'rgba(255,255,255,0.75)'); // chimney smoke
    circle(ctx, p.x + w * 0.24 + 11, p.y - p.s * 0.76, 7, 'rgba(255,255,255,0.55)');
  },
  tree(ctx, p) {
    rect(ctx, p.x - 4, p.y + p.s * 0.08, 8, p.s * 0.42, '#6b4632');
    circle(ctx, p.x, p.y - p.s * 0.22, p.s * 0.34, p.c);
    circle(ctx, p.x - p.s * 0.26, p.y - p.s * 0.02, p.s * 0.24, p.c);
    circle(ctx, p.x + p.s * 0.26, p.y - p.s * 0.02, p.s * 0.24, p.c2);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + p.v;
      circle(ctx, p.x + Math.cos(a) * p.s * 0.24, p.y - p.s * 0.14 + Math.sin(a) * p.s * 0.18, 3.4, '#ff8fa3');
    }
  },
  pine(ctx, p) {
    rect(ctx, p.x - 3.5, p.y + p.s * 0.28, 7, p.s * 0.22, '#5b3a29');
    tri(ctx, p.x - p.s * 0.34, p.y + p.s * 0.34, p.x + p.s * 0.34, p.y + p.s * 0.34, p.x, p.y - p.s * 0.05, p.c);
    tri(ctx, p.x - p.s * 0.27, p.y + p.s * 0.08, p.x + p.s * 0.27, p.y + p.s * 0.08, p.x, p.y - p.s * 0.32, p.c);
    tri(ctx, p.x - p.s * 0.19, p.y - p.s * 0.16, p.x + p.s * 0.19, p.y - p.s * 0.16, p.x, p.y - p.s * 0.52, p.c2);
  },
  lamp(ctx, p) {
    rect(ctx, p.x - 2.5, p.y - p.s * 0.32, 5, p.s * 0.82, '#33304d');
    circle(ctx, p.x, p.y - p.s * 0.42, p.s * 0.17, 'rgba(255,233,163,0.35)');
    circle(ctx, p.x, p.y - p.s * 0.42, p.s * 0.1, p.c);
    tri(ctx, p.x - p.s * 0.15, p.y - p.s * 0.48, p.x + p.s * 0.15, p.y - p.s * 0.48, p.x, p.y - p.s * 0.62, '#33304d');
    rect(ctx, p.x - 9, p.y + p.s * 0.48, 18, 5, '#33304d');
  },
  boat(ctx, p) {
    const d = p.flip ? -1 : 1;
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.55, p.y + p.s * 0.08);
    ctx.lineTo(p.x + p.s * 0.55, p.y + p.s * 0.08);
    ctx.lineTo(p.x + p.s * 0.36, p.y + p.s * 0.34);
    ctx.lineTo(p.x - p.s * 0.36, p.y + p.s * 0.34);
    ctx.closePath();
    ctx.fill();
    rect(ctx, p.x - p.s * 0.55, p.y + p.s * 0.02, p.s * 1.1, 6, p.c2);
    line(ctx, p.x, p.y + p.s * 0.05, p.x, p.y - p.s * 0.62, '#5b3a29', 4);
    tri(ctx, p.x + 3 * d, p.y - p.s * 0.6, p.x + 3 * d, p.y - p.s * 0.02, p.x + p.s * 0.42 * d, p.y - p.s * 0.02, '#fdf6e3');
    tri(ctx, p.x - 3 * d, p.y - p.s * 0.52, p.x - 3 * d, p.y - p.s * 0.02, p.x - p.s * 0.3 * d, p.y - p.s * 0.02, p.c2);
    tri(ctx, p.x, p.y - p.s * 0.62, p.x, p.y - p.s * 0.48, p.x + 15 * d, p.y - p.s * 0.55, '#ff6b5e');
    for (let i = 0; i < 3; i += 1) circle(ctx, p.x - p.s * 0.28 + i * p.s * 0.28, p.y + p.s * 0.2, 4.5, '#fdf6e3');
  },
  sign(ctx, p) {
    rect(ctx, p.x - 3, p.y + p.s * 0.1, 6, p.s * 0.42, '#5b3a29');
    const w = Math.max(p.s * 1.04, (p.label || '').length * 11 + 26);
    roundRect(ctx, p.x - w / 2, p.y - p.s * 0.42, w, p.s * 0.54, 7, p.c);
    ctx.strokeStyle = p.c2;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2 + 4, p.y - p.s * 0.42 + 4, w - 8, p.s * 0.54 - 8, 5);
    ctx.stroke();
    labelText(ctx, p.label || '?', p.x, p.y - p.s * 0.14, w - 16, p.c2);
  },
  clock(ctx, p) {
    rect(ctx, p.x - 4, p.y + p.s * 0.18, 8, p.s * 0.34, '#33304d');
    circle(ctx, p.x, p.y - p.s * 0.14, p.s * 0.34, p.c2);
    circle(ctx, p.x, p.y - p.s * 0.14, p.s * 0.29, '#fdf6e3');
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      circle(ctx, p.x + Math.sin(a) * p.s * 0.23, p.y - p.s * 0.14 - Math.cos(a) * p.s * 0.23, 2, '#33304d');
    }
    const hour = ((p.v % 12) / 12) * Math.PI * 2;
    const minute = (((p.v * 7) % 60) / 60) * Math.PI * 2;
    line(ctx, p.x, p.y - p.s * 0.14, p.x + Math.sin(hour) * p.s * 0.15, p.y - p.s * 0.14 - Math.cos(hour) * p.s * 0.15, '#241a3d', 4.5);
    line(ctx, p.x, p.y - p.s * 0.14, p.x + Math.sin(minute) * p.s * 0.22, p.y - p.s * 0.14 - Math.cos(minute) * p.s * 0.22, p.c, 3.5);
    circle(ctx, p.x, p.y - p.s * 0.14, 3.4, p.c);
  },
  person(ctx, p) {
    const d = p.flip ? -1 : 1;
    line(ctx, p.x - 3, p.y + p.s * 0.18, p.x - p.s * 0.14, p.y + p.s * 0.5, '#33304d', 6);
    line(ctx, p.x + 3, p.y + p.s * 0.18, p.x + p.s * 0.16, p.y + p.s * 0.5, '#33304d', 6);
    roundRect(ctx, p.x - p.s * 0.17, p.y - p.s * 0.24, p.s * 0.34, p.s * 0.46, 8, p.c);
    line(ctx, p.x - p.s * 0.15, p.y - p.s * 0.16, p.x - p.s * 0.34, p.y + p.s * 0.1, p.c, 6.5);
    line(ctx, p.x + p.s * 0.15, p.y - p.s * 0.16, p.x + p.s * 0.3 * d, p.y - p.s * 0.02, p.c, 6.5);
    roundRect(ctx, p.x - p.s * 0.46, p.y + p.s * 0.06, p.s * 0.22, p.s * 0.26, 4, p.c2); // shopping bag
    circle(ctx, p.x, p.y - p.s * 0.38, p.s * 0.15, '#f2c49b');
    if (p.v % 3 === 0) { // flat cap
      ellipse(ctx, p.x, p.y - p.s * 0.48, p.s * 0.17, p.s * 0.07, p.c2);
      rect(ctx, p.x + (d > 0 ? 0 : -p.s * 0.26), p.y - p.s * 0.47, p.s * 0.26, 4, p.c2);
    } else if (p.v % 3 === 1) { // bobble hat
      ctx.fillStyle = p.c2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.s * 0.42, p.s * 0.16, Math.PI, 0);
      ctx.fill();
      circle(ctx, p.x, p.y - p.s * 0.58, 5, '#fdf6e3');
    } else { // hair bun
      circle(ctx, p.x, p.y - p.s * 0.46, p.s * 0.15, p.c2);
      circle(ctx, p.x + p.s * 0.13, p.y - p.s * 0.55, 6, p.c2);
      circle(ctx, p.x, p.y - p.s * 0.37, p.s * 0.13, '#f2c49b');
    }
    circle(ctx, p.x + 5 * d, p.y - p.s * 0.38, 1.8, '#241a3d');
    rect(ctx, p.x - p.s * 0.14, p.y - p.s * 0.27, p.s * 0.28, 5, p.c2); // scarf
  },
  cat(ctx, p) {
    const d = p.flip ? -1 : 1;
    ellipse(ctx, p.x, p.y + p.s * 0.12, p.s * 0.42, p.s * 0.3, p.c);
    circle(ctx, p.x + p.s * 0.3 * d, p.y - p.s * 0.18, p.s * 0.26, p.c);
    tri(ctx, p.x + p.s * 0.12 * d, p.y - p.s * 0.36, p.x + p.s * 0.26 * d, p.y - p.s * 0.58, p.x + p.s * 0.36 * d, p.y - p.s * 0.34, p.c);
    tri(ctx, p.x + p.s * 0.34 * d, p.y - p.s * 0.36, p.x + p.s * 0.52 * d, p.y - p.s * 0.54, p.x + p.s * 0.54 * d, p.y - p.s * 0.3, p.c);
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.38 * d, p.y + p.s * 0.2);
    ctx.quadraticCurveTo(p.x - p.s * 0.66 * d, p.y - p.s * 0.1, p.x - p.s * 0.52 * d, p.y - p.s * 0.42);
    ctx.stroke();
    circle(ctx, p.x + p.s * 0.36 * d, p.y - p.s * 0.2, 2.6, '#241a3d');
    circle(ctx, p.x + p.s * 0.52 * d, p.y - p.s * 0.1, 2.6, '#ff8fa3');
    rect(ctx, p.x - p.s * 0.3, p.y + p.s * 0.34, 9, p.s * 0.16, p.c);
    rect(ctx, p.x + p.s * 0.16, p.y + p.s * 0.34, 9, p.s * 0.16, p.c);
    if (p.c2) circle(ctx, p.x + p.s * 0.28 * d, p.y + p.s * 0.04, 4, p.c2); // collar bell
  },
  bird(ctx, p) {
    const d = p.flip ? -1 : 1;
    ellipse(ctx, p.x, p.y, p.s * 0.4, p.s * 0.27, p.c);
    circle(ctx, p.x + p.s * 0.34 * d, p.y - p.s * 0.18, p.s * 0.2, p.c);
    tri(ctx, p.x + p.s * 0.5 * d, p.y - p.s * 0.2, p.x + p.s * 0.72 * d, p.y - p.s * 0.12, p.x + p.s * 0.5 * d, p.y - p.s * 0.06, '#f2a03d');
    ellipse(ctx, p.x - p.s * 0.05 * d, p.y - p.s * 0.02, p.s * 0.26, p.s * 0.16, p.c2);
    tri(ctx, p.x - p.s * 0.36 * d, p.y, p.x - p.s * 0.66 * d, p.y - p.s * 0.2, p.x - p.s * 0.6 * d, p.y + p.s * 0.14, p.c2);
    circle(ctx, p.x + p.s * 0.38 * d, p.y - p.s * 0.22, 2.4, '#241a3d');
  },
  cloud(ctx, p) {
    ellipse(ctx, p.x, p.y, p.s * 0.52, p.s * 0.26, p.c);
    circle(ctx, p.x - p.s * 0.28, p.y - p.s * 0.1, p.s * 0.26, p.c);
    circle(ctx, p.x + p.s * 0.05, p.y - p.s * 0.2, p.s * 0.32, p.c);
    circle(ctx, p.x + p.s * 0.34, p.y - p.s * 0.08, p.s * 0.24, p.c);
  },
  lantern(ctx, p) {
    line(ctx, p.x, p.y - p.s * 0.62, p.x, p.y - p.s * 0.34, 'rgba(36,26,61,0.7)', 2);
    ellipse(ctx, p.x, p.y, p.s * 0.34, p.s * 0.44, p.c);
    ellipse(ctx, p.x, p.y, p.s * 0.2, p.s * 0.44, 'rgba(255,255,255,0.18)');
    rect(ctx, p.x - p.s * 0.16, p.y - p.s * 0.5, p.s * 0.32, 6, '#8a5a2b');
    rect(ctx, p.x - p.s * 0.16, p.y + p.s * 0.42, p.s * 0.32, 6, '#8a5a2b');
    line(ctx, p.x, p.y + p.s * 0.48, p.x, p.y + p.s * 0.66, p.c2, 3.5);
    circle(ctx, p.x, p.y, p.s * 0.13, 'rgba(255,240,190,0.85)');
  },
  stall(ctx, p) {
    const w = p.s * 1.25;
    rect(ctx, p.x - w / 2, p.y - p.s * 0.02, w, p.s * 0.52, '#8a5a44');
    rect(ctx, p.x - w / 2, p.y - p.s * 0.1, w, 9, '#a9714f');
    rect(ctx, p.x - w / 2 + 4, p.y - p.s * 0.52, 6, p.s * 0.46, '#5b3a29');
    rect(ctx, p.x + w / 2 - 10, p.y - p.s * 0.52, 6, p.s * 0.46, '#5b3a29');
    for (let i = 0; i < 6; i += 1) { // striped awning
      ctx.fillStyle = i % 2 === 0 ? p.c : '#fdf6e3';
      ctx.beginPath();
      const x0 = p.x - w / 2 - 8 + i * (w + 16) / 6;
      ctx.moveTo(x0, p.y - p.s * 0.34);
      ctx.lineTo(x0 + (w + 16) / 6, p.y - p.s * 0.34);
      ctx.lineTo(x0 + (w + 16) / 6 - 6, p.y - p.s * 0.6);
      ctx.lineTo(x0 + 6, p.y - p.s * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 7; i += 1) { // goods on the counter
      circle(ctx, p.x - w / 2 + 16 + i * (w - 32) / 6, p.y - p.s * 0.18 - (i % 2) * 7, 7.5, i % 2 === 0 ? p.c2 : '#f2c94c');
    }
    if (p.label) labelText(ctx, p.label, p.x, p.y + p.s * 0.24, w - 18, '#fdf6e3');
  },
  shelf(ctx, p) {
    const w = p.s * 1.15;
    rect(ctx, p.x - w / 2, p.y - p.s / 2, w, p.s, '#5b3a29');
    const bookColours = ['#c94f4f', '#4f7dc9', '#57a773', '#e0a458', '#8e6cc8', '#4fb3a9', '#d96c9e'];
    for (let shelf = 0; shelf < 3; shelf += 1) {
      const baseY = p.y - p.s / 2 + (shelf + 1) * p.s / 3 - 5;
      let x = p.x - w / 2 + 7;
      let i = 0;
      while (x < p.x + w / 2 - 16) {
        const bw = 9 + ((i * 7 + shelf * 3 + p.v) % 5);
        const bh = p.s / 3 - 16 - ((i + shelf) % 3) * 4;
        rect(ctx, x, baseY - bh, bw, bh, bookColours[(i + shelf * 2 + p.v) % bookColours.length]);
        rect(ctx, x + 2, baseY - bh + 6, bw - 4, 3, 'rgba(253,246,227,0.7)');
        x += bw + 2.5;
        i += 1;
      }
      rect(ctx, p.x - w / 2 + 3, baseY, w - 6, 5, '#7a4f36');
    }
  },
  fish(ctx, p) {
    const d = p.flip ? -1 : 1;
    ellipse(ctx, p.x, p.y, p.s * 0.48, p.s * 0.27, p.c);
    tri(ctx, p.x - p.s * 0.4 * d, p.y, p.x - p.s * 0.72 * d, p.y - p.s * 0.3, p.x - p.s * 0.72 * d, p.y + p.s * 0.3, p.c2);
    tri(ctx, p.x - p.s * 0.05 * d, p.y - p.s * 0.22, p.x + p.s * 0.16 * d, p.y - p.s * 0.22, p.x + p.s * 0.02 * d, p.y - p.s * 0.44, p.c2);
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x + (0.18 - i * 0.2) * p.s * d, p.y, p.s * 0.2, -1.1, 1.1, d < 0);
      ctx.stroke();
    }
    circle(ctx, p.x + p.s * 0.32 * d, p.y - p.s * 0.06, 3.4, '#17304d');
    circle(ctx, p.x + p.s * 0.55 * d, p.y - p.s * 0.34, 4, 'rgba(255,255,255,0.7)');
    circle(ctx, p.x + p.s * 0.66 * d, p.y - p.s * 0.52, 3, 'rgba(255,255,255,0.55)');
  },
  plant(ctx, p) {
    ctx.fillStyle = p.c2;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.3, p.y + p.s * 0.12);
    ctx.lineTo(p.x + p.s * 0.3, p.y + p.s * 0.12);
    ctx.lineTo(p.x + p.s * 0.22, p.y + p.s * 0.5);
    ctx.lineTo(p.x - p.s * 0.22, p.y + p.s * 0.5);
    ctx.closePath();
    ctx.fill();
    rect(ctx, p.x - p.s * 0.34, p.y + p.s * 0.02, p.s * 0.68, 9, p.c2);
    for (let i = 0; i < 6; i += 1) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42 + (p.v % 3) * 0.08;
      const tipX = p.x + Math.cos(a) * p.s * 0.52;
      const tipY = p.y + Math.sin(a) * p.s * 0.52;
      line(ctx, p.x, p.y + p.s * 0.06, tipX, tipY, p.c, 4.5);
      ellipse(ctx, tipX, tipY, 9, 5.5, p.c);
    }
    circle(ctx, p.x, p.y - p.s * 0.3, 6.5, '#ff8fa3');
  },
  umbrella(ctx, p) {
    line(ctx, p.x, p.y - p.s * 0.1, p.x, p.y + p.s * 0.52, '#5b3a29', 4.5);
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? p.c : '#fdf6e3';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.s * 0.52);
      ctx.arc(p.x, p.y - p.s * 0.08, p.s * 0.62, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath();
      ctx.fill();
    }
    circle(ctx, p.x, p.y - p.s * 0.54, 4, p.c2);
  },
  barrel(ctx, p) {
    roundRect(ctx, p.x - p.s * 0.32, p.y - p.s * 0.42, p.s * 0.64, p.s * 0.88, 10, p.c);
    rect(ctx, p.x - p.s * 0.32, p.y - p.s * 0.24, p.s * 0.64, 6, p.c2);
    rect(ctx, p.x - p.s * 0.32, p.y + p.s * 0.22, p.s * 0.64, 6, p.c2);
    ellipse(ctx, p.x, p.y - p.s * 0.42, p.s * 0.32, 6, p.c2);
    if (p.label) labelText(ctx, p.label, p.x, p.y + 1, p.s * 0.56, '#fdf6e3');
  },
  crate(ctx, p) {
    const w = p.s * 0.92;
    rect(ctx, p.x - w / 2, p.y - p.s * 0.4, w, p.s * 0.84, p.c);
    ctx.strokeStyle = p.c2;
    ctx.lineWidth = 4;
    ctx.strokeRect(p.x - w / 2 + 3, p.y - p.s * 0.4 + 3, w - 6, p.s * 0.84 - 6);
    line(ctx, p.x - w / 2 + 4, p.y - p.s * 0.4 + 4, p.x + w / 2 - 4, p.y + p.s * 0.44 - 4, p.c2, 3.5);
    line(ctx, p.x + w / 2 - 4, p.y - p.s * 0.4 + 4, p.x - w / 2 + 4, p.y + p.s * 0.44 - 4, p.c2, 3.5);
    if (p.label) labelText(ctx, p.label, p.x, p.y + 1, w - 14, '#fdf6e3');
  },
  mushroom(ctx, p) {
    rect(ctx, p.x - p.s * 0.13, p.y - p.s * 0.02, p.s * 0.26, p.s * 0.44, '#f3e6cf');
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.s * 0.02, p.s * 0.46, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    circle(ctx, p.x - p.s * 0.2, p.y - p.s * 0.24, 5, '#fdf6e3');
    circle(ctx, p.x + p.s * 0.14, p.y - p.s * 0.34, 6, '#fdf6e3');
    circle(ctx, p.x + p.s * 0.28, p.y - p.s * 0.14, 4, '#fdf6e3');
    ellipse(ctx, p.x, p.y + p.s * 0.46, p.s * 0.4, 6, 'rgba(0,0,0,0.15)');
  },
  teacup(ctx, p) {
    ellipse(ctx, p.x, p.y + p.s * 0.4, p.s * 0.52, 7, '#d9d3e8');
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.42, p.y - p.s * 0.18);
    ctx.lineTo(p.x + p.s * 0.42, p.y - p.s * 0.18);
    ctx.quadraticCurveTo(p.x + p.s * 0.36, p.y + p.s * 0.34, p.x, p.y + p.s * 0.36);
    ctx.quadraticCurveTo(p.x - p.s * 0.36, p.y + p.s * 0.34, p.x - p.s * 0.42, p.y - p.s * 0.18);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, p.x, p.y - p.s * 0.18, p.s * 0.42, 7, '#8a5a2b');
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(p.x + p.s * 0.52, p.y + p.s * 0.04, p.s * 0.2, -1.2, 1.2);
    ctx.stroke();
    circle(ctx, p.x, p.y + p.s * 0.1, 7, p.c2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (const dx of [-12, 10]) {
      ctx.beginPath();
      ctx.moveTo(p.x + dx, p.y - p.s * 0.34);
      ctx.quadraticCurveTo(p.x + dx + 7, p.y - p.s * 0.48, p.x + dx, p.y - p.s * 0.62);
      ctx.stroke();
    }
  },
  guitar(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.6);
    circle(ctx, 0, p.s * 0.22, p.s * 0.34, p.c);
    circle(ctx, 0, -p.s * 0.06, p.s * 0.26, p.c);
    circle(ctx, 0, p.s * 0.08, p.s * 0.13, '#3a2c22');
    rect(ctx, -5, -p.s * 0.62, 10, p.s * 0.42, '#8a5a44');
    rect(ctx, -8, -p.s * 0.74, 16, p.s * 0.14, '#5b3a29');
    line(ctx, 0, -p.s * 0.6, 0, p.s * 0.4, 'rgba(253,246,227,0.8)', 1.8);
    ctx.restore();
    circle(ctx, p.x - p.s * 0.3, p.y - p.s * 0.42, 5, p.c2);
  },
  flag(ctx, p) {
    line(ctx, p.x, p.y + p.s * 0.5, p.x, p.y - p.s * 0.52, '#5b3a29', 4);
    const d = p.flip ? -1 : 1;
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.s * 0.52);
    ctx.quadraticCurveTo(p.x + p.s * 0.3 * d, p.y - p.s * 0.44, p.x + p.s * 0.58 * d, p.y - p.s * 0.34);
    ctx.quadraticCurveTo(p.x + p.s * 0.3 * d, p.y - p.s * 0.24, p.x, p.y - p.s * 0.16);
    ctx.closePath();
    ctx.fill();
    circle(ctx, p.x + p.s * 0.2 * d, p.y - p.s * 0.34, 5.5, p.c2);
    circle(ctx, p.x, p.y - p.s * 0.55, 4, '#f2c94c');
  },
  train(ctx, p) {
    const w = p.s * 2.1;
    roundRect(ctx, p.x - w / 2, p.y - p.s * 0.42, w, p.s * 0.66, 12, p.c);
    rect(ctx, p.x - w / 2, p.y + p.s * 0.02, w, 10, p.c2);
    for (let i = 0; i < 6; i += 1) {
      roundRect(ctx, p.x - w / 2 + 14 + i * (w - 28) / 6, p.y - p.s * 0.32, (w - 28) / 6 - 9, p.s * 0.28, 5, '#cfeef7');
      if (i % 2 === 0) circle(ctx, p.x - w / 2 + 14 + i * (w - 28) / 6 + 11, p.y - p.s * 0.18, 5.5, '#f2c49b');
    }
    rect(ctx, p.x - w / 2 + 8, p.y - p.s * 0.56, w * 0.3, 12, '#33304d');
    for (let i = 0; i < 4; i += 1) circle(ctx, p.x - w / 2 + 26 + i * (w - 52) / 3, p.y + p.s * 0.36, 11, '#241a3d');
    if (p.label) labelText(ctx, p.label, p.x, p.y + p.s * 0.14, w * 0.5, '#fdf6e3');
  },
  tent(ctx, p) {
    tri(ctx, p.x - p.s * 0.62, p.y + p.s * 0.46, p.x + p.s * 0.62, p.y + p.s * 0.46, p.x, p.y - p.s * 0.52, p.c);
    tri(ctx, p.x - p.s * 0.2, p.y + p.s * 0.46, p.x + p.s * 0.2, p.y + p.s * 0.46, p.x, p.y - p.s * 0.06, '#3a2c22');
    tri(ctx, p.x, p.y - p.s * 0.52, p.x + p.s * 0.62, p.y + p.s * 0.46, p.x + p.s * 0.2, p.y + p.s * 0.46, p.c2);
    line(ctx, p.x, p.y - p.s * 0.52, p.x, p.y - p.s * 0.72, '#5b3a29', 3.5);
    tri(ctx, p.x, p.y - p.s * 0.72, p.x, p.y - p.s * 0.58, p.x + 17, p.y - p.s * 0.65, '#ff6b5e');
  },
  telescope(ctx, p) {
    const d = p.flip ? -1 : 1;
    line(ctx, p.x, p.y + p.s * 0.02, p.x - p.s * 0.3, p.y + p.s * 0.52, '#5b3a29', 5);
    line(ctx, p.x, p.y + p.s * 0.02, p.x + p.s * 0.3, p.y + p.s * 0.52, '#5b3a29', 5);
    line(ctx, p.x, p.y + p.s * 0.02, p.x, p.y + p.s * 0.52, '#5b3a29', 5);
    ctx.save();
    ctx.translate(p.x, p.y - p.s * 0.12);
    ctx.rotate(-0.62 * d);
    roundRect(ctx, -p.s * 0.14, -p.s * 0.13, p.s * 0.78, p.s * 0.26, 9, p.c);
    rect(ctx, p.s * 0.5, -p.s * 0.16, 12, p.s * 0.32, p.c2);
    rect(ctx, -p.s * 0.24, -p.s * 0.07, 12, p.s * 0.14, '#33304d');
    ctx.restore();
    circle(ctx, p.x, p.y + p.s * 0.02, 7, '#f2c94c');
  },
  cake(ctx, p) {
    ellipse(ctx, p.x, p.y + p.s * 0.42, p.s * 0.56, 8, '#d9d3e8');
    rect(ctx, p.x - p.s * 0.44, p.y + p.s * 0.08, p.s * 0.88, p.s * 0.34, p.c);
    rect(ctx, p.x - p.s * 0.34, p.y - p.s * 0.2, p.s * 0.68, p.s * 0.3, p.c2);
    for (let i = 0; i < 5; i += 1) circle(ctx, p.x - p.s * 0.36 + i * p.s * 0.18, p.y + p.s * 0.1, 6, '#fdf6e3');
    for (let i = 0; i < 3; i += 1) {
      const cx = p.x - p.s * 0.2 + i * p.s * 0.2;
      rect(ctx, cx - 2.5, p.y - p.s * 0.42, 5, p.s * 0.22, '#fdf6e3');
      ellipse(ctx, cx, p.y - p.s * 0.48, 4, 6.5, '#f2a03d');
    }
    circle(ctx, p.x, p.y - p.s * 0.24, 6, '#c94f4f');
  },
  balloon(ctx, p) {
    ellipse(ctx, p.x, p.y - p.s * 0.22, p.s * 0.32, p.s * 0.4, p.c);
    ellipse(ctx, p.x - p.s * 0.12, p.y - p.s * 0.36, p.s * 0.1, p.s * 0.18, 'rgba(255,255,255,0.45)');
    tri(ctx, p.x - 5, p.y + p.s * 0.18, p.x + 5, p.y + p.s * 0.18, p.x, p.y + p.s * 0.26, p.c2);
    ctx.strokeStyle = 'rgba(36,26,61,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + p.s * 0.26);
    ctx.quadraticCurveTo(p.x + 9, p.y + p.s * 0.42, p.x - 3, p.y + p.s * 0.58);
    ctx.stroke();
  },
  bench(ctx, p) {
    rect(ctx, p.x - p.s * 0.55, p.y - p.s * 0.3, p.s * 1.1, 8, p.c);
    rect(ctx, p.x - p.s * 0.55, p.y - p.s * 0.12, p.s * 1.1, 8, p.c);
    rect(ctx, p.x - p.s * 0.58, p.y + p.s * 0.08, p.s * 1.16, 10, p.c2);
    rect(ctx, p.x - p.s * 0.5, p.y + p.s * 0.18, 8, p.s * 0.3, '#33304d');
    rect(ctx, p.x + p.s * 0.42, p.y + p.s * 0.18, 8, p.s * 0.3, '#33304d');
  },
  fountain(ctx, p) {
    ellipse(ctx, p.x, p.y + p.s * 0.34, p.s * 0.58, p.s * 0.2, '#7fd4ff');
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.s * 0.32, p.s * 0.58, p.s * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    rect(ctx, p.x - 6, p.y - p.s * 0.24, 12, p.s * 0.56, p.c);
    ellipse(ctx, p.x, p.y - p.s * 0.26, p.s * 0.3, p.s * 0.11, p.c);
    ctx.strokeStyle = 'rgba(190,235,255,0.9)';
    ctx.lineWidth = 3.5;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.s * 0.46);
      ctx.quadraticCurveTo(p.x + p.s * 0.34 * d, p.y - p.s * 0.3, p.x + p.s * 0.44 * d, p.y + p.s * 0.28);
      ctx.stroke();
    }
    circle(ctx, p.x, p.y - p.s * 0.5, 6, '#bfe9ff');
    circle(ctx, p.x - p.s * 0.3, p.y + p.s * 0.26, 4, 'rgba(255,255,255,0.8)');
    circle(ctx, p.x + p.s * 0.34, p.y + p.s * 0.3, 3.4, 'rgba(255,255,255,0.8)');
  },
  lighthouse(ctx, p) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.2, p.y + p.s * 0.52);
    ctx.lineTo(p.x - p.s * 0.13, p.y - p.s * 0.3);
    ctx.lineTo(p.x + p.s * 0.13, p.y - p.s * 0.3);
    ctx.lineTo(p.x + p.s * 0.2, p.y + p.s * 0.52);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i += 1) rect(ctx, p.x - p.s * (0.185 - i * 0.02), p.y + p.s * (0.24 - i * 0.27), p.s * (0.37 - i * 0.04), p.s * 0.13, p.c2);
    rect(ctx, p.x - p.s * 0.17, p.y - p.s * 0.42, p.s * 0.34, p.s * 0.14, '#33304d');
    circle(ctx, p.x, p.y - p.s * 0.35, p.s * 0.09, '#ffe9a3');
    tri(ctx, p.x - p.s * 0.2, p.y - p.s * 0.42, p.x + p.s * 0.2, p.y - p.s * 0.42, p.x, p.y - p.s * 0.6, '#c94f4f');
    rect(ctx, p.x - 7, p.y + p.s * 0.3, 14, p.s * 0.22, '#33304d');
    ctx.fillStyle = 'rgba(255,233,163,0.20)'; // the beam
    ctx.beginPath();
    ctx.moveTo(p.x + 8, p.y - p.s * 0.35);
    ctx.lineTo(p.x + p.s * 0.85, p.y - p.s * 0.52);
    ctx.lineTo(p.x + p.s * 0.85, p.y - p.s * 0.12);
    ctx.closePath();
    ctx.fill();
  },
  pumpkin(ctx, p) {
    ellipse(ctx, p.x, p.y + p.s * 0.08, p.s * 0.46, p.s * 0.38, p.c);
    ellipse(ctx, p.x - p.s * 0.22, p.y + p.s * 0.08, p.s * 0.26, p.s * 0.36, 'rgba(0,0,0,0.10)');
    ellipse(ctx, p.x + p.s * 0.22, p.y + p.s * 0.08, p.s * 0.26, p.s * 0.36, 'rgba(255,255,255,0.12)');
    rect(ctx, p.x - 4, p.y - p.s * 0.44, 8, p.s * 0.18, '#4d7c4d');
    tri(ctx, p.x - p.s * 0.24, p.y - p.s * 0.06, p.x - p.s * 0.1, p.y - p.s * 0.06, p.x - p.s * 0.17, p.y + p.s * 0.08, '#3a2c22');
    tri(ctx, p.x + p.s * 0.1, p.y - p.s * 0.06, p.x + p.s * 0.24, p.y - p.s * 0.06, p.x + p.s * 0.17, p.y + p.s * 0.08, '#3a2c22');
    ctx.strokeStyle = '#3a2c22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y + p.s * 0.14, p.s * 0.24, 0.25, Math.PI - 0.25);
    ctx.stroke();
  },
  snowman(ctx, p) {
    circle(ctx, p.x, p.y + p.s * 0.26, p.s * 0.32, '#ffffff');
    circle(ctx, p.x, p.y - p.s * 0.14, p.s * 0.23, '#ffffff');
    circle(ctx, p.x, p.y - p.s * 0.44, p.s * 0.16, '#ffffff');
    rect(ctx, p.x - p.s * 0.2, p.y - p.s * 0.56, p.s * 0.4, 6, '#241a3d');
    rect(ctx, p.x - p.s * 0.13, p.y - p.s * 0.76, p.s * 0.26, p.s * 0.22, '#241a3d');
    tri(ctx, p.x, p.y - p.s * 0.44, p.x + p.s * 0.26, p.y - p.s * 0.4, p.x, p.y - p.s * 0.37, '#f2762e');
    circle(ctx, p.x - 5, p.y - p.s * 0.5, 2.4, '#241a3d');
    circle(ctx, p.x, p.y - p.s * 0.12, 3, '#241a3d');
    circle(ctx, p.x, p.y + p.s * 0.02, 3, '#241a3d');
    rect(ctx, p.x - p.s * 0.18, p.y - p.s * 0.32, p.s * 0.36, 9, p.c);
    rect(ctx, p.x + p.s * 0.08, p.y - p.s * 0.26, 9, p.s * 0.3, p.c);
    line(ctx, p.x - p.s * 0.2, p.y - p.s * 0.16, p.x - p.s * 0.48, p.y - p.s * 0.38, '#6b4632', 4.5);
    line(ctx, p.x + p.s * 0.2, p.y - p.s * 0.16, p.x + p.s * 0.46, p.y - p.s * 0.3, '#6b4632', 4.5);
  },
  windmill(ctx, p) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(p.x - p.s * 0.26, p.y + p.s * 0.52);
    ctx.lineTo(p.x - p.s * 0.13, p.y - p.s * 0.34);
    ctx.lineTo(p.x + p.s * 0.13, p.y - p.s * 0.34);
    ctx.lineTo(p.x + p.s * 0.26, p.y + p.s * 0.52);
    ctx.closePath();
    ctx.fill();
    tri(ctx, p.x - p.s * 0.18, p.y - p.s * 0.32, p.x + p.s * 0.18, p.y - p.s * 0.32, p.x, p.y - p.s * 0.52, p.c2);
    rect(ctx, p.x - 8, p.y + p.s * 0.28, 16, p.s * 0.24, '#5b3a29');
    rect(ctx, p.x - 7, p.y - p.s * 0.08, 14, 16, '#ffe9a3');
    const hubX = p.x;
    const hubY = p.y - p.s * 0.4;
    for (let i = 0; i < 4; i += 1) {
      const a = p.v * 0.4 + i * Math.PI / 2 + 0.4;
      const tipX = hubX + Math.cos(a) * p.s * 0.52;
      const tipY = hubY + Math.sin(a) * p.s * 0.52;
      line(ctx, hubX, hubY, tipX, tipY, '#8a5a44', 5);
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(a);
      rect(ctx, -p.s * 0.2, 2, p.s * 0.2, 13, '#fdf6e3');
      ctx.restore();
    }
    circle(ctx, hubX, hubY, 6, '#5b3a29');
  },
};

/** Draw one prop in panel coordinates. Unknown kinds draw nothing (never happens in play). */
export function drawProp(ctx, prop) {
  const painter = PAINTERS[prop.kind];
  if (painter) painter(ctx, prop);
}

// ---- backdrops: sky, far silhouette, ground, weather ------------------------------------
// Painted from the scene recipe with a fixed seed, so both panels share every star,
// cobble and distant window. Only props differ between the twins.

export function drawBackdrop(ctx, scene) {
  const rng = createRandom(scene.seed * 7919 + 13);
  const sky = ctx.createLinearGradient(0, 0, 0, 444);
  sky.addColorStop(0, scene.sky[0]);
  sky.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 592, 444);

  if (scene.stars) {
    for (let i = 0; i < 90; i += 1) {
      const sx = rng() * 592;
      const sy = rng() * scene.horizon * 0.92;
      circle(ctx, sx, sy, rng() < 0.12 ? 2.2 : 1.2, `rgba(255,250,220,${0.45 + rng() * 0.55})`);
    }
  }
  if (scene.celestial === 'sun') {
    circle(ctx, scene.cx, scene.cy, 44, 'rgba(255,214,120,0.35)');
    circle(ctx, scene.cx, scene.cy, 30, '#ffd678');
  } else if (scene.celestial === 'moon') {
    circle(ctx, scene.cx, scene.cy, 26, '#fdf6e3');
    circle(ctx, scene.cx + 12, scene.cy - 7, 22, scene.sky[0]);
  }
  for (let i = 0; i < (scene.clouds || 0); i += 1) {
    drawProp(ctx, { kind: 'cloud', x: 60 + rng() * 480, y: 34 + rng() * 90, s: 46 + rng() * 40, c: scene.cloudColour || 'rgba(255,255,255,0.85)', c2: '', v: 0 });
  }
  if (scene.bubbles) {
    for (let i = 0; i < 60; i += 1) {
      const bx = rng() * 592;
      const by = rng() * 420;
      ctx.strokeStyle = 'rgba(190,235,255,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, 2 + rng() * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Far silhouette row along the horizon.
  ctx.fillStyle = scene.farColour;
  if (scene.far === 'skyline') {
    let x = -10;
    while (x < 600) {
      const w = 34 + rng() * 46;
      const h = 60 + rng() * 130;
      ctx.fillRect(x, scene.horizon - h, w, h);
      if (rng() < 0.5) ctx.fillRect(x + w * 0.3, scene.horizon - h - 12, w * 0.4, 12);
      ctx.fillStyle = 'rgba(255,233,163,0.8)';
      for (let wy = scene.horizon - h + 12; wy < scene.horizon - 14; wy += 17) {
        for (let wx = x + 6; wx < x + w - 8; wx += 14) if (rng() < 0.55) ctx.fillRect(wx, wy, 6, 8);
      }
      ctx.fillStyle = scene.farColour;
      x += w + 4 + rng() * 14;
    }
  } else if (scene.far === 'hills') {
    ctx.beginPath();
    ctx.moveTo(0, scene.horizon);
    for (let x = 0; x <= 592; x += 74) ctx.quadraticCurveTo(x + 37, scene.horizon - 46 - rng() * 62, x + 74, scene.horizon - rng() * 18);
    ctx.lineTo(592, scene.horizon);
    ctx.closePath();
    ctx.fill();
  } else if (scene.far === 'pines') {
    for (let x = 6; x < 600; x += 30 + rng() * 22) {
      const h = 64 + rng() * 76;
      tri(ctx, x - 20, scene.horizon + 4, x + 20, scene.horizon + 4, x, scene.horizon - h, scene.farColour);
    }
  } else if (scene.far === 'arches') {
    for (let i = 0; i < 5; i += 1) {
      const ax = 30 + i * 118;
      ctx.fillStyle = scene.farColour;
      ctx.beginPath();
      ctx.roundRect(ax, 46, 86, scene.horizon - 46, [43, 43, 0, 0]);
      ctx.fill();
      ctx.fillStyle = scene.sky[1];
      ctx.beginPath();
      ctx.roundRect(ax + 10, 58, 66, scene.horizon - 58, [33, 33, 0, 0]);
      ctx.fill();
    }
  }

  // Ground band with speckle texture and an optional path / water sheen.
  rect(ctx, 0, scene.horizon, 592, 444 - scene.horizon, scene.ground);
  if (scene.water) {
    for (let i = 0; i < 46; i += 1) {
      const wy = scene.horizon + 10 + rng() * (430 - scene.horizon);
      line(ctx, rng() * 560, wy, 24 + rng() * 560, wy, 'rgba(255,255,255,0.28)', 2.5);
    }
    rect(ctx, 0, 396, 592, 48, '#7a5a44'); // the dock boards the crowd stands on
    for (let x = 0; x < 592; x += 46) rect(ctx, x, 396, 3, 48, 'rgba(0,0,0,0.22)');
    rect(ctx, 0, 396, 592, 5, '#8a6a50');
  } else {
    for (let i = 0; i < 130; i += 1) {
      const gx = rng() * 592;
      const gy = scene.horizon + 6 + rng() * (436 - scene.horizon);
      ellipse(ctx, gx, gy, 3 + rng() * 7, 2 + rng() * 3, scene.speckle || 'rgba(0,0,0,0.13)');
    }
  }
  if (scene.floorboards) {
    for (let y = scene.horizon + 18; y < 444; y += 22) rect(ctx, 0, y, 592, 2.5, 'rgba(0,0,0,0.20)');
    ellipse(ctx, 296, 414, 190, 26, 'rgba(142,47,61,0.55)'); // the gallery rug
    ellipse(ctx, 296, 414, 168, 20, 'rgba(242,201,76,0.28)');
  }
  if (scene.rails) {
    rect(ctx, 0, 348, 592, 6, '#4a3f33');
    rect(ctx, 0, 364, 592, 6, '#4a3f33');
    for (let x = 8; x < 592; x += 38) rect(ctx, x, 344, 16, 32, 'rgba(74,63,51,0.55)');
    rect(ctx, 0, 380, 592, 64, '#9a8878'); // platform edge
    rect(ctx, 0, 380, 592, 6, '#f2c94c');
  }
  if (scene.flowers) {
    const colours = ['#ff8fa3', '#f2c94c', '#fdf6e3', '#d96c9e'];
    for (let i = 0; i < 70; i += 1) {
      circle(ctx, rng() * 592, scene.horizon + 14 + rng() * (424 - scene.horizon), 2.6, colours[i % colours.length]);
    }
  }
  if (scene.path) {
    ctx.fillStyle = scene.path;
    ctx.beginPath();
    ctx.moveTo(238, 444);
    ctx.lineTo(282, scene.horizon);
    ctx.lineTo(330, scene.horizon);
    ctx.lineTo(392, 444);
    ctx.closePath();
    ctx.fill();
  }
  if (scene.bunting) {
    const colours = ['#ff6b5e', '#f2c94c', '#5ee0b8', '#7fd4ff', '#ff8fa3'];
    for (const [y0, sag] of [[36, 44], [86, 36]]) {
      ctx.strokeStyle = 'rgba(36,26,61,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, y0);
      ctx.quadraticCurveTo(296, y0 + sag * 2, 598, y0 - 8);
      ctx.stroke();
      for (let i = 0; i < 15; i += 1) {
        const t = (i + 0.5) / 15;
        const bx = -6 + t * 604;
        const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * (y0 - 8);
        tri(ctx, bx - 10, by, bx + 10, by + 2, bx, by + 24, colours[(i + (y0 > 50 ? 2 : 0)) % colours.length]);
      }
    }
  }
  if (scene.stringLights) {
    for (const y0 of [52, 112]) {
      ctx.strokeStyle = 'rgba(20,14,40,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, y0);
      ctx.quadraticCurveTo(296, y0 + 74, 598, y0 - 14);
      ctx.stroke();
      for (let i = 0; i < 13; i += 1) {
        const t = (i + 0.5) / 13;
        const bx = -6 + t * 604;
        const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + 74) + t * t * (y0 - 14);
        circle(ctx, bx, by + 7, 9, 'rgba(255,214,120,0.30)');
        circle(ctx, bx, by + 7, 4.2, '#ffe9a3');
      }
    }
  }
}

// ---- scene builders -----------------------------------------------------------------------
// Each builder lays out its props with a scene-seeded random for jitter and colour picks,
// so the picture is rich (35-85 props) yet identical every run. `spare` props are extra
// pieces the difference engine may add to the right panel only.

function builder(seed) {
  const rng = createRandom(seed);
  const props = [];
  const api = {
    rng,
    props,
    add(kind, x, y, s, c, c2, extra) {
      const prop = { kind, x, y, s, c, c2: c2 || '#f2c94c', label: '', flip: false, v: intRange(rng, 0, 11), ...(extra || {}) };
      props.push(prop);
      return prop;
    },
    row(kind, count, x0, x1, y, s, colours, accents, jitterY) {
      for (let i = 0; i < count; i += 1) {
        const x = count === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (count - 1);
        api.add(kind, x + range(rng, -7, 7), y + range(rng, -(jitterY || 5), jitterY || 5),
          s * range(rng, 0.88, 1.14), pick(rng, colours), pick(rng, accents));
      }
    },
  };
  return api;
}

const PEOPLE = ['#c94f4f', '#4f7dc9', '#57a773', '#e0a458', '#8e6cc8', '#d96c9e', '#4fb3a9'];
const HATS = ['#f2c94c', '#33304d', '#c94f4f', '#fdf6e3', '#57a773'];
const GREENS = ['#3e8e5a', '#57a773', '#2f7350', '#6cb87f'];
const COOL = ['#4f7dc9', '#4fb3a9', '#7fd4ff', '#8e6cc8', '#5b8e7d'];
const LANTERNS = ['#ff6b5e', '#f2a03d', '#f2c94c', '#ff8fa3', '#5ee0b8', '#7fd4ff'];

function harbourScene() {
  const b = builder(101);
  b.add('boat', 120, 268, 92, '#c94f4f', '#f2c94c');
  b.add('boat', 330, 248, 74, '#4f7dc9', '#fdf6e3', { flip: true });
  b.add('boat', 500, 286, 104, '#57a773', '#e07856');
  b.add('boat', 228, 306, 62, '#e0a458', '#4f7dc9');
  b.row('building', 5, 52, 548, 196, 118, ['#e8d8b8', '#d9b48f', '#c9d4e8', '#e5c1a7'], ['#8a5a44', '#5b6b8c']);
  b.row('lamp', 4, 70, 530, 352, 84, ['#ffe9a3'], ['#33304d']);
  b.row('person', 5, 96, 512, 386, 62, PEOPLE, HATS, 9);
  b.row('barrel', 4, 58, 548, 410, 46, ['#a9714f', '#8a5a44'], ['#5b3a29']);
  b.row('crate', 3, 170, 430, 422, 44, ['#b08a5e'], ['#7a5a3a']);
  b.add('sign', 296, 330, 58, '#2b4a6f', '#fdf6e3', { label: 'PIER 9' });
  b.add('cat', 452, 408, 40, '#e8913d', '#f2c94c');
  b.row('bird', 5, 70, 530, 74, 30, ['#fdf6e3', '#c9d4e8'], ['#8ea6c9'], 22);
  b.add('flag', 296, 150, 84, '#ff6b5e', '#fdf6e3');
  b.row('plant', 3, 150, 460, 420, 42, GREENS, ['#b5654d']);
  b.add('guitar', 392, 398, 58, '#c98a4b', '#f2c94c');
  b.add('teacup', 196, 404, 40, '#4f7dc9', '#f2c94c');
  return b.props;
}

function marketScene() {
  const b = builder(202);
  b.row('building', 4, 70, 530, 178, 132, ['#4a3a6b', '#5b4478', '#3d3468'], ['#2b1f4d']);
  b.add('stall', 118, 318, 104, '#ff6b5e', '#f2a03d', { label: 'NOODLES' });
  b.add('stall', 306, 306, 112, '#5ee0b8', '#ff8fa3', { label: 'FRUIT' });
  b.add('stall', 492, 320, 100, '#7fd4ff', '#f2c94c', { label: 'TEA' });
  b.row('lantern', 7, 56, 540, 150, 52, LANTERNS, ['#f2c94c'], 16);
  b.row('lantern', 6, 92, 508, 222, 42, LANTERNS, ['#f2c94c'], 12);
  b.row('person', 6, 72, 528, 402, 60, PEOPLE, HATS, 8);
  b.add('sign', 306, 392, 52, '#7a2e4d', '#ffe9a3', { label: 'OPEN' });
  b.add('cat', 196, 424, 36, '#4a4a5e', '#f2c94c', { flip: true });
  b.row('barrel', 3, 44, 556, 420, 42, ['#8a5a44'], ['#5b3a29']);
  b.row('crate', 2, 230, 400, 428, 40, ['#a87a52'], ['#6b4a2e']);
  b.add('balloon', 428, 262, 58, '#ff8fa3', '#c94f4f');
  b.add('plant', 40, 404, 46, '#57a773', '#b5654d');
  b.add('plant', 556, 404, 46, '#3e8e5a', '#8a5a44');
  b.add('teacup', 492, 402, 38, '#d96c9e', '#fdf6e3');
  return b.props;
}

function observatoryScene() {
  const b = builder(303);
  b.row('pine', 7, 40, 556, 300, 96, ['#1f3d33', '#26503f'], ['#2f7350'], 12);
  b.add('house', 150, 330, 118, '#e8dcc4', '#7a4f6b');
  b.add('telescope', 398, 322, 128, '#c9a227', '#5b3a29');
  b.add('telescope', 512, 366, 84, '#8ea6c9', '#33304d', { flip: true });
  b.row('lantern', 5, 80, 520, 404, 40, ['#f2c94c', '#ff8fa3'], ['#f2a03d'], 6);
  b.row('person', 3, 236, 340, 396, 58, PEOPLE, HATS, 6);
  b.add('sign', 150, 428, 46, '#2b3a6f', '#ffe9a3', { label: 'DOME 2' });
  b.add('cat', 470, 424, 36, '#e8e4da', '#c94f4f');
  b.add('tent', 66, 404, 76, '#4f7dc9', '#7fd4ff');
  b.add('barrel', 548, 420, 44, '#8a5a44', '#5b3a29', { label: '7' });
  b.row('mushroom', 4, 110, 500, 428, 36, ['#c94f4f', '#8e6cc8'], ['#fdf6e3'], 4);
  b.row('bird', 3, 120, 470, 92, 26, ['#8ea6c9'], ['#5b6b8c'], 18);
  b.add('flag', 300, 268, 76, '#8e6cc8', '#ffe9a3');
  b.add('teacup', 330, 424, 36, '#8e6cc8', '#ffe9a3');
  return b.props;
}

function gardenScene() {
  const b = builder(404);
  b.row('tree', 5, 56, 540, 238, 128, GREENS, ['#6cb87f', '#57a773'], 14);
  b.add('fountain', 296, 336, 116, '#b8c4d4', '#7fd4ff');
  b.row('plant', 8, 44, 552, 404, 48, GREENS, ['#b5654d', '#8a5a44', '#c94f4f'], 8);
  b.row('person', 4, 110, 492, 392, 58, PEOPLE, HATS, 8);
  b.add('bench', 116, 344, 78, '#8a5a44', '#a9714f');
  b.add('bench', 478, 344, 78, '#7a4f36', '#a9714f');
  b.row('bird', 4, 90, 510, 84, 30, COOL, ['#f2c94c'], 20);
  b.row('mushroom', 3, 150, 450, 430, 38, ['#d96c9e', '#c94f4f'], ['#fdf6e3'], 3);
  b.add('sign', 296, 424, 48, '#3e6b4f', '#fdf6e3', { label: 'ROSES' });
  b.add('cat', 392, 420, 38, '#8a8a9e', '#f2c94c');
  b.add('balloon', 196, 300, 54, '#f2c94c', '#e0a458');
  b.add('umbrella', 470, 300, 76, '#ff8fa3', '#c94f4f');
  b.row('lamp', 2, 60, 536, 356, 78, ['#ffe9a3'], ['#33304d']);
  b.add('guitar', 116, 402, 54, '#b56576', '#f2c94c');
  return b.props;
}

function platformScene() {
  const b = builder(505);
  b.row('building', 4, 76, 524, 168, 124, ['#c9b8a3', '#b8a58e', '#d4c4ae'], ['#6b5a4a']);
  b.add('train', 252, 292, 104, '#2e6b8e', '#f2c94c', { label: 'No. 42' });
  b.add('clock', 512, 238, 104, '#c94f4f', '#33304d', { v: 4 });
  b.add('sign', 104, 218, 62, '#33304d', '#fdf6e3', { label: 'TRACK 3' });
  b.row('person', 6, 64, 540, 402, 60, PEOPLE, HATS, 7);
  b.row('lamp', 3, 150, 450, 356, 80, ['#ffe9a3'], ['#33304d']);
  b.row('barrel', 3, 90, 520, 428, 42, ['#7a6a58'], ['#4a3f33']);
  b.row('crate', 3, 180, 440, 424, 42, ['#9a7a56'], ['#5b4630'], 3);
  b.add('cat', 420, 424, 36, '#e8913d', '#c94f4f');
  b.add('bench', 150, 352, 72, '#6b5a4a', '#8a7a66');
  b.row('bird', 4, 80, 520, 66, 28, ['#a8b4c4'], ['#6b7a8e'], 16);
  b.add('balloon', 356, 368, 50, '#7fd4ff', '#4f7dc9');
  b.add('plant', 556, 410, 44, '#57a773', '#8a5a44');
  b.add('guitar', 516, 398, 52, '#8a5a44', '#f2c94c');
  return b.props;
}

function libraryScene() {
  const b = builder(606);
  b.add('shelf', 104, 240, 210, '#5b3a29', '#7a4f36', { v: 1 });
  b.add('shelf', 296, 240, 210, '#5b3a29', '#7a4f36', { v: 4 });
  b.add('shelf', 488, 240, 210, '#5b3a29', '#7a4f36', { v: 7 });
  b.row('person', 3, 150, 450, 398, 62, PEOPLE, HATS, 6);
  b.add('lamp', 66, 380, 92, '#ffe9a3', '#33304d');
  b.add('lamp', 530, 380, 92, '#ffe9a3', '#33304d');
  b.row('lantern', 4, 120, 480, 84, 40, ['#f2c94c', '#ff8fa3', '#5ee0b8'], ['#f2a03d'], 8);
  b.add('cat', 296, 424, 40, '#3d3d52', '#f2c94c');
  b.add('sign', 296, 112, 54, '#5b3a29', '#ffe9a3', { label: 'QUIET' });
  b.add('clock', 512, 108, 72, '#8a5a2b', '#5b3a29', { v: 9 });
  b.add('plant', 196, 416, 48, '#3e8e5a', '#b5654d');
  b.add('plant', 404, 416, 48, '#57a773', '#8a5a44');
  b.add('bench', 296, 372, 84, '#7a4f36', '#a9714f');
  b.row('balloon', 2, 120, 476, 150, 44, ['#c94f4f', '#4f7dc9'], ['#f2c94c']);
  b.add('teacup', 238, 404, 38, '#57a773', '#fdf6e3');
  b.add('crate', 470, 424, 42, '#8a6a4a', '#5b4630', { label: 'A-Z' });
  return b.props;
}

function bakeryScene() {
  const b = builder(707);
  b.row('building', 3, 96, 500, 196, 150, ['#f0dfc2', '#e8cfae', '#f5e8d0'], ['#b5654d', '#8a5a44']);
  b.add('stall', 170, 330, 118, '#e07856', '#f2c94c', { label: 'BREAD' });
  b.add('stall', 428, 330, 118, '#b56576', '#ffe9a3', { label: 'CAKES' });
  b.add('cake', 296, 368, 92, '#f7c8d8', '#fdf6e3');
  b.row('person', 5, 84, 516, 408, 58, PEOPLE, HATS, 7);
  b.row('plant', 4, 52, 544, 420, 44, GREENS, ['#b5654d'], 5);
  b.add('sign', 296, 268, 56, '#8a4a2b', '#fdf6e3', { label: 'FRESH' });
  b.add('cat', 88, 424, 36, '#e8e4da', '#f2c94c', { flip: true });
  b.row('bird', 4, 90, 510, 76, 28, ['#e8b4c4', '#fdf6e3'], ['#c98aa0'], 18);
  b.add('balloon', 512, 262, 54, '#ff6b5e', '#c94f4f');
  b.row('barrel', 2, 250, 350, 428, 42, ['#a9714f'], ['#5b3a29']);
  b.add('umbrella', 296, 316, 70, '#f2c94c', '#e0a458');
  b.add('teacup', 170, 404, 40, '#ff8fa3', '#fdf6e3');
  b.add('crate', 428, 424, 44, '#b08a5e', '#7a5a3a', { label: '6' });
  return b.props;
}

function aquariumScene() {
  const b = builder(808);
  b.row('fish', 6, 70, 528, 150, 54, COOL, ['#f2c94c', '#ff8fa3'], 34);
  b.row('fish', 6, 60, 540, 262, 64, ['#f2a03d', '#ff8fa3', '#5ee0b8', '#7fd4ff'], ['#c94f4f', '#4f7dc9'], 36);
  b.row('fish', 5, 86, 514, 368, 50, ['#8e6cc8', '#4fb3a9', '#e5c15c'], ['#33304d', '#fdf6e3'], 26);
  b.row('plant', 6, 52, 544, 420, 58, ['#2f9e7d', '#57c785', '#1f7d6b'], ['#b5654d'], 6);
  b.row('mushroom', 3, 140, 460, 430, 40, ['#ff8fa3', '#d96c9e'], ['#fdf6e3'], 3);
  b.add('sign', 296, 66, 52, '#17304d', '#bfe9ff', { label: 'DEEP SEA' });
  b.add('cat', 520, 424, 34, '#4a4a5e', '#f2c94c');
  b.row('balloon', 3, 120, 480, 96, 36, ['#bfe9ff'], ['#7fd4ff'], 14);
  b.add('barrel', 66, 424, 46, '#5b7a8e', '#33304d', { label: 'KELP' });
  b.add('crate', 296, 428, 44, '#3d6b8e', '#17304d', { label: '12' });
  return b.props;
}

function cabinScene() {
  const b = builder(909);
  b.row('pine', 8, 36, 560, 268, 118, ['#2c5a44', '#35704f', '#26503f'], ['#3e8e5a'], 16);
  b.add('house', 210, 344, 128, '#a9714f', '#6b3f2a');
  b.add('tent', 446, 382, 92, '#e07856', '#c94f4f');
  b.add('snowman', 356, 386, 84, '#c94f4f', '#33304d');
  b.row('person', 3, 96, 300, 414, 56, PEOPLE, HATS, 6);
  b.row('lantern', 4, 90, 510, 322, 42, LANTERNS, ['#f2c94c'], 10);
  b.row('mushroom', 3, 120, 480, 432, 34, ['#c94f4f'], ['#fdf6e3'], 3);
  b.add('sign', 210, 434, 44, '#5b3a29', '#fdf6e3', { label: 'CABIN 5' });
  b.add('cat', 496, 428, 36, '#e8913d', '#c94f4f');
  b.row('barrel', 3, 60, 540, 430, 42, ['#8a5a44'], ['#5b3a29']);
  b.row('bird', 3, 110, 480, 80, 28, ['#c94f4f', '#e8e4da'], ['#8a2e2e'], 16);
  b.add('flag', 120, 300, 70, '#57a773', '#fdf6e3');
  b.add('crate', 330, 428, 42, '#a87a52', '#6b4a2e');
  b.add('teacup', 446, 428, 34, '#c94f4f', '#fdf6e3');
  return b.props;
}

function festivalScene() {
  const b = builder(1010);
  b.row('building', 4, 72, 524, 204, 118, ['#3d2c5e', '#4a3468', '#352a56'], ['#241a3d']);
  b.row('lantern', 8, 44, 552, 138, 58, LANTERNS, ['#f2c94c'], 18);
  b.row('lantern', 7, 76, 520, 222, 48, LANTERNS, ['#ffe9a3'], 14);
  b.add('stall', 120, 342, 102, '#c94f4f', '#f2c94c', { label: 'DUMPLINGS' });
  b.add('stall', 478, 342, 102, '#8e6cc8', '#ff8fa3', { label: 'LANTERNS' });
  b.add('fountain', 296, 368, 100, '#8e9cc4', '#7fd4ff');
  b.row('person', 6, 70, 530, 416, 56, PEOPLE, HATS, 6);
  b.add('sign', 296, 292, 54, '#7a2e2e', '#ffe9a3', { label: 'FESTIVAL' });
  b.add('cat', 206, 428, 36, '#e8e4da', '#c94f4f');
  b.add('balloon', 392, 300, 56, '#5ee0b8', '#2f9e7d');
  b.row('plant', 3, 160, 440, 428, 42, GREENS, ['#b5654d']);
  b.add('guitar', 70, 404, 52, '#e0a458', '#c94f4f');
  b.add('crate', 530, 428, 42, '#8a6a4a', '#5b4630', { label: '9' });
  return b.props;
}

function clockmakerScene() {
  const b = builder(1111);
  b.add('shelf', 110, 226, 190, '#4a3226', '#6b4632', { v: 2 });
  b.add('shelf', 486, 226, 190, '#4a3226', '#6b4632', { v: 9 });
  b.add('clock', 296, 196, 150, '#c9a227', '#5b3a29', { v: 6 });
  b.add('clock', 196, 330, 76, '#8a5a2b', '#33304d', { v: 11 });
  b.add('clock', 404, 330, 76, '#5b6b8c', '#33304d', { v: 2 });
  b.row('person', 2, 250, 350, 406, 60, PEOPLE, HATS, 4);
  b.add('lamp', 70, 388, 88, '#ffe9a3', '#33304d');
  b.add('lamp', 526, 388, 88, '#ffe9a3', '#33304d');
  b.row('lantern', 3, 170, 430, 80, 38, ['#f2c94c', '#ff8fa3'], ['#f2a03d'], 6);
  b.add('cat', 296, 428, 38, '#e8913d', '#f2c94c');
  b.add('sign', 296, 96, 52, '#4a3226', '#ffe9a3', { label: 'TICK TOCK' });
  b.add('plant', 150, 420, 46, '#3e8e5a', '#b5654d');
  b.add('plant', 450, 420, 46, '#57a773', '#8a5a44');
  b.add('bench', 296, 372, 88, '#6b4632', '#8a5a44');
  b.row('barrel', 2, 96, 500, 428, 42, ['#7a5a44'], ['#4a3226']);
  b.add('teacup', 356, 424, 36, '#c9a227', '#5b3a29');
  b.add('crate', 120, 428, 42, '#8a6a4a', '#5b4630', { label: '60' });
  return b.props;
}

function lighthouseScene() {
  const b = builder(1212);
  b.add('lighthouse', 128, 268, 216, '#fdf6e3', '#c94f4f');
  b.add('house', 300, 356, 96, '#e8dcc4', '#4f7dc9');
  b.add('windmill', 486, 316, 150, '#e5d9c0', '#8a5a44');
  b.add('boat', 356, 262, 70, '#c94f4f', '#fdf6e3');
  b.add('boat', 520, 236, 54, '#4f7dc9', '#f2c94c', { flip: true });
  b.row('pine', 4, 220, 560, 330, 84, ['#2c5a44', '#35704f'], ['#3e8e5a'], 10);
  b.row('person', 4, 120, 500, 416, 56, PEOPLE, HATS, 6);
  b.row('lamp', 3, 190, 420, 384, 76, ['#ffe9a3'], ['#33304d']);
  b.row('crate', 3, 90, 520, 428, 42, ['#a87a52'], ['#6b4a2e'], 3);
  b.add('sign', 300, 432, 46, '#2b4a6f', '#fdf6e3', { label: 'COVE' });
  b.add('cat', 64, 424, 38, '#4a4a5e', '#f2c94c');
  b.row('bird', 5, 70, 530, 70, 30, ['#fdf6e3'], ['#8ea6c9'], 20);
  b.row('barrel', 3, 150, 540, 430, 42, ['#8a5a44'], ['#5b3a29']);
  b.add('flag', 412, 352, 72, '#f2c94c', '#c94f4f');
  b.add('guitar', 214, 404, 52, '#c98a4b', '#4f7dc9');
  return b.props;
}

/**
 * The twelve scenes in story order. Backdrop flags (water, rails, floorboards, flowers,
 * bubbles, bunting, stringLights) dress the ground and sky per scene.
 */
export const SCENES = [
  { name: 'Harbour at Dawn', seed: 101, sky: ['#ffd9a0', '#ffb3a0'], horizon: 300, ground: '#3e7ca8', far: 'hills', farColour: '#c98a7a', celestial: 'sun', cx: 486, cy: 84, water: true, clouds: 3, build: harbourScene },
  { name: 'Night Market', seed: 202, sky: ['#241a4d', '#4a2c6b'], horizon: 330, ground: '#3a2c56', far: 'skyline', farColour: '#2b1f4d', celestial: 'moon', cx: 516, cy: 62, stars: true, stringLights: true, speckle: 'rgba(255,233,163,0.14)', build: marketScene },
  { name: 'The Observatory', seed: 303, sky: ['#141b3d', '#2c3a6b'], horizon: 318, ground: '#24382e', far: 'pines', farColour: '#182b26', celestial: 'moon', cx: 92, cy: 70, stars: true, speckle: 'rgba(255,255,255,0.10)', build: observatoryScene },
  { name: 'Botanical Garden', seed: 404, sky: ['#a8e0f0', '#e8f7e0'], horizon: 300, ground: '#7cb86b', far: 'hills', farColour: '#5a9e63', celestial: 'sun', cx: 84, cy: 72, clouds: 4, path: '#e8dcc0', flowers: true, speckle: 'rgba(255,255,255,0.35)', build: gardenScene },
  { name: 'Train Platform', seed: 505, sky: ['#f7c98b', '#f2a56b'], horizon: 322, ground: '#8a7a6b', far: 'skyline', farColour: '#a87a5e', celestial: 'sun', cx: 540, cy: 66, clouds: 2, rails: true, speckle: 'rgba(0,0,0,0.16)', build: platformScene },
  { name: 'The Old Library', seed: 606, sky: ['#6b4a36', '#8a6548'], horizon: 352, ground: '#5b3a29', far: 'arches', farColour: '#4a3226', floorboards: true, speckle: 'rgba(255,233,163,0.10)', build: libraryScene },
  { name: 'Bakery Window', seed: 707, sky: ['#ffe3c2', '#ffd1dc'], horizon: 318, ground: '#c9a189', far: 'skyline', farColour: '#d9a08e', celestial: 'sun', cx: 70, cy: 64, clouds: 3, speckle: 'rgba(255,255,255,0.30)', build: bakeryScene },
  { name: 'Aquarium Hall', seed: 808, sky: ['#0d3a5e', '#14608e'], horizon: 404, ground: '#0a2c46', far: 'none', farColour: '#0a2c46', bubbles: true, speckle: 'rgba(190,235,255,0.20)', build: aquariumScene },
  { name: 'Mountain Cabin', seed: 909, sky: ['#b8d8f0', '#e8f2fa'], horizon: 306, ground: '#eef4fa', far: 'pines', farColour: '#7a9e8e', celestial: 'sun', cx: 520, cy: 70, clouds: 3, speckle: 'rgba(120,160,200,0.25)', build: cabinScene },
  { name: 'Lantern Festival', seed: 1010, sky: ['#2c1a52', '#5e2c6b'], horizon: 332, ground: '#3d2c5e', far: 'skyline', farColour: '#241840', celestial: 'moon', cx: 66, cy: 58, stars: true, bunting: true, speckle: 'rgba(255,214,120,0.16)', build: festivalScene },
  { name: 'Clockmaker Workshop', seed: 1111, sky: ['#57402e', '#7a5c40'], horizon: 356, ground: '#4a3526', far: 'arches', farColour: '#3d2c20', floorboards: true, speckle: 'rgba(255,233,163,0.10)', build: clockmakerScene },
  { name: 'Lighthouse Cove', seed: 1212, sky: ['#f2a56b', '#c96b8e'], horizon: 292, ground: '#4a6b8e', far: 'hills', farColour: '#7a4a6b', celestial: 'sun', cx: 300, cy: 96, water: true, clouds: 2, cloudColour: 'rgba(255,220,220,0.8)', build: lighthouseScene },
];

/** Build a scene's prop list fresh (callers may mutate the copy they are given). */
export function buildSceneProps(index) {
  return SCENES[index].build();
}

/** Spare props the difference engine may add to the right panel of any scene. */
export function spareProps(sceneIndex) {
  const b = builder(9000 + sceneIndex * 37);
  b.add('cat', 70, 150, 38, '#e8913d', '#f2c94c');
  b.add('balloon', 520, 120, 56, '#ff6b5e', '#c94f4f');
  b.add('bird', 300, 64, 34, '#f2c94c', '#e0a458');
  b.add('plant', 548, 150, 46, '#57a773', '#b5654d');
  b.add('lantern', 52, 250, 48, '#5ee0b8', '#f2c94c');
  b.add('pumpkin', 540, 400, 52, '#e8762d', '#4d7c4d');
  b.add('mushroom', 64, 404, 42, '#c94f4f', '#fdf6e3');
  b.add('teacup', 528, 300, 40, '#4f7dc9', '#f2c94c');
  return b.props;
}
