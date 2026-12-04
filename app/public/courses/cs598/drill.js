function randomInteger(seed) {
  let state = 2166136261;
  for (const character of String(seed)) {
    state = Math.imul(state ^ character.codePointAt(0), 16777619);
  }
  return (low, high) => {
    state = (state + 0x6D2B79F5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    const unit = ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
    return low + Math.floor(unit * (high - low + 1));
  };
}

function exercise(prompt, expected, reasoning) {
  const numeric = Number(expected.toPrecision(12));
  return {
    prompt: prompt + ' Give a number, with at least eight significant digits if rounding is needed.',
    expected,
    explanation: reasoning + ' The result is ' + numeric + '.',
  };
}

const generators = {
  scaling(pick) {
    const baselineRanks = 2 ** pick(1, 4);
    const ranks = baselineRanks * 2 ** pick(2, 5);
    const ratio = ranks / baselineRanks;
    const ideal = 4 * pick(8, 40);
    const baselineTime = ideal * ratio;
    const overhead = pick(2, 22);
    const currentTime = ideal + overhead;
    return exercise(
      `A fixed global problem takes ${baselineTime} ms on ${baselineRanks} ranks and ${currentTime} ms on ${ranks} ranks. What is the strong-scaling efficiency relative to ${baselineRanks} ranks, expressed from 0 to 100?`,
      100 * baselineTime / (ratio * currentTime),
      `The rank count increases by ${ranks}/${baselineRanks} = ${ratio}. Ideal elapsed time is ${baselineTime}/${ratio} = ${ideal} ms. Actual efficiency in percent is 100 × ${ideal}/${currentTime}.`,
    );
  },

  node(pick) {
    const size = 8 * pick(2, 36);
    const peak = 32 * pick(6, 20);
    const bandwidth = 8 * pick(4, 16);
    const intensity = size / 12;
    return exercise(
      `For an ideal ${size}×${size} double-precision C = AB, count 2n³ FLOPs and 24n² bytes (two input reads and one output write per element, no write allocation). A processor sustains ${bandwidth} GB/s of memory bandwidth and has a compute limit of ${peak} GFLOP/s. What roofline ceiling applies in GFLOP/s?`,
      Math.min(peak, bandwidth * intensity),
      `Intensity is 2n³/(24n²) = ${size}/12 FLOP/byte. The bandwidth ceiling is ${bandwidth} × ${size}/12 GFLOP/s. Take the smaller of that value and the compute ceiling of ${peak} GFLOP/s.`,
    );
  },

  'mpi-messages'(pick) {
    const small = pick(1, 8);
    const large = small + pick(4, 30);
    const alpha = pick(3, 45) / 4;
    const beta = pick(1, 12) / 8;
    const smallRtt = 2 * (alpha + beta * small);
    const largeRtt = 2 * (alpha + beta * large);
    return exercise(
      `MPI ping-pong round trips take ${smallRtt} µs for ${small} KiB and ${largeRtt} µs for ${large} KiB. Assume each round trip is exactly two equal transfers, with one-way cost α + βm for payload m in KiB. What is the one-way startup latency α in µs?`,
      alpha,
      `First halve each round-trip time. The slope is (${largeRtt / 2} − ${smallRtt / 2})/(${large} − ${small}) = ${beta} µs/KiB. The intercept is ${smallRtt / 2} − ${beta} × ${small} µs.`,
    );
  },

  collectives(pick) {
    const ranks = 2 ** pick(3, 8);
    const partials = Array.from({length: pick(4, 7)}, () => pick(11, 190));
    const targetRank = pick(1, partials.length - 1);
    const localPrefix = pick(1, partials[targetRank]);
    return exercise(
      `A distributed scan runs on ${ranks} ranks numbered from zero. The first ${partials.length} chunk totals are [${partials.join(', ')}], and the rest of the chunks are empty. The local inclusive prefix at an entry on rank ${targetRank} is ${localPrefix}. What is the global inclusive prefix there?`,
      partials.slice(0, targetRank).reduce((sum, total) => sum + total, localPrefix),
      `An exclusive scan of the chunk totals gives rank ${targetRank} the sum from earlier ranks only, namely ${partials.slice(0, targetRank).join(' + ')}. Add the local prefix ${localPrefix} once.`,
    );
  },

  'fft-poisson'(pick) {
    const side = 2 ** pick(3, 7);
    const quarterModes = pick(1, 2);
    const k = side / 4;
    const l = quarterModes === 2 ? side / 4 : side / 2;
    const h = pick(1, 5) / 4;
    const amplitude = pick(3, 80);
    const symbolNumerator = quarterModes === 2 ? 4 : 6;
    return exercise(
      `A periodic ${side}×${side} grid has spacing h = ${h}. Solve the positive five-point Poisson equation −Δₕu = f in the mean-zero subspace. The forcing is a cosine product of amplitude ${amplitude} at integer frequency indices (${k}, ${l}). What is the solution amplitude in this mode?`,
      amplitude * h * h / symbolNumerator,
      `The discrete eigenvalue is [4 sin²(π × ${k}/${side}) + 4 sin²(π × ${l}/${side})]/h² = ${symbolNumerator}/h². The cosine product has zero mean. Divide the forcing amplitude by the eigenvalue: ${amplitude} × ${h}²/${symbolNumerator}.`,
    );
  },

  'dense-lu'(pick) {
    const bottomFirst = 2 ** pick(2, 6);
    const topFirst = bottomFirst / 4;
    const bottomSecond = 4 * pick(2, 12);
    const topSecond = pick(13, 33);
    return exercise(
      `Factor the matrix with rows (${topFirst}, ${topSecond}) and (${bottomFirst}, ${bottomSecond}) using partial pivoting in PA = LU, with unit diagonal in L. What is the second diagonal entry of U after the first elimination step?`,
      topSecond - topFirst / bottomFirst * bottomSecond,
      `Swap the rows to place the larger magnitude ${bottomFirst} on the diagonal. The multiplier is ${topFirst}/${bottomFirst}. Subtract its product with the first row from the second, giving U₂₂ = ${topSecond} − (${topFirst}/${bottomFirst}) × ${bottomSecond}.`,
    );
  },

  banded(pick) {
    const leftDiagonal = pick(2, 8);
    const rightDiagonal = pick(2, 8);
    const centerDiagonal = pick(5, 10);
    const edgeA = pick(1, 2);
    const edgeB = pick(1, 2);
    return exercise(
      `A symmetric tridiagonal matrix has diagonals (${leftDiagonal}, ${centerDiagonal}, ${rightDiagonal}), with coupling −${edgeA} between points 1 and 2 and −${edgeB} between points 2 and 3. Eliminate points 1 and 3, retaining point 2. What is the resulting 1×1 Schur-complement coefficient?`,
      centerDiagonal - (edgeA * edgeA / leftDiagonal + edgeB * edgeB / rightDiagonal),
      `The eliminated block is diagonal because points 1 and 3 have no direct coupling. Each elimination subtracts the squared edge coefficient divided by the eliminated pivot. The coefficient is ${centerDiagonal} − ${edgeA}²/${leftDiagonal} − ${edgeB}²/${rightDiagonal}.`,
    );
  },

  routing(pick) {
    const ranks = 2 ** pick(3, 7);
    const source = pick(0, ranks - 1);
    const destination = (source + pick(1, ranks - 1)) % ranks;
    const records = pick(7, 41);
    const mask = source ^ destination;
    const stages = mask.toString(2).replaceAll('0', '').length;
    return exercise(
      `A power-of-two crystal router runs on ${ranks} ranks. Rank ${source} has ${records} records for rank ${destination}. A record crosses one edge for each mismatched destination bit. How many record hops do these records contribute in total? Count each record at each crossed edge, even if records share a message.`,
      records * stages,
      `The exclusive-or of the rank IDs is ${mask}, or ${mask.toString(2)} in binary. Its ${stages} one bits count the stages crossing an edge. Multiply ${stages} by ${records} to count record hops.`,
    );
  },

  halos(pick) {
    const local = [2 ** pick(2, 6), 2 ** pick(2, 6), 2 ** pick(2, 6)];
    const exchange = pick(1, 3);
    const bytes = 4 * pick(1, 4);
    const cells = local.reduce((product, side) => product * side, 1);
    const faces = local.slice(0, exchange).map(side => cells / side);
    return exercise(
      `A rank owns ${local.join(' × ')} cells along (x,y,z) of a periodic seven-point stencil. The split axes are ${['x', 'y', 'z'].slice(0, exchange).join(', ')}. Along split axes, send both faces; no faces are sent along other axes. Each face entry has ${bytes} bytes. What is the total sent halo payload in bytes per rank, excluding headers and receives?`,
      2 * bytes * faces.reduce((sum, face) => sum + face, 0),
      `There are ${cells} owned cells. The face areas are volume divided by the corresponding side, giving ${faces.join(', ')} cells for the split axes. Send two faces per split axis and multiply by ${bytes} bytes per entry.`,
    );
  },

  cg(pick) {
    const first = pick(1, 6);
    const second = first + pick(1, 12);
    const rhs = [pick(1, 9), pick(1, 9)];
    const squares = rhs.map(entry => entry ** 2);
    const numerator = squares[0] + squares[1];
    const denominator = first * squares[0] + second * squares[1];
    return exercise(
      `For the SPD system A = diag(${first}, ${second}), b = (${rhs.join(', ')}), start unpreconditioned conjugate gradients from x₀ = 0. What is the first step length α₀?`,
      numerator / denominator,
      `The initial residual and search direction both equal b. Thus r₀ᵀr₀ = ${rhs[0]}² + ${rhs[1]}² = ${numerator}, and p₀ᵀAp₀ = ${first} × ${rhs[0]}² + ${second} × ${rhs[1]}² = ${denominator}. Divide the two dot products in that order.`,
    );
  },

  multigrid(pick) {
    const dimensions = pick(2, 3);
    const levels = pick(2, 5);
    const fine = 2 ** (levels + pick(1, 4));
    const sweeps = pick(1, 4);
    const sizes = Array.from({ length: levels }, (_, i) => (fine / 2 ** i) ** dimensions);
    return exercise(
      `A ${dimensions}D multigrid hierarchy has ${levels} levels, including the fine grid, with ${fine} unknowns per axis on the fine grid. Every coarsening halves every axis exactly. Count ${sweeps} sweep(s) per level, including the coarsest, with one visit per unknown per sweep. How many total unknown visits are there?`,
      sweeps * sizes.reduce((sum, size) => sum + size, 0),
      `The number of unknowns falls by a factor of ${2 ** dimensions} at each coarsening. Level sizes are ${sizes.join(', ')}. Add them and multiply the sum by ${sweeps} sweeps per level.`,
    );
  },

  sorting(pick) {
    const ranks = 2 ** pick(2, 5);
    const ideal = 5 * pick(18, 72);
    const extra = pick(7, ideal);
    const minimum = ideal * 2 + extra;
    return exercise(
      `A bucket sort assigns ${ranks * ideal} integer keys to ${ranks} ranks. Its splitter rule sends all ${minimum} copies of one hot key to the same rank. Based only on this information, what lower bound on maximum final load divided by mean final load is forced by the hot key?`,
      minimum / ideal,
      `The mean final load is ${ranks * ideal}/${ranks} = ${ideal}. At least ${minimum} records land on one rank, even before counting other keys assigned there. Divide that guaranteed load by the mean.`,
    );
  },

  capstone(pick) {
    const fastPerSolve = pick(3, 20);
    const gap = pick(2, 15);
    const slowPerSolve = fastPerSolve + gap;
    const cheapSetup = pick(8, 35);
    const expensiveSetup = cheapSetup + pick(15, 120);
    return exercise(
      `Two verified solvers meet the same residual target. The FFT solver costs ${expensiveSetup} ms to set up and ${fastPerSolve} ms per right-hand side. The iterative solver costs ${cheapSetup} ms to set up and ${slowPerSolve} ms per right-hand side. For one fixed operator and a reusable setup, what is the smallest positive integer number of right-hand sides for which the FFT solver is strictly faster?`,
      Math.floor((expensiveSetup - cheapSetup) / gap) + 1,
      `Each solve saves ${gap} ms after setup, and the FFT method pays ${expensiveSetup - cheapSetup} ms more up front. Find the first integer r with ${gap}r > ${expensiveSetup - cheapSetup}. If the threshold is already an integer, equality is a tie and requires one more right-hand side.`,
    );
  },
};

export function generate(moduleId, seed) {
  if (!Object.hasOwn(generators, moduleId)) return null;
  return generators[moduleId](randomInteger(seed));
}
