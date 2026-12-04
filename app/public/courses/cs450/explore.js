const format = value => {
  if (value === 0) return '0';
  if (Math.abs(value) >= 0.01 && Math.abs(value) < 1e4) {
    return Number(value.toPrecision(6)).toString();
  }
  return value.toExponential(5);
};

export function cancellationAt(x) {
  const root = Math.sqrt(1 + x);
  const direct = root - 1;
  const rationalized = x / (root + 1);
  return {
    direct,
    rationalized,
    relativeDifference: Math.abs(direct / rationalized - 1),
    condition: (root + 1) / (2 * root),
    roundedSumIsOne: 1 + x === 1,
  };
}

export function sensorAt(delta, epsilon, direction) {
  const first = direction === 'closing' ? -epsilon : epsilon;
  const second = direction === 'together' ? first : -first;
  const difference = (first - second) / 2;
  return {
    sum: (first + second) / 2,
    difference,
    perturbedDifference: delta + difference,
    sumBound: epsilon,
    differenceBound: epsilon / delta,
  };
}

function drawCancellation(canvas, exponent) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const width = Math.max(250, canvas.clientWidth || 560);
  const height = 250;
  const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.scale(pixelRatio, pixelRatio);
  const left = 45;
  const right = width - 20;
  const top = 49;
  const bottom = height - 47;
  const x = power => left + (-1 - power) * (right - left) / 17;
  const y = ratio => bottom - ratio * (bottom - top) / 1.15;
  const threshold = x(Math.log10(2 ** -53));
  const { direct, rationalized } = cancellationAt(10 ** exponent);
  const strokeLine = (x1, y1, x2, y2) => {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  };
  const dot = (power, ratio, radius) => {
    context.beginPath();
    context.arc(x(power), y(ratio), radius, 0, 2 * Math.PI);
    context.fill();
  };

  context.fillStyle = '#f1f7f6';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#f8e8dd';
  context.fillRect(threshold, top, right - threshold, bottom - top);
  context.fillStyle = '#25374b';
  context.textAlign = 'left';
  context.font = '600 14px system-ui, sans-serif';
  context.fillText('Direct result ÷ rationalized result', left, 33);
  context.font = '13px system-ui, sans-serif';
  context.textAlign = 'right';
  context.strokeStyle = '#c7d7d6';
  context.lineWidth = 1;

  for (const ratio of [0, 0.25, 0.5, 0.75, 1]) {
    strokeLine(left, y(ratio), right, y(ratio));
    context.fillText(String(ratio), left - 10, y(ratio) + 6);
  }
  context.textAlign = 'center';
  for (const power of [-1, -5, -9, -13, -18]) {
    context.fillText(String(power).replace('-', '−'), x(power), bottom + 24);
  }
  context.fillText('log₁₀(x)', (left + right) / 2, height - 9);

  context.strokeStyle = '#397a70';
  context.lineWidth = 3;
  context.setLineDash([9, 6]);
  strokeLine(left, y(1), right, y(1));
  context.setLineDash([]);

  context.fillStyle = '#843e17';
  for (let power = -1; power >= -18; power -= 0.125) {
    const sample = cancellationAt(10 ** power);
    dot(power, sample.direct / sample.rationalized, 3);
  }
  context.strokeStyle = '#5c371f';
  context.lineWidth = 2;
  strokeLine(x(exponent), top, x(exponent), bottom);
  dot(exponent, direct / rationalized, 8);
  context.strokeStyle = '#ffffff';
  context.stroke();
}

