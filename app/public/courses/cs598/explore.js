const PEAK_GFLOPS = 500;
const MEMORY_GBPS = 80;
const LINK_GBPS = 8;
const MEMORY_BYTES = 64;
const HALO_BYTES = 8;

function processGrid(ranks, dimensions) {
  const grid = [1, 1, 1];
  for (let bit = 0; bit < Math.log2(ranks); bit++) grid[bit % dimensions] *= 2;
  return grid;
}

export function predictStep(side, dimensions, ranks, latency, flopsPerCell) {
  const grid = processGrid(ranks, dimensions);
  const local = grid.map(parts => side / parts);
  const cells = local[0] * local[1] * local[2];
  let messages = 0;
  let haloBytes = 0;
  for (let axis = 0; axis < grid.length; axis++) {
    if (grid[axis] === 1) continue;
    messages += 2;
    haloBytes += 2 * HALO_BYTES * cells / local[axis];
  }
  const compute = cells * flopsPerCell / (PEAK_GFLOPS * 1000);
  const memory = cells * MEMORY_BYTES / (MEMORY_GBPS * 1000);
  const startup = messages * latency;
  const transfer = haloBytes / (LINK_GBPS * 1000);
  const baseline = Math.max(
    side ** 3 * flopsPerCell / (PEAK_GFLOPS * 1000),
    side ** 3 * MEMORY_BYTES / (MEMORY_GBPS * 1000),
  );
  const total = Math.max(compute, memory) + startup + transfer;
  return {
    ranks, grid, local, cells, messages, haloBytes, compute, memory,
    startup, transfer, baseline, total, efficiency: baseline / (ranks * total),
  };
}

const number = (value, digits = 3) => value.toLocaleString('en-US', { maximumFractionDigits: digits });
const usec = value => value > 0 && value < 0.001 ? value.toExponential(2) : number(value);
const percent = value => number(value * 100, 1) + '%';

function plot(points, selected) {
  const left = 61;
  const right = 649;
  const top = 21;
  const bottom = 195;
  const baseline = points[0].baseline;
  const timeFloor = Math.floor(Math.log10(baseline / points.at(-1).ranks));
  const timeCeiling = Math.ceil(Math.log10(Math.max(...points.map(point => point.total))));
  const range = Math.max(1, timeCeiling - timeFloor);
  const x = ranks => left + (right - left) * Math.log2(ranks) / Math.log2(points.at(-1).ranks);
  const y = total => bottom - (bottom - top) * (Math.log10(total) - timeFloor) / range;
  const polyline = value => points.map(point => `${x(point.ranks)},${y(value(point))}`).join(' ');
  const yTicks = Array.from({length: range + 1}, (_, i) => 10 ** (i + timeFloor));
  const xTicks = points.filter((point, i) => i % 2 === 0 || i === points.length - 1);
  return `
    <svg viewBox="0 0 680 247" role="img" aria-label="Log-scale strong scaling chart. At ${selected.ranks} ranks, modeled time is ${usec(selected.total)} microseconds and ideal time is ${usec(baseline / selected.ranks)} microseconds. The values also appear in the table.">
      <text x="10" y="12" class="hpc-axis">Time (µs, log scale)</text>
      ${yTicks.map(total => `
        <line x1="${left}" y1="${y(total)}" x2="${right}" y2="${y(total)}" stroke="#cbdad9"/>
        <text x="${left - 9}" y="${y(total) + 4}" text-anchor="end" class="hpc-axis">${usec(total)}</text>
      `).join('')}
      ${xTicks.map(point => `<text x="${x(point.ranks)}" y="214" text-anchor="middle" class="hpc-axis">${number(point.ranks, 0)}</text>`).join('')}
      <text x="355" y="237" text-anchor="middle" class="hpc-axis">MPI ranks (log₂ scale)</text>
      <polyline points="${polyline(point => baseline / point.ranks)}" fill="none" stroke="#64748b" stroke-width="2.25" stroke-dasharray="6 5"/>
      <polyline points="${polyline(point => point.total)}" fill="none" stroke="#12746d" stroke-width="3" stroke-linejoin="round"/>
      ${points.map(point => `<circle cx="${x(point.ranks)}" cy="${y(point.total)}" r="3" fill="#12746d"/>`).join('')}
      <circle cx="${x(selected.ranks)}" cy="${y(selected.total)}" r="6" fill="#fff" stroke="#12746d" stroke-width="3"/>
    </svg>`;
}

