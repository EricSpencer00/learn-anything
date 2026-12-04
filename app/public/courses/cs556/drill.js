function seededInteger(moduleId, seed) {
  let state = 2_166_136_261;
  for (const character of `${moduleId}:${seed}`) {
    state = Math.imul(state ^ character.codePointAt(0), 16_777_619);
  }
  return (min, max) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return min + Math.floor(state / 2 ** 32 * (max - min + 1));
  };
}

const decimal = number => Number(number.toPrecision(9)).toString();
const matrix = rows => `[${rows.map(row => `[${row.join(', ')}]`).join(', ')}]`;
const vector = values => `(${values.join(', ')})`;
const sumSquares = values => values.reduce((sum, value) => sum + value ** 2, 0);
const problem = (prompt, expected, explanation) => ({prompt, expected, explanation});

const drills = {
  'sparse-residuals'(integer) {
    const x = [integer(-5, 5), integer(1, 7), integer(-6, -1)];
    const b = [integer(0, 7), integer(-9, -1), integer(2, 9)];
    const action = [2 * x[0] - x[1], -x[0] + 2 * x[1] - x[2], -x[1] + 2 * x[2]];
    const residual = b.map((value, i) => value - action[i]);
    const expected = sumSquares(residual);
    return problem(
      `Let T be the dimensionless Dirichlet Poisson stencil with diagonal 2 and neighboring entries −1. For x=${vector(x)} and b=${vector(b)}, compute the squared Euclidean residual ‖b−Tx‖₂².`,
      expected,
      `Put a zero just outside each end of x. Applying the three-point stencil gives Tx=${vector(action)}. Therefore r=b−Tx=${vector(residual)}. Squaring and summing its three entries gives ${expected}.`,
    );
  },

  stationary(integer) {
    const low = integer(1, 8);
    const high = low + integer(9, 38);
    const step = 2 / (low + high);
    const expected = (high - low) / (high + low);
    return problem(
      `An SPD operator has extreme eigenvalues ${low} and ${high}. Choose the constant Richardson step that minimizes the largest absolute error multiplier over the spectrum. Give the resulting worst-case multiplier magnitude.`,
      expected,
      `The worst modes occur at the two spectral endpoints. Equate 1−ω·${low} and −(1−ω·${high}) to find ω=2/${low + high}≈${decimal(step)}. The magnitudes at both ends then equal ${high - low}/${high + low}≈${decimal(expected)}.`,
    );
  },

  projection(integer) {
    const low = integer(1, 5);
    const high = integer(6, 14);
    const r1 = integer(2, 7);
    const r2 = integer(-6, -1);
    const inner = low * r1 ** 2 + high * r2 ** 2;
    const imageNormSquared = (low * r1) ** 2 + (high * r2) ** 2;
    const expected = inner / imageNormSquared;
    return problem(
      `Let A=diag(${low}, ${high}) and r=${vector([r1, r2])}. Restrict the update to x+αr and minimize the Euclidean norm of its residual. Find α.`,
      expected,
      `The updated residual is r−αAr. At the minimum it is orthogonal to Ar, so α=(Ar)ᵀr/‖Ar‖₂². Here Ar=${vector([low * r1, high * r2])}, giving α=${inner}/${imageNormSquared}≈${decimal(expected)}.`,
    );
  },

  cg(integer) {
    const low = integer(2, 9);
    const high = integer(11, 25);
    const b = [integer(1, 5), integer(-5, -1)];
    const numerator = sumSquares(b);
    const denominator = low * b[0] ** 2 + high * b[1] ** 2;
    const scaledResidual = [
      b[0] * (denominator - numerator * low),
      b[1] * (denominator - numerator * high),
    ];
    const squaredNumerator = sumSquares(scaledResidual);
    const expected = squaredNumerator / denominator ** 2;
    return problem(
      `Start conjugate gradients at x₀=0 for A=diag(${low}, ${high}) and b=${vector(b)}. Compute the squared Euclidean residual after one full CG step.`,
      expected,
      `The first direction p₀=r₀=b gives α₀=(bᵀb)/(bᵀAb)=${numerator}/${denominator}. Thus r₁=b−α₀Ab=${vector(scaledResidual)}/${denominator}. Its squared norm is ${squaredNumerator}/${denominator ** 2}≈${decimal(expected)}.`,
    );
  },

  gmres(integer) {
    const diagonal = integer(1, 8);
    const shear = integer(2, 11);
    const amplitude = integer(2, 6);
    const square = diagonal ** 2 + shear ** 2;
    const expected = amplitude ** 2 * shear ** 2 / square;
    return problem(
      `Use GMRES with x₀=0, A=${matrix([[diagonal, shear], [0, diagonal]])}, and b=${vector([0, amplitude])}. Compute the minimum squared residual norm after the first Arnoldi vector.`,
      expected,
      `The first Arnoldi vector is (0,1), so its image under A is ${vector([shear, diagonal])}. The first least-squares problem minimizes the squared distance from b to the line through that image. Its projection coefficient is ${diagonal * amplitude}/${square}. Subtracting the squared projected norm gives ${amplitude ** 2}−${(diagonal * amplitude) ** 2}/${square}≈${decimal(expected)}.`,
    );
  },

  preconditioning(integer) {
    const a1 = integer(3, 9);
    const a2 = integer(12, 23);
    const m1 = integer(2, 7);
    const m2 = integer(8, 13);
    const b = [integer(1, 7), integer(1, 7)];
    const z = [b[0] / m1, b[1] / m2];
    const numerator = b[0] * z[0] + b[1] * z[1];
    const denominator = a1 * z[0] ** 2 + a2 * z[1] ** 2;
    const expected = numerator / denominator;
    return problem(
      `Run the first step of diagonally preconditioned CG with A=diag(${a1}, ${a2}), M=diag(${m1}, ${m2}), b=${vector(b)}, and x₀=0. What step length α₀ multiplies the direction p₀=M⁻¹b?`,
      expected,
      `Start with r₀=b and z₀=M⁻¹r₀=(${b[0]}/${m1}, ${b[1]}/${m2}). The first PCG step is (r₀ᵀz₀)/(z₀ᵀAz₀). Using exact fractions for z₀ yields approximately ${decimal(numerator)}/${decimal(denominator)}≈${decimal(expected)}.`,
    );
  },

  schwarz(integer) {
    const residual = [integer(1, 9), integer(2, 7), integer(-8, -1)];
    const leftMiddle = residual[0] + 2 * residual[1];
    const rightMiddle = 2 * residual[1] + residual[2];
    const expected = (leftMiddle + rightMiddle) / 3;
    return problem(
      `Use additive Schwarz with overlapping blocks {1,2} and {2,3} on the order-three Dirichlet Poisson matrix. For residual ${vector(residual)}, compute the correction at node 2. Sum the block corrections without averaging them.`,
      expected,
      `Each local matrix is [[2,−1],[−1,2]], with inverse [[2,1],[1,2]]/3. The second component of the left solve is ${leftMiddle}/3, and the first component of the right solve is ${rightMiddle}/3. Both update node 2, so its correction is ${leftMiddle + rightMiddle}/3≈${decimal(expected)}.`,
    );
  },

  smoothing(integer) {
    const size = 2 * integer(4, 13) - 1;
    const mode = integer((size + 1) / 2, size);
    const weightNumerator = integer(4, 6);
    const sweeps = integer(1, 3);
    const angle = mode * Math.PI / (size + 1);
    const multiplier = 1 - weightNumerator / 6 * (1 - Math.cos(angle));
    const expected = multiplier ** sweeps;
    return problem(
      `For ${size} interior Dirichlet points, initialize the error to sine mode j=${mode}. What signed factor multiplies the amplitude after ${sweeps} weighted-Jacobi sweep(s) with ω=${weightNumerator}/6?`,
      expected,
      `The dimensionless stencil eigenvalue is 2−2 cos(${mode}π/${size + 1}). Dividing by the diagonal 2 gives the eigenvalue for the Jacobi correction. One sweep has signed factor 1−(${weightNumerator}/6)(1−cos(${mode}π/${size + 1}))≈${decimal(multiplier)}. Its ${sweeps}-th power is ${decimal(expected)}.`,
    );
  },

  'two-grid'(integer) {
    const error = [integer(-6, -1), integer(1, 7), integer(2, 8)];
    const [left, middle, right] = error;
    const remaining = [left - middle / 2, 0, right - middle / 2];
    const expected = 2 * sumSquares(remaining);
    return problem(
      `On three fine Dirichlet points with dimensionless Poisson operator T, interpolate one coarse point with p=(1/2,1,1/2). Starting from e=${vector(error)}, apply the exact Galerkin coarse correction with R=pᵀ and no smoothing. Find the squared T-energy of the remaining error.`,
      expected,
      `Tp=(0,1,0), so pᵀTp=1 and pᵀTe=${middle}. Subtracting ${middle}p leaves ${vector(remaining)}. Its middle entry is zero, so the neighbor cross terms vanish and the energy equals twice the sum of the squared end entries, or ${expected}.`,
    );
  },

  'v-cycle'(integer) {
    const dimension = integer(1, 3);
    const refinements = integer(2, 5);
    const children = integer(1, 2);
    const shrink = 2 ** dimension;
    const finest = shrink ** refinements;
    const work = Array.from({length: refinements + 1}, (_, i) => children ** i * finest / shrink ** i);
    const expected = work.reduce((sum, level) => sum + level, 0);
    return problem(
      `Use an idealized multigrid work model in ${dimension} dimension(s). The finest level has N=${finest} unknowns, coarsening divides N by ${shrink}, and the coarsest level has one unknown. Charge one unit per unknown per visit, including on the coarsest level. Each noncoarsest visit makes ${children} recursive call(s). What is the total work of one finest-level cycle?`,
      expected,
      `At depth ℓ there are ${children}^ℓ visits of size ${finest}/${shrink}^ℓ. The work per depth from finest through coarsest is ${work.join(', ')}. Their sum is ${expected} units.`,
    );
  },

  anisotropy(integer) {
    const inverse = integer(12, 100);
    const weightNumerator = integer(3, 5);
    const omega = weightNumerator / 6;
    const expected = 1 - 2 * omega / (inverse + 1);
    return problem(
      `For −uₓₓ−εuᵧᵧ take ε=1/${inverse} on a square grid. For the Fourier mode (θₓ,θᵧ)=(0,π), give the signed error multiplier of one point-Jacobi sweep with ω=${weightNumerator}/6.`,
      expected,
      `The x difference vanishes and the y difference gives symbol 4ε. The diagonal is 2(1+ε). The update multiplies the mode by 1−ω·4ε/[2(1+ε)]=1−(${weightNumerator}/6)·2/${inverse + 1}≈${decimal(expected)}. The strong x coupling in the diagonal limits damping of this y oscillation.`,
    );
  },

  amg(integer) {
    const edges = [integer(8, 15), integer(1, 3), integer(7, 15)];
    const weightNumerator = integer(2, 5);
    const omega = weightNumerator / 6;
    const [left, middle, right] = edges;
    const leftShift = omega * middle / (left + middle);
    const rightShift = omega * middle / (middle + right);
    const expected = left * leftShift ** 2 + middle * (1 - leftShift - rightShift) ** 2 + right * rightShift ** 2;
    return problem(
      `For a four-node path Laplacian with edge weights ${vector(edges)}, take the tentative interpolation column p=(1,1,0,0). Apply one Jacobi smoothing step p′=(I−ωD⁻¹A)p with ω=${weightNumerator}/6. Compute the graph energy p′ᵀAp′.`,
      expected,
      `Only the two nodes bordering the middle edge change. Define a=ω·${middle}/${left + middle} and b=ω·${middle}/${middle + right}. The column becomes (1,1−a,b,0). The weighted squared jumps give ${left}a²+${middle}(1−a−b)²+${right}b²≈${decimal(expected)}.`,
    );
  },

  capstone(integer) {
    const pcg = integer(24, 80);
    const savings = integer(29, 125);
    const cg = pcg + savings;
    const setup = integer(2, 7) * savings + integer(0, savings - 1);
    const expected = Math.floor(setup / savings) + 1;
    return problem(
      `The work model for a fixed operator assigns ${cg} units to a CG solve and ${pcg} units to a multigrid-preconditioned solve after a one-time setup costing ${setup}. What is the smallest whole number of right-hand sides for which the preconditioned approach costs strictly less in total?`,
      expected,
      `With m right-hand sides, the two totals are ${cg}m and ${setup}+${pcg}m. The preconditioned solver wins only when ${savings}m>${setup}. Thus the smallest qualifying m is floor(${setup}/${savings})+1=${expected}.`,
    );
  },
};

export function generate(moduleId, seed) {
  if (!Object.hasOwn(drills, moduleId)) return null;
  return drills[moduleId](seededInteger(moduleId, seed));
}