const markup = `
<section class="example" aria-labelledby="@-rounding-heading">
  <h3 id="@-rounding-heading">When subtraction loses the result</h3>
  <p>Evaluate g(x) = √(1 + x) − 1 two ways in binary64. Compare the direct calculation with the rationalized form x/(√(1 + x) + 1).</p>
  <label for="@-exponent">Input exponent log₁₀(x)</label>
  <input id="@-exponent" type="range" min="-18" max="-1" step="0.25" value="-16">
  <canvas width="760" height="305" style="display:block;width:100%;height:auto;margin-top:12px" role="img" aria-label="Ratio of direct to rationalized results across input magnitudes. The ratio is near one for larger x, deviates around the rounding threshold and drops to zero for the smallest x."></canvas>
  <p class="meta">Dots sample input magnitudes. The dashed reference is agreement. Shading marks x ≤ 2⁻⁵³, where rounding to nearest makes 1 + x equal 1.</p>
  <p data-cancellation role="status"></p>
  <details>
    <summary>Why can the relative difference reach 100% when the condition number is near 1?</summary>
    <p>Near zero, g(x) is approximately x/2, so small relative changes to a positive input cause similarly small relative changes to the exact answer. The direct formula first rounds a quantity near 1, where the floating-point spacing has a larger scale than x. The rationalized formula carries x in the numerator. It is a stable binary64 reference on the range shown, so the comparison estimates error against the real-arithmetic result.</p>
  </details>
</section>
<section class="example" aria-labelledby="@-sensors-heading">
  <h3 id="@-sensors-heading">When the data limit the result</h3>
  <p>Two measured inputs are nominally s = 1 + δ and t = 1 − δ. Each measurement can shift by at most ε. Their nominal mean p = (s + t)/2 is 1 and their nominal half-difference d = (s − t)/2 is δ.</p>
  <div class="fields">
    <div><label for="@-gap">Nominal half-difference log₁₀(δ)</label>
      <input id="@-gap" type="range" min="-14" max="-1" step="1" value="-6"></div>
    <div><label for="@-noise">Measurement uncertainty log₁₀(ε)</label>
      <input id="@-noise" type="range" min="-14" max="-1" step="1" value="-8"></div>
  </div>
  <label for="@-direction">Measurement perturbation</label>
  <select id="@-direction">
    <option value="opposed">Opposite directions, s increases and t decreases</option>
    <option value="closing">Opposite directions, s decreases and t increases</option>
    <option value="together">Same direction, s and t both increase</option>
  </select>
  <p data-sensors role="status" style="margin-top:12px"></p>
  <p class="meta">These changes come directly from the perturbations. They isolate the sensitivity of the mathematical problem from floating-point rounding.</p>
  <details>
    <summary>Which direction attains each bound, and when can the half-difference change sign?</summary>
    <p>The same direction attains the mean’s bound. Opposite directions attain the half-difference’s bound. If ε = δ, the half-difference can reach zero. If ε &gt; δ, it can change sign when s decreases and t increases. Extra arithmetic precision cannot shrink these measurement bounds.</p>
  </details>
</section>
`;

let instance = 0;

export function mount(container) {
  const id = 'cs450-explorer-' + ++instance;
  const root = document.createElement('div');
  root.innerHTML = markup.replaceAll('@', id);
  const exponent = root.querySelector('#' + id + '-exponent');
  const canvas = root.querySelector('canvas');
  const cancellationOutput = root.querySelector('[data-cancellation]');
  const gap = root.querySelector('#' + id + '-gap');
  const noise = root.querySelector('#' + id + '-noise');
  const direction = root.querySelector('#' + id + '-direction');
  const sensorOutput = root.querySelector('[data-sensors]');

  function refreshCancellation() {
    const power = Number(exponent.value);
    const x = 10 ** power;
    const result = cancellationAt(x);
    exponent.setAttribute('aria-valuetext', 'x equals ' + format(x));
    cancellationOutput.textContent = [
      'x = ' + format(x),
      'direct = ' + format(result.direct),
      'rationalized = ' + format(result.rationalized),
      'relative difference = ' + format(100 * result.relativeDifference) + '%',
      'relative condition number ≈ ' + format(result.condition),
    ].join(' · ') + '. ' + (result.roundedSumIsOne
      ? 'The rounded value of 1 + x equals 1.'
      : 'The rounded value of 1 + x is greater than 1.');
    drawCancellation(canvas, power);
  }

  function refreshSensors() {
    const delta = 10 ** Number(gap.value);
    const epsilon = 10 ** Number(noise.value);
    const result = sensorAt(delta, epsilon, direction.value);
    gap.setAttribute('aria-valuetext', 'delta equals ' + format(delta));
    noise.setAttribute('aria-valuetext', 'epsilon equals ' + format(epsilon));
    sensorOutput.textContent = 'δ = ' + format(delta) + ' · ε = ' + format(epsilon)
      + '. This perturbation changes p by ' + format(result.sum) + ' and d by ' + format(result.difference)
      + '. The perturbed half-difference is ' + format(result.perturbedDifference)
      + '. Worst-case relative changes are ' + format(100 * result.sumBound)
      + '% for p and ' + format(100 * result.differenceBound) + '% for d.';
  }

  exponent.addEventListener('input', refreshCancellation);
  gap.addEventListener('input', refreshSensors);
  noise.addEventListener('input', refreshSensors);
  direction.addEventListener('change', refreshSensors);
  container.replaceChildren(root);
  refreshCancellation();
  refreshSensors();
}