export function mount(container) {
  container.innerHTML = `
    <style>
      .hpc-explorer {color:#18243a; container-type:inline-size}
      .hpc-explorer h3 {margin:0 0 7px}
      .hpc-explorer p {margin:0 0 12px}
      .hpc-controls {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px 15px;margin:13px 0 18px}
      .hpc-controls label, .hpc-predict label {margin:0}
      .hpc-controls input, .hpc-controls select, .hpc-predict input {margin-top:4px}
      .hpc-explorer figure {margin:0 0 16px;background:#f3f8f7;border:1px solid #d5e4e0;border-radius:10px;padding:10px}
      .hpc-explorer svg {display:block;width:100%;height:auto}
      .hpc-axis {fill:#395162;font-size:13px;font-weight:550}
      .hpc-legend {display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;font-size:.86rem}
      .hpc-legend span::before {display:inline-block;content:"";width:1.6em;border-top:3px solid #12746d;vertical-align:middle;margin-right:.45em}
      .hpc-legend span:nth-child(2)::before {border-top:2px dashed #64748b}
      .hpc-summary {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(115px,100%),1fr));gap:10px;margin:14px 0}
      .hpc-summary div {background:#edf5f2;padding:9px 12px;border-radius:7px}
      .hpc-summary dt {font-size:.8em;color:#395162}
      .hpc-summary dd {font-weight:650;font-size:1.1em;margin:0}
      .hpc-phases {display:grid;gap:7px;margin:10px 0 15px;font-size:.91em}
      .hpc-phase {display:grid;grid-template-columns:8.1em minmax(3em,1fr) 5.6em;align-items:center;gap:7px}
      .hpc-phase span:last-child{text-align:right}
      .hpc-phase progress {width:100%;height:13px;accent-color:#12746d}
      .hpc-phase:nth-child(2) progress {accent-color:#926220}
      .hpc-phase:nth-child(3) progress {accent-color:#4768a0}
      .hpc-predict {display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin:10px 0}
      .hpc-predict label {flex:1 1 210px}
      .hpc-predict-result {min-height:1.55em}
      .hpc-table {overflow:auto}
      .hpc-table table {width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}
      .hpc-table th,.hpc-table td {padding:5px 8px;text-align:right;border-bottom:1px solid #d5e4e0}
      .hpc-table tr.hpc-selected {background:#edf5f2;font-weight:650}
    </style>
    <section class="hpc-explorer" aria-label="Strong-scaling explorer">
      <h3>Strong-scaling explorer</h3>
      <p>Hold the global grid fixed and add ranks. Compare the resulting step time with ideal scaling from one rank.</p>
      <div class="hpc-controls">
        <label>Global grid
          <select data-control="side">
            <option value="32">32³ cells</option>
            <option value="64">64³ cells</option>
            <option value="128" selected>128³ cells</option>
            <option value="256">256³ cells</option>
          </select>
        </label>
        <label>Decomposition
          <select data-control="dimensions">
            <option value="1">Slabs · 1 axis</option>
            <option value="2">Pencils · 2 axes</option>
            <option value="3" selected>Blocks · 3 axes</option>
          </select>
        </label>
        <label>Message latency (µs)
          <input data-control="latency" type="number" min="0" max="50" step="any" value="2" required>
        </label>
        <label>Work per cell
          <select data-control="flops">
            <option value="8" selected>8 FLOPs</option>
            <option value="128">128 FLOPs</option>
            <option value="512">512 FLOPs</option>
            <option value="4096">4,096 FLOPs</option>
          </select>
        </label>
        <label>Inspect ranks
          <select data-control="ranks"></select>
        </label>
      </div>

      <figure>
        <div data-output="plot"></div>
        <figcaption class="hpc-legend"><span>Modeled step</span><span>Ideal one-rank time ÷ ranks</span></figcaption>
      </figure>

      <div data-output="point"></div>

      <div class="hpc-challenge">
        <h3>Check a prediction</h3>
        <p data-output="challenge"></p>
        <form class="hpc-predict">
          <label>Predicted message latency (µs)
            <input name="prediction" type="number" inputmode="decimal" min="0" step="any" required>
          </label>
          <button type="submit">Check</button>
        </form>
        <p class="hpc-predict-result" aria-live="polite"></p>
      </div>

      <details>
        <summary>Model and assumptions</summary>
        <p>Every rank owns an equal rectangular block. Successive rank doublings cycle through the selected axes. The sweep stops at 4,096 ranks or when another doubling would leave a block empty. The grid is periodic. Each split axis contributes two face messages with 8 bytes per face cell. Unsplit axes use only local data. If an axis has two ranks, its two faces still count as separate messages to the same peer.</p>
        <p>Local work takes the larger of FLOPs ÷ 500 GFLOP/s and bytes ÷ 80 GB/s, with 64 bytes of local memory traffic per cell. These sustained rates apply independently per rank. The model shows the effect of increasing arithmetic intensity while holding local traffic fixed.</p>
        <p>Exchange takes message count × startup latency plus total halo bytes ÷ 8 GB/s. Each directional send is paired with a receive at no additional modeled cost. The model assumes serialized face exchanges, no computation/communication overlap, and no interference among ranks. Time to complete one modeled step excludes packing outside the stated traffic, collectives, and iteration-count changes.</p>
        <p>For durations in microseconds, a rate of 1 GB/s is 1,000 bytes/µs, and a rate of 1 GFLOP/s is 1,000 FLOPs/µs. Strong efficiency is one-rank time ÷ (ranks × modeled step time).</p>
      </details>
      <details>
        <summary>View modeled scaling data</summary>
        <div class="hpc-table" data-output="table"></div>
      </details>
    </section>`;

  const input = name => container.querySelector(`[data-control="${name}"]`);
  const output = name => container.querySelector(`[data-output="${name}"]`);
  const form = container.querySelector('form');
  const prediction = form.elements.namedItem('prediction');
  const feedback = container.querySelector('.hpc-predict-result');
  let selectedRanks = 64;
  let selected;
  let rankLimit = 0;

  function render() {
    const side = +input('side').value;
    const dimensions = +input('dimensions').value;
    const flops = +input('flops').value;
    const latency = input('latency');
    if (!latency.validity.valid) return;
    const maxRanks = Math.min(side ** dimensions, 4096);
    const points = [];
    for (let ranks = 1; ranks <= maxRanks; ranks *= 2) {
      points.push(predictStep(side, dimensions, ranks, +latency.value, flops));
    }
    if (maxRanks !== rankLimit) {
      rankLimit = maxRanks;
      selectedRanks = Math.min(selectedRanks, maxRanks);
      input('ranks').innerHTML = points.map(point => `<option value="${point.ranks}">${number(point.ranks, 0)}</option>`).join('');
      input('ranks').value = selectedRanks;
    }
    selected = points.find(point => point.ranks === selectedRanks);
    const bound = selected.memory > selected.compute ? 'Memory bandwidth' :
      selected.memory < selected.compute ? 'Compute throughput' : 'At the ridge point';
    const intensity = flops / MEMORY_BYTES;
    const phases = [
      [bound, Math.max(selected.compute, selected.memory)],
      ['Message startup', selected.startup],
      ['Halo transfer', selected.transfer],
    ];
    output('plot').innerHTML = plot(points, selected);
    output('point').innerHTML = `
      <dl class="hpc-summary">
        <div><dt>Process grid</dt><dd>${selected.grid.join(' × ')}</dd></div>
        <div><dt>Cells per rank</dt><dd>${number(selected.cells, 0)}</dd></div>
        <div><dt>Modeled step</dt><dd>${usec(selected.total)} µs</dd></div>
        <div><dt>Strong efficiency</dt><dd>${percent(selected.efficiency)}</dd></div>
      </dl>
      <p>${selected.local.join(' × ')} local cells per axis · ${selected.messages} messages/rank · ${number(selected.haloBytes, 0)} halo bytes/rank</p>
      <div class="hpc-phases">
        ${phases.map(([label, value]) => `<div class="hpc-phase">
          <span>${label}</span>
          <progress value="${value}" max="${selected.total}" aria-label="${label} share of step time"></progress>
          <span>${usec(value)} µs</span>
        </div>`).join('')}
      </div>
      <p>Local phase uses max(${usec(selected.compute)} µs compute, ${usec(selected.memory)} µs memory). Intensity is ${number(intensity)} FLOPs/byte, with a ridge point at ${number(PEAK_GFLOPS / MEMORY_GBPS)} FLOPs/byte.</p>`;

    output('challenge').textContent = selected.messages ?
      `At ${selectedRanks} ranks, what latency per message makes startup and halo transfer take the same time? Give an answer within 2%.` :
      'Select more than one rank to compare message startup and halo transfer.';
    prediction.disabled = selected.messages === 0;
    form.querySelector('button').disabled = prediction.disabled;
    prediction.value = '';
    feedback.textContent = '';

    output('table').innerHTML = `<table aria-label="Modeled scaling points">
      <thead><tr><th scope="col">Ranks</th><th scope="col">Local (µs)</th><th scope="col">Startup (µs)</th><th scope="col">Transfer (µs)</th><th scope="col">Total (µs)</th><th scope="col">Efficiency</th></tr></thead>
      <tbody>${points.map(point => `<tr class="${point === selected ? 'hpc-selected' : ''}">
        <th scope="row">${number(point.ranks, 0)}</th><td>${usec(Math.max(point.compute, point.memory))}</td>
        <td>${usec(point.startup)}</td><td>${usec(point.transfer)}</td><td>${usec(point.total)}</td><td>${percent(point.efficiency)}</td>
      </tr>`).join('')}</tbody></table>`;
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (prediction.disabled || !prediction.validity.valid) return;
    const target = selected.transfer / selected.messages;
    const correct = Math.abs(+prediction.value - target) <= 0.02 * target;
    const comparison = selected.startup > selected.transfer ? 'startup takes longer' :
      selected.startup < selected.transfer ? 'halo transfer takes longer' : 'they take equal time';
    feedback.textContent = `${correct ? 'Within 2%.' : 'Outside 2%.'} Divide ${usec(selected.transfer)} µs of transfer by ${selected.messages} messages to get ${usec(target)} µs per message. At your current setting, ${comparison}.`;
  });

  container.querySelector('.hpc-controls').addEventListener('input', event => {
    if (event.target === input('ranks')) selectedRanks = +event.target.value;
    render();
  });
  render();
}
