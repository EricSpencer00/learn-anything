const weightOptions = [
  ['0', '0 · no smoothing'],
  ['0.3333333333333333', '1/3'],
  ['0.6666666666666666', '2/3'],
  ['1', '1'],
];

const stageNames = ['Initial error', 'After presmoothing', 'After coarse correction', 'After postsmoothing'];
const colors = ['#40566e', '#9b4118', '#20599a', '#176750'];

function sineMode(size, mode) {
  return Array.from({length: size}, (_, i) => Math.sin(Math.PI * mode * (i + 1) / (size + 1)));
}

function applyPoisson(values) {
  return values.map((value, i) => 2 * value - (values[i - 1] ?? 0) - (values[i + 1] ?? 0));
}

function prolong(values) {
  return Array.from({length: 2 * values.length + 1}, (_, i) => {
    const coarse = Math.floor(i / 2);
    if (i % 2 === 1) return values[coarse];
    return ((values[coarse - 1] ?? 0) + (values[coarse] ?? 0)) / 2;
  });
}

function solveCoarse(rhs) {
  // Thomas elimination for T_c/4 with zero boundary values.
  const diagonals = [];
  const reduced = [];
  for (let i = 0; i < rhs.length; i++) {
    const previousPivot = diagonals[i - 1];
    diagonals[i] = i === 0 ? 2 : 2 - 1 / previousPivot;
    reduced[i] = 4 * rhs[i] + (i === 0 ? 0 : reduced[i - 1] / previousPivot);
  }
  const solution = Array(rhs.length);
  for (let i = rhs.length - 1; i >= 0; i--) {
    solution[i] = (reduced[i] + (solution[i + 1] ?? 0)) / diagonals[i];
  }
  return solution;
}

function dot(left, right) {
  return left.reduce((sum, value, i) => sum + value * right[i], 0);
}

export function simulate({size, initial, omega, sweeps}) {
  const low = sineMode(size, 1);
  const high = sineMode(size, size);
  const presets = {
    low,
    high,
    mixed: low.map((value, i) => value + high[i]),
    coarse: prolong(sineMode((size - 1) / 2, 1)),
  };

  function smooth(error) {
    for (let step = 0; step < sweeps; step++) {
      const residual = applyPoisson(error);
      error = error.map((value, i) => value - omega * residual[i] / 2);
    }
    return error;
  }

  const before = presets[initial];
  const presmoothed = smooth(before);
  const residual = applyPoisson(presmoothed);
  const coarseResidual = [];
  for (let i = 1; i < size; i += 2) {
    coarseResidual.push((residual[i - 1] + 2 * residual[i] + residual[i + 1]) / 4);
  }

  const correction = prolong(solveCoarse(coarseResidual));
  const corrected = presmoothed.map((value, i) => value - correction[i]);
  const stages = [before, presmoothed, corrected, smooth(corrected)].map(values => {
    const action = applyPoisson(values);
    return {
      values,
      energy: dot(values, action),
      low: dot(values, low) / dot(low, low),
      high: dot(values, high) / dot(high, high),
      residual: Math.sqrt(dot(action, action)),
    };
  });

  const removedDuringSmoothing = stages[0].energy - stages[1].energy;
  const removedDuringCorrection = stages[1].energy - stages[2].energy;
  let winner = 'tie';
  if (Math.abs(removedDuringSmoothing - removedDuringCorrection) > 1e-12 * stages[0].energy) {
    winner = removedDuringSmoothing > removedDuringCorrection ? 'smooth' : 'coarse';
  }
  const gain = mode => (1 - omega * (1 - Math.cos(Math.PI * mode / (size + 1)))) ** sweeps;
  return {stages, removedDuringSmoothing, removedDuringCorrection, winner, lowGain: gain(1), highGain: gain(size)};
}

function element(document, tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function addSelect(document, parent, label, options, initial) {
  const wrapper = element(document, 'label', label);
  const control = element(document, 'select');
  for (const [value, caption] of options) {
    const option = element(document, 'option', caption);
    option.value = value;
    control.append(option);
  }
  control.value = initial;
  wrapper.append(control);
  parent.append(wrapper);
  return control;
}

function format(value) {
  if (Math.abs(value) < 1e-13) return '0';
  return Number(value.toPrecision(5)).toString();
}

function drawStage(canvas, values, color, max) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const {width, height} = canvas;
  const x = i => 12 + i * (width - 24) / (values.length + 1);
  const y = value => height / 2 - value * (height / 2 - 12) / max;
  context.clearRect(0, 0, width, height);
  context.beginPath();
  context.strokeStyle = '#b6c4c9';
  context.moveTo(x(0), y(0));
  context.lineTo(x(values.length + 1), y(0));
  context.stroke();
  context.beginPath();
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.moveTo(x(0), y(0));
  values.forEach((value, i) => context.lineTo(x(i + 1), y(value)));
  context.lineTo(x(values.length + 1), y(0));
  context.stroke();
  context.fillStyle = color;
  values.forEach((value, i) => {
    context.beginPath();
    context.arc(x(i + 1), y(value), 2.5, 0, 2 * Math.PI);
    context.fill();
  });
}

