const methods = {
  fe: { label: 'Forward Euler', gain: (z) => 1 + z },
  be: { label: 'Backward Euler', gain: (z) => 1 / (1 - z) },
  cn: { label: 'Crank–Nicolson', gain: (z) => (1 + z / 2) / (1 - z / 2) },
};

export function modeRates(n, k, r, method) {
  const h = 1 / (n + 1);
  const dt = r * h * h;
  const lambda = 4 * Math.sin(k * Math.PI / (2 * (n + 1))) ** 2 / (h * h);
  const z = -dt * lambda;
  return { dt, lambda, z, numerical: methods[method].gain(z), semidiscrete: Math.exp(z), pde: Math.exp(-dt * (k * Math.PI) ** 2) };
}

function behavior(gain) {
  const magnitude = Math.abs(gain);
  if (magnitude <= 1e-10) return 'zero';
  if (magnitude > 1 + 1e-10) return gain < 0 ? 'flip-grow' : 'grow';
  if (Math.abs(magnitude - 1) <= 1e-10) return gain < 0 ? 'flip-neutral' : 'neutral';
  return gain < 0 ? 'flip-decay' : 'decay';
}

const predictions = {
  decay: 'Decay without a sign change',
  'flip-decay': 'Decay with a sign change',
  'flip-grow': 'Grow with a sign change',
  zero: 'Drop to zero',
  neutral: 'Keep the same value',
  'flip-neutral': 'Keep the magnitude and change sign',
  grow: 'Grow without a sign change',
};

function format(value) {
  const magnitude = Math.abs(value);
  if (magnitude && (magnitude < 0.001 || magnitude > 1000)) return value.toExponential(3);
  return String(Number(value.toPrecision(5)));
}

const chart = { width: 640, height: 260, left: 78, right: 18, top: 16, bottom: 47 };

function draw(svg, values, steps) {
  const { width, height, left, right, top, bottom } = chart;
  const plotHeight = height - top - bottom;
  const plotWidth = width - left - right;
  const coordinates = values.map(({ gain }) => Array.from({ length: steps + 1 }, (_, j) => gain ** j));
  const limit = Math.max(1, ...coordinates.flat().map(Math.abs));
  const y = (amplitude) => top + plotHeight / 2 * (1 - amplitude / limit);
  const x = (step) => left + plotWidth * step / steps;

  const guides = [-limit, -limit / 2, 0, limit / 2, limit].map((value) => {
    const at = y(value);
    return '<line x1="' + left + '" x2="' + (width - right) + '" y1="' + at + '" y2="' + at + '" stroke="currentColor" opacity="' + (value === 0 ? '0.55' : '0.18') + '"/>'
      + '<text x="' + (left - 8) + '" y="' + (at + 4) + '" text-anchor="end">' + format(value) + '</text>';
  });
  const ticks = [...new Set([0, Math.round(steps / 4), Math.round(steps / 2), Math.round(3 * steps / 4), steps])].map((step) =>
    '<text x="' + x(step) + '" y="' + (height - bottom + 19) + '" text-anchor="middle">' + step + '</text>');
  const lines = coordinates.map((series, i) => {
    const points = series.map((value, step) => x(step) + ',' + y(value)).join(' ');
    const { color, dash } = values[i];
    return '<polyline points="' + points + '" fill="none" stroke="' + color + '" stroke-width="3" stroke-dasharray="' + dash + '" stroke-linejoin="round" stroke-linecap="round"/>';
  });
  svg.innerHTML = '<g fill="currentColor" font-size="13" font-family="system-ui">' + guides.join('') + ticks.join('')
    + '<text x="' + (left + plotWidth / 2) + '" y="' + (height - 7) + '" text-anchor="middle">Step number</text>'
    + '<text x="15" y="' + (top + plotHeight / 2) + '" text-anchor="middle" transform="rotate(-90 15 ' + (top + plotHeight / 2) + ')">Signed amplitude</text></g>'
    + '<line x1="' + left + '" x2="' + left + '" y1="' + top + '" y2="' + (height - bottom) + '" stroke="currentColor" opacity="0.55"/>'
    + lines.reverse().join('');
}

