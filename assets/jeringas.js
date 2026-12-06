(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const force = byId('force');
  const pocket = byId('pocket');
  const initialVolume = 20;
  const barrel = {left: 213, right: 455, top: 61, height: 75};
  const length = barrel.right - barrel.left;
  const rodLength = 192;
  const radius = 5.6;
  const format = digits => new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const gasReading = format(2);
  const liquidReading = format(3);

  function makeLiquid(initialFraction) {
    const width = length * initialFraction;
    const cols = Math.floor(width / 12.6);
    const rows = 6;
    const random = Physics2D.rng(107);
    const points = Array.from({length: cols * rows}, (_, i) => {
      const angle = random() * 2 * Math.PI;
      return {
        x: (i % cols + 0.5) * width / cols,
        y: (Math.floor(i / cols) + 0.5) * barrel.height / rows,
        vx: 9 * Math.cos(angle), vy: 9 * Math.sin(angle)
      };
    });
    const liquid = new Physics2D.HardGas(points, width, barrel.height, radius);
    liquid.step(0.7);
    return liquid;
  }

  const samples = [
    {canvas: byId('air-scene'), gasFraction: 1},
    {canvas: byId('water-scene'), gasFraction: 0}
  ];
  function prepare(sample) {
    sample.gas = sample.gasFraction ? new DensityModel.AirParticles() : null;
    if (sample.gas) sample.gas.p.length = Math.round(18 * sample.gasFraction);
    sample.liquid = sample.gasFraction < 1 ? makeLiquid(1 - sample.gasFraction) : null;
  }

  function draw(sample) {
    const {canvas, gas, liquid, gasWidth, waterWidth, piston} = sample;
    const ctx = canvas.getContext('2d');
    const scale = canvas.width / 520;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 520, 184);
    const {left, right, top, height} = barrel;
    const bottom = top + height;
    const metal = '#4b6167';
    const roundBox = (x, y, w, h, r, fill, stroke) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    };
    const line = (x, y, x2, y2, color, thickness = 1) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.stroke();
    };
    // The graduation stays fixed to the barrel as the piston moves.
    roundBox(left - 17, top - 18, length + 23, height + 24, 6, '#fafcfb', metal);
    ctx.textAlign = 'center';
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.fillStyle = metal;
    for (let ml = 0; ml <= initialVolume; ml++) {
      const x = right - ml / initialVolume * length;
      line(x, top - 15, x, top - (ml % 5 === 0 ? 4 : 9), metal);
      if (ml % 5 === 0) ctx.fillText(String(ml), x, top - 24);
    }
    ctx.textAlign = 'left';
    ctx.fillText('mL', right + 11, top - 24);
    roundBox(right + 6, top + 28, 22, 18, 3, '#dce6e6', metal);
    roundBox(right + 24, top + 23, 12, 28, 4, '#304d54', metal);

    ctx.fillStyle = '#e2effd';
    ctx.fillRect(piston, top, gasWidth, height);
    ctx.fillStyle = '#c9e8e1';
    ctx.fillRect(piston + gasWidth, top, waterWidth, height);
    const dot = (x, y) => {
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    };
    if (gas) {
      ctx.beginPath();
      for (const p of gas.p) {
        dot(piston + radius + (gasWidth - 2 * radius) * p.y / gas.H,
            top + radius + (height - 2 * radius) * p.x);
      }
      ctx.fillStyle = '#3769a0';
      ctx.fill();
    }
    if (liquid) {
      ctx.beginPath();
      for (const p of liquid.p) {
        dot(piston + gasWidth + radius + (p.x - radius) * (waterWidth - 2 * radius) / (liquid.W - 2 * radius), top + p.y);
      }
      ctx.fillStyle = '#27877d';
      ctx.fill();
    }
    // The rod and thumb rest move as one piece with the dark rubber seal.
    roundBox(piston - rodLength, top + 31, rodLength - 6, 12, 2, '#c6d4d4', metal);
    roundBox(left - 22, top - 24, 7, height + 38, 3, '#dce5e4', metal);
    roundBox(piston - rodLength - 5, top + 13, 10, 48, 4, '#dea17d', metal);
    roundBox(piston - 10, top - 1, 10, height + 2, 2, '#304d54', metal);
    line(piston - 6, top + 4, piston - 6, bottom - 4, '#9bb8b6');
    const accent = liquid ? '#167569' : '#2f5e98';
    const y = bottom + 21;
    line(piston, y, right, y, accent, 1.4);
    line(piston, y - 4, piston, y + 4, accent, 1.4);
    line(right, y - 4, right, y + 4, accent, 1.4);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText('Volumen ocupado', (piston + right) / 2, y + 17);
  }

  function update() {
    const newtons = Number(force.value);
    // ΔP = F / A. For A = 2 cm², each newton adds 5 kPa.
    const [air, water] = DensityModel.compressedReference(101.325 + 5 * newtons);
    byId('force-value').value = newtons + ' N';
    force.setAttribute('aria-valuetext', newtons + ' newtons');
    for (const sample of samples) {
      const gasRatio = air.volume / 1000;
      const waterRatio = water.volume / 1000;
      const gasVolume = initialVolume * sample.gasFraction * gasRatio;
      const waterVolume = initialVolume * (1 - sample.gasFraction) * waterRatio;
      sample.gasWidth = gasVolume / initialVolume * length;
      sample.waterWidth = waterVolume / initialVolume * length;
      sample.piston = barrel.right - sample.gasWidth - sample.waterWidth;
      if (sample.gas) sample.gas.prepare(1000 * gasRatio * sample.gasFraction, 20);
      const isAir = sample === samples[0];
      byId(isAir ? 'air-volume' : 'water-volume').textContent =
        (isAir ? gasReading : liquidReading).format(gasVolume + waterVolume);
      draw(sample);
    }
  }

  function setPocket() {
    const sample = samples[1];
    sample.gasFraction = pocket.checked ? 0.25 : 0;
    prepare(sample);
    byId('water-title').textContent = pocket.checked ? 'Agua con aire' : 'Agua';
    byId('water-phase').textContent = pocket.checked ? 'Líquido + gas' : 'Líquido';
    sample.canvas.setAttribute('aria-label', pocket.checked
      ? 'Jeringa con una bolsa de aire azul junto al émbolo y agua verde junto a la punta tapada'
      : 'Jeringa de agua con partículas muy próximas y punta tapada');
    byId('water-note').textContent = pocket.checked
      ? 'Al principio hay 15 mL de agua y 5 mL de aire. Observa la franja azul al empujar. Casi todo el volumen que pierde la mezcla corresponde al aire.'
      : 'Las moléculas de agua ya están muy juntas. Acercarlas más requiere mucha fuerza y el émbolo apenas avanza.';
    update();
  }

  function enableDrag(sample) {
    const canvas = sample.canvas;
    let drag = null;
    function point(event) {
      const rect = canvas.getBoundingClientRect();
      return {x: (event.clientX - rect.left) * 520 / rect.width, y: (event.clientY - rect.top) * 184 / rect.height};
    }
    function onPlunger({x, y}) {
      return x >= sample.piston - rodLength - 13 && x <= sample.piston + 5 && y >= barrel.top - 2 && y <= barrel.top + barrel.height + 2;
    }
    canvas.addEventListener('pointerdown', event => {
      const p = point(event);
      if (drag || event.button !== 0 || !onPlunger(p)) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {id: event.pointerId, x: p.x, force: Number(force.value)};
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', event => {
      const p = point(event);
      if (!drag) {
        canvas.style.cursor = onPlunger(p) ? 'grab' : '';
      } else if (event.pointerId === drag.id) {
        force.value = Math.round(drag.force + (p.x - drag.x) / 5);
        update();
      }
    });
    canvas.addEventListener('lostpointercapture', () => {drag = null; canvas.style.cursor = '';});
  }

  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;
  let previous = 0;
  function animate(now) {
    const dt = previous ? Math.min((now - previous) / 1000, 0.03) : 0;
    previous = now;
    for (const sample of samples) {
      if (sample.gas) sample.gas.step(dt);
      if (sample.liquid) sample.liquid.step(dt);
      draw(sample);
    }
    frame = requestAnimationFrame(animate);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    previous = 0;
    byId('motion').textContent = playing ? 'Pausar partículas' : 'Animar partículas';
    if (playing && !document.hidden) frame = requestAnimationFrame(animate);
  }
  prepare(samples[0]);
  setPocket();
  for (const sample of samples) enableDrag(sample);
  new ResizeObserver(() => {
    for (const sample of samples) {
      const width = Math.max(1, Math.round(sample.canvas.clientWidth * devicePixelRatio));
      sample.canvas.width = width;
      sample.canvas.height = Math.round(width * 184 / 520);
      draw(sample);
    }
  }).observe(document.querySelector('.specimens'));
  force.addEventListener('input', update);
  pocket.addEventListener('change', setPocket);
  byId('release').addEventListener('click', () => { force.value = 0; update(); });
  byId('motion').addEventListener('click', () => { playing = !playing; syncMotion(); });
  document.addEventListener('visibilitychange', syncMotion);
  syncMotion();
})();