export function mount(container) {
  const document = container.ownerDocument;
  const section = element(document, 'section');
  section.className = 'panel';
  const heading = element(document, 'h2', 'Two-grid error experiment');
  const intro = element(document, 'p', 'Track an error on a 1D Dirichlet Poisson grid. Weighted Jacobi damps sine modes, and the coarse solve removes error the coarse grid can represent. Predict which of the first two stages will remove more squared energy.');
  const form = element(document, 'form');
  const fields = element(document, 'div');
  fields.className = 'fields';
  const size = addSelect(document, fields, 'Fine grid interior points', [['7', '7'], ['15', '15'], ['31', '31']], '15');
  const initial = addSelect(document, fields, 'Initial error', [
    ['mixed', 'Equal amplitudes of lowest and highest sine modes'],
    ['low', 'Lowest sine mode only'],
    ['high', 'Highest sine mode only'],
    ['coarse', 'Interpolated coarse-grid sine mode'],
  ], 'mixed');
  const omega = addSelect(document, fields, 'Jacobi weight', weightOptions, '0.6666666666666666');
  const sweeps = addSelect(document, fields, 'Sweeps before and after correction', [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3']], '1');
  const prediction = addSelect(document, fields, 'Which removes more squared energy?', [
    ['', 'Choose a prediction'],
    ['smooth', 'Presmoothing'],
    ['coarse', 'Coarse correction'],
    ['tie', 'Both remove the same amount'],
  ], '');
  prediction.required = true;
  const run = element(document, 'button', 'Check prediction');
  run.type = 'submit';

  const feedback = element(document, 'p');
  feedback.className = 'reply';
  feedback.setAttribute('role', 'status');
  const result = element(document, 'div');
  result.hidden = true;
  const gains = element(document, 'p');
  const plots = element(document, 'div');
  plots.className = 'fields';

  const table = element(document, 'table');
  const caption = element(document, 'caption', 'Error measurements at every stage');
  const header = element(document, 'thead');
  const headerRow = element(document, 'tr');
  for (const text of ['Stage', 'Squared energy', 'Residual norm', 'Lowest mode', 'Highest mode']) {
    const cell = element(document, 'th', text);
    cell.scope = 'col';
    headerRow.append(cell);
  }
  header.append(headerRow);
  const body = element(document, 'tbody');
  table.append(caption, header, body);
  const tableContainer = element(document, 'div');
  tableContainer.style.overflowX = 'auto';
  tableContainer.append(table);
  const notes = element(document, 'p', 'Squared energy is eᵀTe and the residual norm is ‖Te‖₂. Mode columns show signed sine coefficients. The coarse correction uses linear interpolation, full weighting, and the exact Galerkin coarse solve.');
  result.append(gains, plots, tableContainer, notes);
  form.append(fields, run);
  section.append(heading, intro, form, feedback, result);
  container.append(section);

  form.addEventListener('change', () => {
    if (!result.hidden) {
      result.hidden = true;
      feedback.textContent = 'Settings changed. Check a new prediction to see the updated run.';
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!prediction.value) return;
    const data = simulate({size: Number(size.value), initial: initial.value, omega: Number(omega.value), sweeps: Number(sweeps.value)});
    const outcome = {
      smooth: 'Presmoothing removed more squared energy.',
      coarse: 'Coarse correction removed more squared energy.',
      tie: 'Both stages removed the same squared energy to numerical precision.',
    }[data.winner];
    feedback.textContent = [
      prediction.value === data.winner ? 'Prediction matched.' : 'Prediction missed.',
      outcome,
      `Presmoothing removed ${format(data.removedDuringSmoothing)} and coarse correction removed ${format(data.removedDuringCorrection)}.`,
    ].join(' ');
    gains.textContent = `Jacobi alone multiplies the lowest mode by ${format(data.lowGain)} and the highest mode by ${format(data.highGain)} over the selected sweeps. Try the interpolated coarse-grid mode with zero sweeps to isolate exact coarse correction.`;
    const max = Math.max(...data.stages.flatMap(stage => stage.values.map(Math.abs)), 1e-13);
    plots.replaceChildren();
    body.replaceChildren();
    data.stages.forEach((stage, i) => {
      const plot = element(document, 'figure');
      plot.style.margin = '8px 0';
      const label = element(document, 'figcaption', stageNames[i]);
      const canvas = element(document, 'canvas');
      canvas.width = 440;
      canvas.height = 110;
      canvas.style.width = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      plot.append(label, canvas);
      plots.append(plot);
      drawStage(canvas, stage.values, colors[i], max);

      const row = element(document, 'tr');
      const name = element(document, 'th', stageNames[i]);
      name.scope = 'row';
      row.append(name);
      for (const value of [stage.energy, stage.residual, stage.low, stage.high]) row.append(element(document, 'td', format(value)));
      body.append(row);
    });
    result.hidden = false;
  });
}
