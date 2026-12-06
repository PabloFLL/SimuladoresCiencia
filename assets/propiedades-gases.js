(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const radius = 5;
  const gasCount = 24;
  const liquidColumns = 12;
  const liquidRows = 10;
  const liquidCount = liquidColumns * liquidRows;
  const chamber = { x: 60, y: 42, width: 400, height: 146 };
  const sampleWidth = 180;
  const experiments = {
    compression: {
      number: '01', title: 'Mueve el émbolo', scene: 'Gas en un cilindro con émbolo',
      description: 'Las partículas se mueven por el espacio que deja libre el émbolo.',
      prediction: 'Si empujas el émbolo, ¿qué pasará con el espacio entre las partículas?',
      explanation: 'Un gas es <strong>compresible</strong> porque hay mucho espacio entre sus partículas. Al empujar el émbolo, se reduce ese espacio. Las partículas conservan su tamaño y la cantidad de gas sigue siendo la misma.'
    },
    expansion: {
      number: '02', title: 'Abre el compartimento', scene: 'Dos compartimentos en un recipiente cerrado',
      prediction: 'Si retiras la separación, ¿dónde encontrarás partículas al cabo de un rato?',
      explanation: 'Un gas es <strong>expansible</strong>. Sus partículas se mueven en todas direcciones. Cuando abres el paso, pueden llegar a cualquier zona del recipiente y, con el tiempo, se reparten por todo el espacio disponible.'
    },
    density: {
      number: '03', title: 'Compara a igual volumen', scene: 'Gas y líquido en dos recipientes iguales',
      description: 'En el gas las partículas están muy separadas. En el líquido están mucho más juntas.',
      prediction: 'Los dos recipientes tienen el mismo volumen. ¿Cuál contiene más masa? ¿En qué te fijas?',
      explanation: 'La densidad indica cuánta masa hay en un volumen. Las partículas del gas están muy separadas. En el mismo volumen caben menos partículas de igual masa que en el líquido. Por eso, el gas tiene <strong>menor densidad</strong>.'
    }
  };

  function createParticles(group, count) {
    return Array.from({ length: count }, () => {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', radius);
      group.append(dot);
      return dot;
    });
  }

  const gasDots = createParticles(byId('gas-particles'), gasCount);
  const liquidDots = createParticles(byId('liquid-particles'), liquidCount);
  const choices = document.querySelectorAll('[data-experiment]');
  const volume = byId('gas-volume');
  const play = byId('gas-play');
  let mode = 'compression';
  let width = chamber.width;
  let open = false;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTime = null;
  let frame = null;
  let particles = [];

  function startingParticles() {
    return gasDots.map((_, i) => {
      const angle = i * 2.39996 + .6;
      const speed = 48 + (i % 7) * 8;
      return {
        x: radius + (width - 2 * radius) * (i % 6 + .5 + .28 * Math.cos(i * 5)) / 6,
        y: radius + (chamber.height - 2 * radius) * (Math.floor(i / 6) + .5 + .28 * Math.sin(i * 5)) / 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed
      };
    });
  }

  function position(dot, x, y) {
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
  }

  function drawGas() {
    particles.forEach(({ x, y }, i) => position(gasDots[i], chamber.x + x, chamber.y + y));
  }

  function draw() {
    drawGas();
    byId('available-space').setAttribute('width', width);
    byId('piston').setAttribute('transform', `translate(${chamber.x + width} 0)`);
  }

  liquidDots.forEach((dot, i) => {
    const row = Math.floor(i / liquidColumns);
    const column = i % liquidColumns;
    position(dot, 280 + 9 + column * 14 + (row % 2) * 5 + 1.8 * Math.cos(i * 2),
      chamber.y + 10 + row * 14 + 1.8 * Math.sin(i * 2));
  });

  function updateReadings() {
    const density = mode === 'density';
    const percentage = `${Math.round(width / chamber.width * 100)} %`;
    byId('reading-label-a').textContent = density ? 'Partículas en el gas' : 'Volumen disponible para el gas';
    byId('reading-label-b').textContent = density ? 'Partículas en el líquido' : 'Partículas de gas';
    byId('reading-a').textContent = density ? gasCount : percentage;
    byId('reading-b').textContent = density ? liquidCount : gasCount;
    byId('volume-value').value = percentage;
    volume.setAttribute('aria-valuetext', percentage);
  }

  function updateScene() {
    const expansion = mode === 'expansion';
    const density = mode === 'density';
    const experiment = experiments[mode];
    byId('cylinder').toggleAttribute('hidden', density);
    byId('piston').toggleAttribute('hidden', mode !== 'compression');
    byId('partition').toggleAttribute('hidden', !expansion || open);
    byId('empty-label').toggleAttribute('hidden', !expansion || open);
    byId('comparison').toggleAttribute('hidden', !density);
    byId('liquid-particles').toggleAttribute('hidden', !density);
    byId('compression-control').hidden = mode !== 'compression';
    byId('open-partition').hidden = !expansion;
    byId('open-partition').textContent = open ? 'Restablecer la separación' : 'Retirar la separación';
    byId('scene-title').textContent = experiment.scene;
    byId('scene-description').textContent = expansion
      ? (open ? 'Las partículas pueden moverse por todo el recipiente.' : 'Las partículas se mueven a la izquierda. El compartimento derecho está vacío.')
      : experiment.description;
    byId('observation').textContent = {
      compression: 'Comprime el gas y compara la separación entre partículas. El contador se mantiene en 24.',
      expansion: open
        ? 'El espacio disponible se ha duplicado y sigue habiendo 24 partículas. Con la animación en marcha, observa cómo se reparten por el recipiente.'
        : 'Retira la separación y fíjate en lo que ocurre en el compartimento vacío.',
      density: 'Compara las partículas de las dos muestras. A igual volumen, la muestra con más partículas de la misma masa tiene mayor densidad.'
    }[mode];
    updateReadings();
    draw();
  }

  function reset() {
    open = false;
    volume.value = 100;
    width = { compression: chamber.width, expansion: chamber.width / 2, density: sampleWidth }[mode];
    particles = startingParticles();
    byId('gas-explanation').open = false;
    updateScene();
  }

  choices.forEach(button => button.addEventListener('click', () => {
    if (mode === button.dataset.experiment) return;
    mode = button.dataset.experiment;
    choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    const experiment = experiments[mode];
    byId('experiment-number').textContent = `Experiencia ${experiment.number}`;
    byId('experiment-title').textContent = experiment.title;
    byId('prediction').innerHTML = `<strong>Predice.</strong> ${experiment.prediction}`;
    byId('explanation').innerHTML = experiment.explanation;
    reset();
  }));

  volume.addEventListener('input', () => {
    const nextWidth = chamber.width * Number(volume.value) / 100;
    for (const particle of particles) {
      // Keep the same particles inside the moving wall without changing their radius.
      particle.x = radius + (particle.x - radius) * (nextWidth - 2 * radius) / (width - 2 * radius);
    }
    width = nextWidth;
    updateReadings();
    draw();
  });

  byId('open-partition').addEventListener('click', () => {
    if (open) {
      reset();
      return;
    }
    open = true;
    width = chamber.width;
    updateScene();
  });
  byId('gas-reset').addEventListener('click', reset);

  function animate(now) {
    const elapsed = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, .04);
    lastTime = now;
    for (const particle of particles) {
      particle.x += particle.vx * elapsed;
      particle.y += particle.vy * elapsed;
      if (particle.x < radius || particle.x > width - radius) {
        particle.x = Math.max(radius, Math.min(width - radius, particle.x));
        particle.vx *= -1;
      }
      if (particle.y < radius || particle.y > chamber.height - radius) {
        particle.y = Math.max(radius, Math.min(chamber.height - radius, particle.y));
        particle.vy *= -1;
      }
    }
    drawGas();
    frame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    play.textContent = playing ? 'Pausar' : 'Reproducir';
    if (frame !== null) cancelAnimationFrame(frame);
    lastTime = null;
    frame = playing ? requestAnimationFrame(animate) : null;
  }

  play.addEventListener('click', () => {
    playing = !playing;
    updatePlayback();
  });

  reset();
  updatePlayback();
})();