export function mount(container) {
  const section = document.createElement('section');
  section.className = 'cs555-explorer';
  section.innerHTML = '<style>'
    + '.cs555-explorer .diff-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:0.85rem 1.2rem;margin-block:1.2rem;}'
    + '.cs555-explorer .diff-controls label{display:grid;gap:.25rem;align-content:start;}'
    + '.cs555-explorer input,.cs555-explorer select,.cs555-explorer button{font:inherit;}'
    + '.cs555-explorer figure{margin:1.2rem 0;}'
    + '.cs555-explorer svg{display:block;width:100%;height:auto;max-height:22rem;}'
    + '.cs555-explorer dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.55rem 1rem;margin:1rem 0;}'
    + '.cs555-explorer dd{margin:0;font-variant-numeric:tabular-nums;font-weight:600;}'
    + '.cs555-explorer fieldset{min-width:0;}'
    + '.cs555-explorer .diff-answer{min-height:1.5em;}'
    + '.cs555-explorer .diff-prediction-controls{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;}'
    + '.cs555-explorer summary{cursor:pointer;}'
    + '</style>'
    + '<h3>How a heat solver changes a Fourier mode</h3>'
    + '<p>Start the heat equation <var>u</var><sub>t</sub> = <var>u</var><sub>xx</sub> on [0, 1] with zero endpoint values and initial shape sin(<var>k</var>π<var>x</var>). The exact solution preserves that shape and its positive amplitude decays. A numerical method can also change the sign or make the mode grow.</p>'
    + '<div class="diff-controls">'
    + '<label>Time integrator<select data-field="method"><option value="fe">Forward Euler</option><option value="be">Backward Euler</option><option value="cn" selected>Crank–Nicolson</option></select></label>'
    + '<label>Interior grid points <var>n</var><select data-field="n"><option>7</option><option>15</option><option selected>31</option><option>63</option></select></label>'
    + '<label><span>Mode number <var>k</var> · <output data-value="k">24</output></span><input data-field="k" type="range" min="1" max="31" value="24"></label>'
    + '<label><span>Diffusion number Δ<var>t</var> / <var>h</var>² · <output data-value="r">2.00</output></span><input data-field="r" type="range" min="0.05" max="4" step="0.05" value="2"></label>'
    + '<label><span>Steps shown · <output data-value="steps">8</output></span><input data-field="steps" type="range" min="1" max="24" value="8"></label>'
    + '</div>'
    + '<fieldset><legend>Predict the first step</legend>'
    + '<p>Use the chosen method and grid to predict how the numerical amplitude changes from 1. The result stays hidden until you check your prediction.</p>'
    + '<div class="diff-prediction-controls"><label>Amplitude change <select data-field="prediction"><option value="">Choose a prediction</option>'
    + Object.entries(predictions).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('')
    + '</select></label> <button type="button" data-action="check" disabled>Check prediction</button></div>'
    + '<p class="diff-answer" role="status" aria-live="polite"></p></fieldset>'
    + '<div data-result hidden>'
    + '<figure><svg viewBox="0 0 640 260" role="img" aria-label="Line chart of signed amplitudes for the numerical time integrator and two exact reference solutions"></svg>'
    + '<figcaption>Numerical timestepper (solid), exact decay on the chosen grid (long dashes), and exact PDE decay (short dashes). The vertical scale adjusts when an unstable mode grows.</figcaption></figure>'
    + '<dl></dl></div>'
    + '<details><summary>How to calculate the prediction</summary><p>With <var>h</var> = 1 / (<var>n</var> + 1), the grid eigenvalue is λ<sub>h</sub> = 4 sin²(<var>k</var>π / (2(<var>n</var> + 1))) / <var>h</var>². Put <var>z</var> = −Δ<var>t</var>λ<sub>h</sub>. Forward Euler multiplies the amplitude by 1 + <var>z</var>, backward Euler by 1 / (1 − <var>z</var>), and Crank–Nicolson by (1 + <var>z</var> / 2) / (1 − <var>z</var> / 2). A negative gain reverses the sign. A magnitude above one grows on each step. The exact grid gain is exp(<var>z</var>), while the exact PDE uses eigenvalue (<var>k</var>π)².</p></details>';
  container.append(section);

  const find = (selector) => section.querySelector(selector);
  const input = (name) => find('[data-field="' + name + '"]');
  const result = find('[data-result]');
  const feedback = find('[role="status"]');
  const check = find('[data-action="check"]');
  const parameters = ['method', 'n', 'k', 'r', 'steps'];

  function resetPrediction() {
    input('k').max = input('n').value;
    input('k').value = Math.min(Number(input('k').value), Number(input('n').value));
    for (const name of ['k', 'r', 'steps']) {
      const value = Number(input(name).value);
      find('[data-value="' + name + '"]').textContent = name === 'r' ? value.toFixed(2) : value;
    }
    input('prediction').value = '';
    check.disabled = true;
    feedback.textContent = '';
    result.hidden = true;
  }

  for (const name of parameters) input(name).addEventListener('input', resetPrediction);
  input('prediction').addEventListener('change', () => {
    check.disabled = !input('prediction').value;
  });
  check.addEventListener('click', () => {
    const n = Number(input('n').value);
    const k = Number(input('k').value);
    const r = Number(input('r').value);
    const steps = Number(input('steps').value);
    const method = input('method').value;
    const rates = modeRates(n, k, r, method);
    const expected = behavior(rates.numerical);
    const stabilityLimit = 1 / (2 * Math.sin(n * Math.PI / (2 * (n + 1))) ** 2);
    const observation = predictions[expected].toLowerCase();
    const verdict = input('prediction').value === expected ? 'Correct.' : 'Compare your prediction with the computed gain.';
    feedback.textContent = verdict + ' The amplitude will ' + observation + ' because the one-step gain is ' + format(rates.numerical) + '.';

    const series = [
      { label: methods[method].label, gain: rates.numerical, color: '#d06d3b', dash: '' },
      { label: 'Exact decay on this grid', gain: rates.semidiscrete, color: '#2e94ab', dash: '12 4' },
      { label: 'Exact PDE decay', gain: rates.pde, color: '#8265bd', dash: '3 3' },
    ];
    draw(find('svg'), series, steps);
    const rows = [
      ['Time step Δt', rates.dt],
      ['Mode stiffness z', rates.z],
      ['Forward Euler all-mode limit for Δt / h²', stabilityLimit],
      ...series.map(({ label, gain }) => [label + ' amplitude at step ' + steps, gain ** steps]),
    ];
    find('dl').innerHTML = rows.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + format(value) + '</dd></div>').join('');
    result.hidden = false;
  });
}
