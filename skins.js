/* Block skins and line-clear effects. Must load after theme.js. */
(() => {
  const candy = drawCell; // the look from theme.js

  // Small drawing helpers used by the skins
  const fill = (ctx, color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const dot = (ctx, color, x, y, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // points are fractions of the block size
  const line = (ctx, color, width, x, y, s, points) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s));
    ctx.stroke();
  };

  // To add a skin, add one entry here: (ctx, x, y, size, color) => { draw one block }
  // thin border in the piece color, so pieces stay easy to tell apart
  const edge = (ctx, color, x, y, s) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
  };

  const skins = {
    Candy: null,
    Bubble: (ctx, x, y, s, color) => {
      const pill = (px, py, w, h, r) => {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px, py, w, h, r);
        else ctx.rect(px, py, w, h);
        ctx.fill();
      };
      ctx.fillStyle = color; // puffy square body
      pill(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.3);
      // soft light in the middle, darker toward the edges
      const puff = ctx.createRadialGradient(x + s * 0.4, y + s * 0.35, 0, x + s / 2, y + s / 2, s * 0.7);
      puff.addColorStop(0, 'rgba(255,255,255,0.55)');
      puff.addColorStop(0.5, 'rgba(255,255,255,0)');
      puff.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = puff;
      pill(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.3);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; // shine
      pill(x + s * 0.18, y + s * 0.13, s * 0.38, s * 0.2, s * 0.1);
      pill(x + s * 0.64, y + s * 0.14, s * 0.13, s * 0.13, s * 0.065);
    },
    Gem: (ctx, x, y, s, color) => {
      const poly = (pts, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s));
        ctx.fill();
      };
      poly([[0, 0], [1, 0], [1, 1], [0, 1]], color);
      poly([[0, 0], [1, 0], [0.75, 0.25], [0.25, 0.25]], 'rgba(255,255,255,0.6)');
      poly([[0, 0], [0.25, 0.25], [0.25, 0.75], [0, 1]], 'rgba(255,255,255,0.3)');
      poly([[1, 0], [1, 1], [0.75, 0.75], [0.75, 0.25]], 'rgba(0,0,0,0.25)');
      poly([[0, 1], [0.25, 0.75], [0.75, 0.75], [1, 1]], 'rgba(0,0,0,0.45)');
    },
    Wood: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.fillStyle = 'rgba(120,70,20,0.4)'; // warm wood tint
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.strokeStyle = 'rgba(60,30,5,0.6)'; // grain
      ctx.lineWidth = 1;
      [0.25, 0.55, 0.8].forEach(t => {
        ctx.beginPath();
        ctx.moveTo(x + 1, y + s * t);
        ctx.quadraticCurveTo(x + s / 2, y + s * (t - 0.15), x + s - 1, y + s * t);
        ctx.stroke();
      });
    },
    Galaxy: (ctx, x, y, s, color) => {
      ctx.fillStyle = '#140f33';
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.strokeStyle = color; // border keeps pieces easy to tell apart
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
      ctx.fillStyle = '#fff';
      [[0.3, 0.35, 0.09], [0.68, 0.55, 0.06], [0.42, 0.72, 0.045]].forEach(([a, b, r]) => {
        ctx.beginPath();
        ctx.arc(x + a * s, y + b * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    Ice: (ctx, x, y, s, color) => {
      fill(ctx, color, x, y, s, s);
      fill(ctx, 'rgba(225,248,255,0.55)', x, y, s, s);
      line(ctx, '#fff', 2, x, y, s, [[0.08, 0.92], [0.08, 0.08], [0.92, 0.08]]);
      line(ctx, 'rgba(30,80,130,0.55)', 1, x, y, s, [[0.3, 0.9], [0.5, 0.6], [0.45, 0.45], [0.75, 0.2]]);
      line(ctx, 'rgba(30,80,130,0.55)', 1, x, y, s, [[0.5, 0.6], [0.8, 0.7]]);
    },
    Lava: (ctx, x, y, s, color) => {
      fill(ctx, '#2b1a17', x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      line(ctx, color, 2, x, y, s, [[0.1, 0.25], [0.4, 0.45], [0.35, 0.7], [0.55, 0.9]]);
      line(ctx, color, 2, x, y, s, [[0.4, 0.45], [0.65, 0.35], [0.9, 0.55]]);
      line(ctx, color, 2, x, y, s, [[0.65, 0.35], [0.7, 0.1]]);
    },
    Brick: (ctx, x, y, s, color) => {
      fill(ctx, color, x, y, s, s);
      const mortar = 'rgba(255,245,225,0.75)';
      [0.04, 0.5, 0.96].forEach(t => line(ctx, mortar, 1.5, x, y, s, [[0, t], [1, t]]));
      line(ctx, mortar, 1.5, x, y, s, [[0.5, 0], [0.5, 0.5]]);
      line(ctx, mortar, 1.5, x, y, s, [[0.25, 0.5], [0.25, 1]]);
      line(ctx, mortar, 1.5, x, y, s, [[0.75, 0.5], [0.75, 1]]);
    },
    Metal: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      const shine = ctx.createLinearGradient(x, y, x + s, y + s);
      [[0, 0.65], [0.35, 0], [0.55, 0.5], [0.75, 0], [1, 0.3]].forEach(
        ([at, a]) => shine.addColorStop(at, `rgba(255,255,255,${a})`));
      fill(ctx, shine, x + 0.5, y + 0.5, s - 1, s - 1);
      [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]].forEach(
        ([a, b]) => dot(ctx, 'rgba(0,0,0,0.55)', x + a * s, y + b * s, s * 0.07));
    },
    Slime: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      const goo = 'rgba(255,255,255,0.45)';
      fill(ctx, goo, x, y, s, s * 0.2);
      [[0.22, 0.24, 0.14], [0.52, 0.34, 0.11], [0.8, 0.22, 0.09]].forEach(
        ([a, b, r]) => dot(ctx, goo, x + a * s, y + b * s, r * s));
      dot(ctx, goo, x + s * 0.68, y + s * 0.7, s * 0.1);
      dot(ctx, goo, x + s * 0.35, y + s * 0.78, s * 0.06);
    },
    Faces: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [0.32, 0.68].forEach(a => {
        dot(ctx, '#fff', x + a * s, y + s * 0.38, s * 0.15);
        dot(ctx, '#111', x + a * s, y + s * 0.4, s * 0.08);
      });
      ctx.strokeStyle = '#111';
      ctx.lineWidth = Math.max(1, s * 0.07);
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s * 0.6, s * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    },
    Circuit: (ctx, x, y, s, color) => {
      fill(ctx, '#0b2230', x + 0.5, y + 0.5, s - 1, s - 1);
      line(ctx, color, 1.5, x, y, s, [[0, 0.3], [0.35, 0.3], [0.65, 0.65], [1, 0.65]]);
      line(ctx, color, 1.5, x, y, s, [[0.7, 0], [0.7, 0.3]]);
      line(ctx, color, 1.5, x, y, s, [[0.3, 1], [0.3, 0.7]]);
      dot(ctx, color, x + s * 0.7, y + s * 0.3, s * 0.1);
      dot(ctx, color, x + s * 0.3, y + s * 0.7, s * 0.1);
    },
    'Candy Stripes': (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.beginPath();
      ctx.rect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.clip(); // keep the stripes inside the block
      [0.5, 1, 1.5].forEach(t =>
        line(ctx, 'rgba(255,255,255,0.65)', s * 0.16, x, y, s, [[t - 1, 1], [t, 0]]));
    },
    Stars: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - Math.PI / 2, r = s * (i % 2 ? 0.16 : 0.38);
        ctx[i ? 'lineTo' : 'moveTo'](x + s / 2 + r * Math.cos(a), y + s / 2 + r * Math.sin(a));
      }
      ctx.fill();
    },
    Paws: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      const paw = 'rgba(255,255,255,0.85)';
      dot(ctx, paw, x + s * 0.5, y + s * 0.66, s * 0.2);
      [[0.22, 0.42], [0.39, 0.24], [0.61, 0.24], [0.78, 0.42]].forEach(
        ([a, b]) => dot(ctx, paw, x + a * s, y + b * s, s * 0.09));
    },
    Rainbow: (ctx, x, y, s, color) => {
      ['#ff5a5f', '#ff9f43', '#ffe66d', '#51d88a', '#4dabf7', '#b197fc'].forEach(
        (band, i) => fill(ctx, band, x, y + i * s / 6, s, s / 6 + 0.5));
      ctx.strokeStyle = color; // border keeps pieces easy to tell apart
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
    },
    Camo: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      dot(ctx, 'rgba(30,60,20,0.55)', x + s * 0.3, y + s * 0.3, s * 0.22);
      dot(ctx, 'rgba(30,60,20,0.55)', x + s * 0.48, y + s * 0.4, s * 0.16);
      dot(ctx, 'rgba(90,60,20,0.55)', x + s * 0.7, y + s * 0.72, s * 0.22);
      dot(ctx, 'rgba(0,0,0,0.35)', x + s * 0.25, y + s * 0.75, s * 0.14);
    },
    Honeycomb: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      line(ctx, 'rgba(255,224,130,0.9)', 2, x, y, s,
        [[0.5, 0.1], [0.85, 0.3], [0.85, 0.7], [0.5, 0.9], [0.15, 0.7], [0.15, 0.3], [0.5, 0.1]]);
    },
    Sunset: (ctx, x, y, s, color) => {
      const sky = ctx.createLinearGradient(x, y, x, y + s);
      sky.addColorStop(0, color);
      sky.addColorStop(1, '#ff6f61');
      fill(ctx, sky, x + 0.5, y + 0.5, s - 1, s - 1);
      dot(ctx, '#ffe27a', x + s / 2, y + s * 0.62, s * 0.2);
      fill(ctx, 'rgba(40,20,60,0.75)', x + 0.5, y + s * 0.7, s - 1, s * 0.3 - 0.5);
    },
    Checkers: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(
        ([a, b]) => fill(ctx, 'rgba(255,255,255,0.4)', x + a * s / 3, y + b * s / 3, s / 3, s / 3));
    },
    Dice: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]].forEach(
        ([a, b]) => dot(ctx, '#fff', x + a * s, y + b * s, s * 0.09));
    },
    Buttons: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      dot(ctx, 'rgba(255,255,255,0.45)', x + s / 2, y + s / 2, s * 0.38);
      [[0.38, 0.38], [0.62, 0.38], [0.38, 0.62], [0.62, 0.62]].forEach(
        ([a, b]) => dot(ctx, 'rgba(0,0,0,0.6)', x + a * s, y + b * s, s * 0.07));
    },
    Rings: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      dot(ctx, '#fff', x + s / 2, y + s / 2, s * 0.4);
      dot(ctx, color, x + s / 2, y + s / 2, s * 0.28);
      dot(ctx, '#fff', x + s / 2, y + s / 2, s * 0.13);
    },
    Waves: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [0.28, 0.55, 0.82].forEach(t => line(ctx, 'rgba(255,255,255,0.75)', 2, x, y, s,
        [[0, t], [0.25, t - 0.12], [0.5, t], [0.75, t - 0.12], [1, t]]));
    },
    Diamonds: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      const gem = [[0.5, 0.12], [0.88, 0.5], [0.5, 0.88], [0.12, 0.5], [0.5, 0.12]];
      line(ctx, '#fff', 2, x, y, s, gem);
      dot(ctx, 'rgba(255,255,255,0.85)', x + s / 2, y + s / 2, s * 0.12);
    },
    Marble: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(255,255,255,0.35)', x, y, s, s);
      line(ctx, 'rgba(255,255,255,0.9)', 1.5, x, y, s, [[0, 0.3], [0.2, 0.38], [0.45, 0.25], [0.6, 0.55], [1, 0.62]]);
      line(ctx, 'rgba(60,60,80,0.45)', 1, x, y, s, [[0.15, 1], [0.35, 0.68], [0.6, 0.55], [0.75, 0.2], [0.9, 0]]);
    },
    Stone: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(90,90,100,0.4)', x, y, s, s);
      for (let i = 0; i < 24; i++) { // fixed speckles, so they do not flicker
        const shade = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)';
        dot(ctx, shade, x + (0.1 + (i * 0.37) % 0.8) * s, y + (0.1 + (i * 0.61) % 0.8) * s, s * (0.025 + (i % 3) * 0.015));
      }
    },
    Knit: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [0.25, 0.75].forEach(a => [0.05, 0.35, 0.65].forEach(b => {
        line(ctx, 'rgba(255,255,255,0.5)', s * 0.1, x, y, s, [[a - 0.17, b], [a, b + 0.25], [a + 0.17, b]]);
        line(ctx, 'rgba(0,0,0,0.3)', 1, x, y, s, [[a - 0.17, b + 0.1], [a, b + 0.33], [a + 0.17, b + 0.1]]);
      }));
    },
    Carbon: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(0,0,0,0.6)', x, y, s, s);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        fill(ctx, (i + j) % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.35)',
          x + 1 + i * (s - 2) / 4, y + 1 + j * (s - 2) / 4, (s - 2) / 4, (s - 2) / 4);
      }
      edge(ctx, color, x, y, s);
    },
    Leather: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(90,45,10,0.35)', x, y, s, s);
      ctx.setLineDash([s * 0.12, s * 0.08]); // stitching
      ctx.strokeStyle = '#ffe8c2';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72);
    },
    Water: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(120,200,255,0.3)', x, y, s, s);
      [0.3, 0.62].forEach(t => line(ctx, 'rgba(255,255,255,0.7)', 1.5, x, y, s,
        [[0.05, t], [0.3, t + 0.14], [0.55, t], [0.8, t + 0.14], [0.95, t + 0.05]]));
      dot(ctx, 'rgba(255,255,255,0.8)', x + s * 0.72, y + s * 0.2, s * 0.08);
    },
    Scales: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.2;
      [[0.25, 0.1], [0.75, 0.1], [0, 0.4], [0.5, 0.4], [1, 0.4], [0.25, 0.7], [0.75, 0.7]].forEach(([a, b]) => {
        const cx = Math.min(0.8, Math.max(0.2, a));
        ctx.beginPath();
        ctx.arc(x + cx * s, y + b * s, s * 0.2, 0, Math.PI);
        ctx.stroke();
      });
    },
    Sand: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(222,184,120,0.35)', x, y, s, s);
      for (let i = 0; i < 55; i++) {
        dot(ctx, i % 2 ? 'rgba(255,240,200,0.6)' : 'rgba(80,45,10,0.45)',
          x + (0.08 + (i * 0.381) % 0.84) * s, y + (0.08 + (i * 0.617) % 0.84) * s, s * 0.03);
      }
    },
    Cork: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(160,110,60,0.5)', x, y, s, s);
      for (let i = 0; i < 16; i++) {
        dot(ctx, i % 2 ? 'rgba(255,240,200,0.6)' : 'rgba(80,45,10,0.45)',
          x + (0.08 + (i * 0.381) % 0.84) * s, y + (0.08 + (i * 0.617) % 0.84) * s, s * 0.08);
      }
      edge(ctx, color, x, y, s);
    },
    'Basket Weave': (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      [0, 1].forEach(i => [0, 1].forEach(j => [0.1, 0.27, 0.44].forEach(t => {
        const pts = (i + j) % 2 ? [[i / 2 + t, j / 2], [i / 2 + t, j / 2 + 0.5]]
          : [[i / 2, j / 2 + t], [i / 2 + 0.5, j / 2 + t]];
        line(ctx, 'rgba(0,0,0,0.4)', s * 0.06, x, y, s, pts);
      })));
    },
    'Brushed Steel': (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(160,170,185,0.55)', x, y, s, s);
      for (let i = 1; i < 10; i++) {
        const t = i / 10, from = (i * 0.37) % 0.4;
        line(ctx, i % 2 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.25)', 1, x, y, s, [[from, t], [from + 0.6, t]]);
      }
      edge(ctx, color, x, y, s);
    },
    Terrazzo: (ctx, x, y, s, color) => {
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1);
      fill(ctx, 'rgba(255,250,240,0.6)', x, y, s, s);
      const chips = [color, '#3d405b', '#e07a5f', '#81b29a'];
      for (let i = 0; i < 11; i++) {
        const a = x + (0.1 + (i * 0.381) % 0.75) * s, b = y + (0.1 + (i * 0.617) % 0.75) * s;
        dot(ctx, chips[i % 4], a, b, s * (0.05 + (i % 3) * 0.025));
      }
      edge(ctx, color, x, y, s);
    },
    Chibi: (ctx, x, y, s, color) => {
      const style = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'].findIndex(t => COLORS[t] === color);
      fill(ctx, color, x + 0.5, y + 0.5, s - 1, s - 1); // hair behind the face
      if (style < 0) return; // junk and walls stay plain
      fill(ctx, '#f4c7a1', x + s * 0.12, y + s * 0.3, s * 0.76, s * 0.58);
      const bangs = [
        [[0.12, 0.3], [0.88, 0.3], [0.88, 0.42], [0.12, 0.42]], // straight
        [[0.12, 0.3], [0.3, 0.5], [0.45, 0.3], [0.62, 0.5], [0.75, 0.3], [0.88, 0.45], [0.88, 0.3]], // spiky
        [[0.12, 0.3], [0.88, 0.3], [0.12, 0.55]], // swept left
        [[0.12, 0.3], [0.88, 0.3], [0.88, 0.55]], // swept right
        [[0.12, 0.3], [0.88, 0.3], [0.5, 0.52]], // pointed
        [[0.12, 0.3], [0.5, 0.3], [0.12, 0.5]], // small tuft
        [[0.12, 0.3], [0.88, 0.3], [0.88, 0.46], [0.65, 0.36], [0.35, 0.46], [0.12, 0.36]] // wavy
      ][style];
      ctx.fillStyle = color;
      ctx.beginPath();
      bangs.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s));
      ctx.fill();
      [0.33, 0.67].forEach(a => { // big sparkly eyes
        dot(ctx, '#3b2314', x + a * s, y + s * 0.6, s * 0.11);
        dot(ctx, '#fff', x + (a + 0.035) * s, y + s * 0.565, s * 0.04);
        dot(ctx, 'rgba(255,90,120,0.5)', x + a * s, y + s * 0.75, s * 0.06);
      });
      line(ctx, '#7a3b2e', 1, x, y, s, [[0.44, 0.76], [0.5, 0.8], [0.56, 0.76]]);
    },
    Flat: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    },
    Neon: (ctx, x, y, s, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
    },
    Pixel: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x, y, s, s * 0.15);
      ctx.fillRect(x, y, s * 0.15, s);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x, y + s * 0.85, s, s * 0.15);
      ctx.fillRect(x + s * 0.85, y, s * 0.15, s);
    }
  };

  let current = 'Candy';
  try {
    const saved = localStorage.getItem('bb_skin');
    if (Object.hasOwn(skins, saved)) current = saved;
  } catch (e) {}

  let drawing = null; // skin of the board being drawn

  drawCell = function (ctx, x, y, size, type, alpha = 1) {
    // Bombs keep their original look so they stay recognisable
    const skin = skins[drawing || current];
    if (!skin || type === 'B') return candy(ctx, x, y, size, type, alpha);
    ctx.save();
    ctx.globalAlpha = alpha;
    skin(ctx, x, y, size, COLORS[type] || COLORS.G);
    ctx.restore();
  };

  // Every board uses its owner's skin
  const boardRender = renderBoard;
  renderBoard = function (ctx, player, cellSize) {
    if (player.isHuman) {
      player.skin = current;
      // "active" is already sent to online rivals, so the skin travels with it
      if (player.active) player.active.skin = current;
    } else if (Object.hasOwn(skins, player.active?.skin ?? '')) {
      player.skin = player.active.skin; // online rival's choice
    } else if (!player.skin) {
      player.skin = 'Candy'; // computer rivals keep the standard look
    }
    drawing = player.skin;
    boardRender(ctx, player, cellSize);
    drawing = null;
  };

  // Skin gallery
  const open = document.createElement('button');
  open.className = 'btn-icon';
  open.textContent = '🎨 Skins';
  document.querySelector('.profile-bar').prepend(open);

  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal-card" style="max-height:90vh;overflow-y:auto">
      <h2>Choose your skin</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin:16px 0"></div>
      <button class="btn-play" style="width:auto;padding:10px 22px">Done</button>
    </div>`;
  document.body.append(modal);
  const list = modal.querySelector('h2 + div');

  const cards = Object.keys(skins).map(name => {
    const card = document.createElement('button');
    card.style.cssText = 'background:#0c2455;color:#fff;padding:10px;border:3px solid transparent;border-radius:14px';
    const preview = document.createElement('canvas');
    preview.width = 78;
    preview.height = 52;
    const label = document.createElement('div');
    card.append(preview, label);
    card.onclick = () => {
      current = name;
      try { localStorage.setItem('bb_skin', name); } catch (e) {}
      refresh();
    };
    list.append(card);
    return { name, card, preview, label };
  });

  function refresh() {
    cards.forEach(({ name, card, preview, label }) => {
      const ctx = preview.getContext('2d');
      ctx.clearRect(0, 0, 78, 52);
      drawing = name; // a T piece drawn in this skin
      [[1, 0], [0, 1], [1, 1], [2, 1]].forEach(([x, y]) => drawCell(ctx, x * 26, y * 26, 26, 'T'));
      drawing = null;
      card.style.borderColor = name === current ? '#ffdd3c' : 'transparent';
      label.textContent = name === current ? `✓ ${name}` : name;
    });
  }

  let pausedByMe = false;
  open.onclick = () => {
    open.blur();
    pausedByMe = Match.active && !Match.paused;
    if (pausedByMe) togglePause(); // online matches keep running
    refresh();
    modal.classList.add('show');
  };
  modal.querySelector('.btn-play').onclick = e => {
    e.currentTarget.blur();
    modal.classList.remove('show');
    if (pausedByMe && Match.paused) togglePause();
  };

  // Effects layer on top of your board
  const fx = document.createElement('canvas');
  const fxCtx = fx.getContext('2d');
  fx.width = 220;
  fx.height = 440;
  fx.style.cssText = 'position:absolute;width:220px;height:440px;pointer-events:none;z-index:4';
  playerCanvas.parentElement.append(fx);
  let particles = [];

  function burst(rows) {
    fx.style.left = playerCanvas.offsetLeft + playerCanvas.clientLeft + 'px';
    fx.style.top = playerCanvas.offsetTop + playerCanvas.clientTop + 'px';
    const idle = particles.length === 0;
    rows.forEach(row => {
      for (let i = 0; i < 30; i++) {
        particles.push({
          x: Math.random() * 220,
          y: (row - VISIBLE_START) * 22 + 11,
          vx: (Math.random() - 0.5) * 5,
          vy: -Math.random() * 4,
          life: 1,
          color: ['#ffdd3c', '#8fe3ff', '#ffffff'][i % 3]
        });
      }
    });
    if (idle) requestAnimationFrame(animate);
  }

  function animate() {
    fxCtx.clearRect(0, 0, 220, 440);
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.2; // gravity
      p.life -= 0.025;
      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(p.x, p.y, 4, 4);
    });
    if (particles.length) requestAnimationFrame(animate);
  }

  // Find which rows the falling piece is about to complete
  const lock = TetrisPlayer.prototype.lockPiece;
  TetrisPlayer.prototype.lockPiece = function () {
    if (this.isHuman) {
      const { type, rot, x, y } = this.active;
      const shape = SHAPES[type][rot];
      const rows = [];
      for (let r = VISIBLE_START; r < ROWS; r++) {
        if (this.grid[r].every((cell, c) => cell !== null || shape[r - y]?.[c - x])) rows.push(r);
      }
      if (rows.length) burst(rows);
    }
    lock.call(this);
  };
})();

/* KO rule: remove the junk, then let the remaining blocks drop. */
TetrisPlayer.prototype.clearUpperStack = function () {
  // Wipe everything above the bottom 6 rows
  for (let r = 0; r < ROWS - 6; r++) this.grid[r].fill(null);
  // Remove junk from the bottom 6 rows
  for (let r = ROWS - 6; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (this.grid[r][c] === 'G' || this.grid[r][c] === 'B') this.grid[r][c] = null;
    }
  }
  // Drop what is left: discard empty rows and add new ones at the top
  const kept = this.grid.filter(row => row.some(c => c !== null));
  while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
  this.grid = kept;
};
