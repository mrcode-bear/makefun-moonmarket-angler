// Moonmarket Angler — all art is drawn in code on a 2D canvas.
// Layered dusk canal: gradient sky, moon, far hills, market stalls with
// string lanterns, the angler's little boat, reeds, reflective water and
// fish painted per species (body, belly, fins, pattern) at any size.

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(18,20,42,0.88)', stroke = 'rgba(240,199,120,0.55)') {
  roundedRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function label(ctx, text, x, y, { size = 20, color = '#f6ecd8', align = 'left', weight = 700, font = 'Georgia, serif' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,10,28,0.55)';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Deterministic pseudo-random from a seed, so screenshot scenes are stable.
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawSky(ctx, W, horizon, spot, dayT, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, spot.sky[0]);
  grad.addColorStop(0.55, spot.sky[1]);
  grad.addColorStop(1, spot.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Stars fade in as the evening deepens.
  const rand = seededRandom(77);
  ctx.save();
  for (let i = 0; i < 130; i++) {
    const x = rand() * W;
    const y = rand() * horizon * 0.62;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.globalAlpha = (0.25 + dayT * 0.75) * tw;
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.arc(x, y, rand() * 1.6 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The moon climbs and brightens across the evening.
  const moonX = W * (0.78 + dayT * 0.06);
  const moonY = horizon * (0.52 - dayT * 0.3);
  const glow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
  glow.addColorStop(0, 'rgba(255,244,200,0.55)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(moonX - 140, moonY - 140, 280, 280);
  ctx.fillStyle = '#fdf3d0';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,192,140,0.5)';
  for (const [dx, dy, r] of [[-11, -6, 7], [9, 10, 5], [13, -13, 4], [-4, 15, 4]]) {
    ctx.beginPath();
    ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return { moonX, moonY };
}

export function drawHills(ctx, W, horizon, spotId) {
  // Two silhouette ridges; the Sunken Arch spot swaps stalls for a drowned gate.
  ctx.fillStyle = 'rgba(38,34,72,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const ridge = [[0, 0.78], [0.14, 0.62], [0.3, 0.74], [0.46, 0.58], [0.62, 0.72], [0.8, 0.6], [1, 0.76]];
  for (const [fx, fy] of ridge) ctx.lineTo(fx * W, fy * horizon);
  ctx.lineTo(W, horizon);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(24,22,52,0.95)';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  const near = [[0, 0.9], [0.18, 0.8], [0.38, 0.88], [0.58, 0.79], [0.78, 0.87], [1, 0.82]];
  for (const [fx, fy] of near) ctx.lineTo(fx * W, fy * horizon);
  ctx.lineTo(W, horizon);
  ctx.closePath();
  ctx.fill();

  if (spotId === 'sunken-arch') {
    // The drowned gate: two pillars and a broken arch rising from the water.
    ctx.fillStyle = '#191736';
    ctx.fillRect(W * 0.66, horizon - 150, 34, 170);
    ctx.fillRect(W * 0.86, horizon - 128, 34, 148);
    ctx.beginPath();
    ctx.arc(W * 0.775, horizon - 128, W * 0.115, Math.PI, 0);
    ctx.lineTo(W * 0.775 + W * 0.082, horizon - 128);
    ctx.arc(W * 0.775, horizon - 128, W * 0.082, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(240,199,120,0.9)';
    ctx.beginPath();
    ctx.arc(W * 0.775, horizon - 196, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMarketStalls(ctx, horizon, time) {
  // Silhouetted stalls along the left bank with awnings and string lanterns.
  const stalls = [
    { x: 18, w: 150, h: 92, awning: '#a8483e' },
    { x: 178, w: 128, h: 78, awning: '#3e7a72' },
    { x: 316, w: 104, h: 66, awning: '#b8842e' },
  ];
  for (const s of stalls) {
    const top = horizon - s.h;
    ctx.fillStyle = '#1b1838';
    ctx.fillRect(s.x, top + 18, s.w, s.h - 18);
    ctx.fillStyle = 'rgba(255,190,100,0.92)';
    ctx.fillRect(s.x + 12, top + 34, s.w - 24, s.h - 52);
    ctx.fillStyle = 'rgba(90,45,20,0.85)';
    for (let i = 0; i < 4; i++) ctx.fillRect(s.x + 18 + i * (s.w / 4), top + 44, 14, 16);
    // Striped awning.
    ctx.beginPath();
    ctx.moveTo(s.x - 8, top + 22);
    ctx.lineTo(s.x + s.w / 2, top - 8);
    ctx.lineTo(s.x + s.w + 8, top + 22);
    ctx.closePath();
    ctx.fillStyle = s.awning;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,240,210,0.35)';
    for (let i = 0; i < 6; i += 2) ctx.fillRect(s.x - 8 + i * (s.w / 6), top - 10, s.w / 12, 40);
    ctx.restore();
  }
  // String lanterns sagging between poles.
  drawLanternString(ctx, 30, horizon - 150, 470, horizon - 128, 9, time);
  drawLanternString(ctx, 470, horizon - 128, 900, horizon - 142, 8, time + 2);
}

export function drawLanternString(ctx, x1, y1, x2, y2, count, time) {
  ctx.strokeStyle = 'rgba(20,16,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 46, x2, y2);
  ctx.stroke();
  const colors = ['#ffb347', '#ff7a59', '#ffd97a', '#7fd4c1', '#ff9ec6'];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 46) + t * t * y2;
    const sway = Math.sin(time * 1.4 + i * 1.3) * 3;
    drawLantern(ctx, x + sway, y + 12, 9, colors[i % colors.length], 0.85 + 0.15 * Math.sin(time * 3 + i));
  }
}

export function drawLantern(ctx, x, y, r, color, glowAlpha = 0.9) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 4.2);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.save();
  ctx.globalAlpha = 0.32 * glowAlpha;
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4.2, y - r * 4.2, r * 8.4, r * 8.4);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.55)';
  ctx.lineWidth = 1.2;
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(r * 0.82 * (1 - Math.abs(f))), r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a3418';
  ctx.fillRect(x - r * 0.4, y - r - 3, r * 0.8, 4);
  ctx.fillRect(x - r * 0.4, y + r - 1, r * 0.8, 4);
}

export function drawWater(ctx, W, H, horizon, spot, time, moonX) {
  const grad = ctx.createLinearGradient(0, horizon, 0, H);
  grad.addColorStop(0, spot.water[0]);
  grad.addColorStop(1, spot.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, W, H - horizon);

  // Moon glitter path.
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const y = horizon + 8 + i * ((H - horizon - 16) / 46);
    const spread = 14 + i * 2.6;
    const wob = Math.sin(time * 2.2 + i * 1.9) * spread * 0.5;
    const len = 12 + (i % 5) * 9 + Math.sin(time * 3 + i) * 5;
    ctx.globalAlpha = 0.34 - i * 0.005;
    ctx.fillStyle = '#ffe9b0';
    roundedRect(ctx, moonX + wob - len / 2, y, len, 3, 2);
    ctx.fill();
  }
  ctx.restore();

  // Lantern reflections on the left, warm and broken.
  ctx.save();
  const rand = seededRandom(31);
  for (let i = 0; i < 60; i++) {
    const x = rand() * 480;
    const y = horizon + 6 + rand() * (H - horizon - 20);
    const len = 8 + rand() * 30;
    ctx.globalAlpha = 0.1 + rand() * 0.2;
    ctx.fillStyle = ['#ffb347', '#ff7a59', '#ffd97a'][i % 3];
    roundedRect(ctx, x + Math.sin(time * 2.6 + i) * 4, y, len, 2.6, 2);
    ctx.fill();
  }
  ctx.restore();

  // Slow surface ripples.
  ctx.save();
  ctx.strokeStyle = 'rgba(190,225,245,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = horizon + 18 + i * ((H - horizon) / 14);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x * 0.02 + time * 1.6 + i * 2.1) * 2.4;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawReeds(ctx, W, H, horizon, time, spotId) {
  const rand = seededRandom(spotId === 'reed-bend' ? 55 : 19);
  const clusters = spotId === 'reed-bend' ? 26 : 15;
  for (let c = 0; c < clusters; c++) {
    const baseX = rand() * W;
    if (baseX > 430 && baseX < 700) continue; // keep the boat's water clear
    const baseY = horizon + 26 + rand() * (H - horizon - 60);
    const scale = 0.5 + (baseY - horizon) / (H - horizon);
    const blades = 5 + Math.floor(rand() * 5);
    for (let b = 0; b < blades; b++) {
      const x = baseX + (rand() - 0.5) * 46;
      const h = (46 + rand() * 70) * scale;
      const sway = Math.sin(time * 1.3 + x * 0.05 + b) * 7 * scale;
      ctx.strokeStyle = b % 3 === 0 ? 'rgba(90,140,90,0.9)' : 'rgba(52,96,66,0.9)';
      ctx.lineWidth = 3.4 * scale;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
      ctx.stroke();
      if (rand() > 0.72) {
        ctx.fillStyle = '#6e4a26';
        ctx.beginPath();
        ctx.ellipse(x + sway, baseY - h - 6 * scale, 4 * scale, 11 * scale, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// The angler in a small lantern boat. Returns the rod tip position so the
// engine can hang the line from it. rodAngle/power bend the rod while casting;
// strain bends it double while a fish is on.
export function drawBoatAndAngler(ctx, x, waterY, time, rodAngle, bend) {
  const bob = Math.sin(time * 1.5) * 3;
  const y = waterY + bob;
  ctx.save();
  ctx.translate(x, y);

  // Reflection smear under the hull.
  ctx.fillStyle = 'rgba(255,180,90,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 34, 120, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hull.
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.moveTo(-118, 0);
  ctx.lineTo(122, 0);
  ctx.lineTo(88, 34);
  ctx.quadraticCurveTo(0, 48, -84, 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(-118, -7, 240, 10);
  ctx.strokeStyle = 'rgba(40,22,10,0.6)';
  ctx.lineWidth = 2;
  for (const px of [-70, -25, 25, 70]) {
    ctx.beginPath();
    ctx.moveTo(px, 2);
    ctx.lineTo(px * 0.82, 34);
    ctx.stroke();
  }
  // Crates and a bucket of tonight's catch.
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-102, -30, 40, 24);
  ctx.strokeStyle = '#5a3d20';
  ctx.strokeRect(-102, -30, 40, 24);
  ctx.fillStyle = '#3e6e7e';
  ctx.beginPath();
  ctx.moveTo(66, -6);
  ctx.lineTo(96, -6);
  ctx.lineTo(91, -30);
  ctx.lineTo(71, -30);
  ctx.closePath();
  ctx.fill();

  // Lantern pole at the stern.
  ctx.strokeStyle = '#3a2818';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-108, -4);
  ctx.quadraticCurveTo(-118, -78, -96, -104);
  ctx.stroke();
  drawLantern(ctx, -94, -92 + Math.sin(time * 1.8) * 2, 13, '#ffb347');

  // The angler: coat, scarf, hat, arm to the rod grip.
  const hipX = 6, hipY = -14;
  ctx.strokeStyle = '#2e3a5e';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(hipX + 26, -8); ctx.stroke(); // leg
  ctx.fillStyle = '#c65a3a'; // coat
  ctx.beginPath();
  ctx.moveTo(hipX - 16, hipY + 4);
  ctx.quadraticCurveTo(hipX - 20, -58, hipX + 2, -72);
  ctx.quadraticCurveTo(hipX + 24, -66, hipX + 22, hipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b08a'; // head
  ctx.beginPath();
  ctx.arc(hipX + 4, -86, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c778'; // straw hat
  ctx.beginPath();
  ctx.ellipse(hipX + 4, -96, 26, 7, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hipX + 4, -101, 14, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2e7a72'; // scarf
  ctx.fillRect(hipX - 8, -76, 26, 9);
  ctx.beginPath();
  ctx.moveTo(hipX - 6, -68);
  ctx.quadraticCurveTo(hipX - 22, -48 + Math.sin(time * 2.4) * 3, hipX - 14, -34);
  ctx.lineTo(hipX - 2, -40);
  ctx.closePath();
  ctx.fill();

  // Rod: a tapered curve from the hands, bent by `bend` (0..1).
  const gripX = hipX + 30, gripY = -56;
  ctx.strokeStyle = '#c65a3a';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(hipX + 12, -60);
  ctx.lineTo(gripX, gripY);
  ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(gripX, gripY, 6, 0, Math.PI * 2);
  ctx.fill();

  const rodLen = 218;
  const tipX = gripX + Math.cos(rodAngle) * rodLen;
  const tipY = gripY + Math.sin(rodAngle) * rodLen + bend * 64;
  const midX = gripX + Math.cos(rodAngle) * rodLen * 0.55;
  const midY = gripY + Math.sin(rodAngle) * rodLen * 0.55 + bend * 20;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gripX - Math.cos(rodAngle) * 26, gripY - Math.sin(rodAngle) * 26);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,210,150,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#2e2e3e';
  ctx.beginPath();
  ctx.arc(gripX + 4, gripY + 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a13b';
  ctx.beginPath();
  ctx.arc(gripX + 4, gripY + 12, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return { tipX: x + tipX, tipY: y + tipY, gripX: x + gripX, gripY: y + gripY };
}

// Paint one fish facing left or right. `size` is body length in px; wiggle
// animates the tail. Patterns: plain, stripes, bands, scales, whiskers,
// patches, ribbon, spots, bell (jellyfish), plates, comet, ledger.
export function drawFish(ctx, species, x, y, size, facing = 1, wiggle = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.globalAlpha = alpha;
  const L = size;
  const H = species.pattern === 'ribbon' ? L * 0.2 : species.pattern === 'bell' ? L * 0.62 : L * 0.42;
  const tailSwing = Math.sin(wiggle) * L * 0.09;

  if (species.pattern === 'bell') {
    // Moon Jellyfish: a glowing bell with drifting tentacles.
    const glow = ctx.createRadialGradient(0, -H * 0.2, 2, 0, 0, L * 0.75);
    glow.addColorStop(0, 'rgba(200,230,255,0.8)');
    glow.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-L * 0.8, -L * 0.8, L * 1.6, L * 1.6);
    ctx.fillStyle = species.body;
    ctx.beginPath();
    ctx.arc(0, 0, L * 0.42, Math.PI, 0);
    ctx.quadraticCurveTo(L * 0.2, H * 0.32, 0, H * 0.22);
    ctx.quadraticCurveTo(-L * 0.2, H * 0.32, -L * 0.42, 0);
    ctx.fill();
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = Math.max(2, L * 0.035);
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * L * 0.1, H * 0.18);
      ctx.quadraticCurveTo(i * L * 0.13 + tailSwing, H * 0.7, i * L * 0.08 - tailSwing, H * 1.25);
      ctx.stroke();
    }
    ctx.fillStyle = '#22405e';
    ctx.beginPath(); ctx.arc(-L * 0.14, -H * 0.18, L * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(L * 0.14, -H * 0.18, L * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  // Tail fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.34, 0);
  ctx.quadraticCurveTo(L * 0.52, -H * 0.62 + tailSwing, L * 0.58, -H * 0.72 + tailSwing);
  ctx.quadraticCurveTo(L * 0.5, tailSwing * 0.6, L * 0.58, H * 0.72 + tailSwing);
  ctx.quadraticCurveTo(L * 0.52, H * 0.62 + tailSwing, L * 0.34, 0);
  ctx.fill();
  if (species.pattern === 'comet') {
    ctx.fillStyle = 'rgba(240,178,62,0.55)';
    ctx.beginPath();
    ctx.moveTo(L * 0.4, 0);
    ctx.lineTo(L * 0.95, -H * 0.3 + tailSwing);
    ctx.lineTo(L * 0.95, H * 0.3 + tailSwing);
    ctx.closePath();
    ctx.fill();
  }

  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(0.62, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.28, -H * 0.58, L * 0.08, -H * 0.5);
  ctx.quadraticCurveTo(L * 0.36, -H * 0.34, L * 0.42, 0);
  ctx.quadraticCurveTo(L * 0.36, H * 0.34, L * 0.08, H * 0.5);
  ctx.quadraticCurveTo(-L * 0.28, H * 0.58, -L * 0.5, 0);
  ctx.fill();

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip();
  if (species.pattern === 'stripes' || species.pattern === 'bands') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = alpha * 0.65;
    const n = species.pattern === 'bands' ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const bx = -L * 0.3 + i * (L * 0.72 / n);
      ctx.save();
      ctx.translate(bx, 0);
      ctx.rotate(0.24);
      ctx.fillRect(-L * 0.035, -H * 0.65, L * 0.07, H * 1.3);
      ctx.restore();
    }
  } else if (species.pattern === 'spots' || species.pattern === 'scales') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = alpha * 0.55;
    const rand = seededRandom(species.id.length * 131 + 7);
    for (let i = 0; i < 26; i++) {
      const sx = -L * 0.42 + rand() * L * 0.8;
      const sy = (rand() - 0.5) * H * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, L * (species.pattern === 'scales' ? 0.055 : 0.032), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = alpha * 0.9;
    for (const [px, py, pr] of [[-0.24, -0.16, 0.17], [0.08, 0.14, 0.2], [0.3, -0.2, 0.13]]) {
      ctx.beginPath();
      ctx.ellipse(px * L, py * H * 2, pr * L, pr * L * 0.72, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // The lantern glow it carries.
    const glow = ctx.createRadialGradient(-L * 0.1, 0, 2, -L * 0.1, 0, L * 0.7);
    glow.addColorStop(0, 'rgba(255,190,90,0.5)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-L * 0.8, -L * 0.7, L * 1.6, L * 1.4);
  } else if (species.pattern === 'plates' || species.pattern === 'ledger') {
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = Math.max(2, L * 0.03);
    ctx.globalAlpha = alpha * 0.8;
    for (let i = 0; i < 5; i++) {
      const bx = -L * 0.26 + i * L * 0.15;
      ctx.beginPath();
      ctx.moveTo(bx, -H * 0.52);
      ctx.quadraticCurveTo(bx + L * 0.05, 0, bx, H * 0.52);
      ctx.stroke();
    }
    if (species.pattern === 'ledger') {
      ctx.strokeStyle = 'rgba(192,57,43,0.85)';
      ctx.beginPath();
      ctx.moveTo(-L * 0.44, -H * 0.3);
      ctx.lineTo(L * 0.38, -H * 0.3);
      ctx.stroke();
    }
  } else if (species.pattern === 'ribbon') {
    ctx.fillStyle = 'rgba(255,220,255,0.35)';
    ctx.fillRect(-L * 0.5, -H * 0.16, L, H * 0.32);
  }
  ctx.restore();

  // Dorsal and pectoral fins.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.08, -H * 0.48);
  ctx.quadraticCurveTo(L * 0.1, -H * 0.95, L * 0.3, -H * 0.4);
  ctx.quadraticCurveTo(L * 0.1, -H * 0.34, -L * 0.08, -H * 0.48);
  ctx.fill();
  ctx.save();
  ctx.translate(-L * 0.16, H * 0.18);
  ctx.rotate(0.7 + Math.sin(wiggle * 1.4) * 0.25);
  ctx.beginPath();
  ctx.ellipse(L * 0.09, 0, L * 0.11, H * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill, eye, mouth.
  ctx.strokeStyle = 'rgba(20,24,40,0.35)';
  ctx.lineWidth = Math.max(1.6, L * 0.02);
  ctx.beginPath();
  ctx.arc(-L * 0.2, 0, H * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-L * 0.36, -H * 0.14, L * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#18202e';
  ctx.beginPath();
  ctx.arc(-L * 0.375, -H * 0.14, L * 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,40,0.55)';
  ctx.beginPath();
  ctx.arc(-L * 0.47, H * 0.08, L * 0.05, 0.4, 2.2);
  ctx.stroke();

  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = species.belly;
    ctx.lineWidth = Math.max(1.6, L * 0.018);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.48, H * 0.1 * s);
      ctx.quadraticCurveTo(-L * 0.66, H * 0.34 * s, -L * 0.78, H * 0.2 * s + tailSwing * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// An underwater shadow: the same fish, dark and translucent, so the player
// reads size and depth before committing to a cast.
export function drawFishShadow(ctx, species, x, y, size, facing, wiggle, depthAlpha) {
  ctx.save();
  ctx.globalAlpha = depthAlpha;
  drawFish(ctx, { ...species, body: '#0d2c44', belly: '#0d2c44', fin: '#0a2438', pattern: 'plain' }, x, y, size, facing, wiggle, 1);
  ctx.restore();
}

export function drawBobber(ctx, x, y, dip = 0) {
  ctx.save();
  ctx.translate(x, y + dip);
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-1.6, -20, 3.2, 13);
  ctx.fillStyle = '#f0b23e';
  ctx.beginPath();
  ctx.arc(0, -21, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCoin(ctx, x, y, r, spin = 0) {
  const squash = Math.abs(Math.cos(spin)) * 0.75 + 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(squash, 1);
  ctx.fillStyle = '#f0b23e';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a87a1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#a87a1e';
  ctx.font = `700 ${r * 1.15}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◍', 0, 1);
  ctx.restore();
}

export function drawStars(ctx, x, y, count, size = 11, color = '#f0b23e') {
  for (let i = 0; i < 5; i++) {
    const sx = x + i * (size * 2 + 4);
    ctx.save();
    ctx.translate(sx, y);
    ctx.fillStyle = i < count ? color : 'rgba(200,205,220,0.35)';
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? size : size * 0.45;
      const a = -Math.PI / 2 + p * Math.PI / 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
