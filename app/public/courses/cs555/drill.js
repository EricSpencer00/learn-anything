function randomIntegers(moduleId, seed) {
  let state = 2166136261;
  for (const character of moduleId + ':' + String(seed)) {
    state = Math.imul(state ^ character.codePointAt(0), 16777619);
  }
  return (min, max) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = Math.imul(state ^ (state >>> 15), 1 | state);
    word ^= word + Math.imul(word ^ (word >>> 7), 61 | word);
    return min + ((word ^ (word >>> 14)) >>> 0) % (max - min + 1);
  };
}

export function generate(moduleId, seed) {
  const int = randomIntegers(moduleId, seed);
  switch (moduleId) {
    case 'poisson-stencils': {
      const scale = int(1, 9);
      const cells = 2 * int(2, 8);
      const h = 1 / cells;
      return {
        prompt: 'Solve −u″=f on [0,1] with exact solution u=' + scale + 'x⁴ and exact Dirichlet data. The centered difference uses ' + cells + ' equal cells. What is the signed error U−u at x=1/2?',
        expected: scale * h * h / 4,
        explanation: 'The stencil applied to the exact u gives f−2·' + scale + 'h². The discrete error solves Aₕe=2·' + scale + 'h² and vanishes at the endpoints. The stencil differentiates x(1−x) exactly, so e=' + scale + 'h²x(1−x), giving ' + scale + '/(4·' + cells + '²).',
      };
    }
    case 'tensor-products': {
      const nx = 2 * int(2, 7) - 1;
      const ny = 2 * int(2, 7) - 1;
      const lx = int(1, 4);
      const ly = int(1, 4);
      return {
        prompt: 'A Dirichlet Poisson grid on [0,' + lx + '] × [0,' + ly + '] has ' + nx + ' × ' + ny + ' interior nodes. Find the positive eigenvalue of the eigenmode with wave numbers ' + ((nx + 1) / 2) + ' and ' + ((ny + 1) / 2) + '.',
        expected: 2 * (((nx + 1) / lx) ** 2 + ((ny + 1) / ly) ** 2),
        explanation: 'Both sine arguments in the discrete eigenvalue formula are π/4. Each directional eigenvalue is 2/h², with spacing equal to the side length divided by the number of interior nodes plus one. The Kronecker sum adds these two eigenvalues.',
      };
    }
    case 'heat-time': {
      const magnitude = 2 * int(2, 15);
      const steps = int(2, 5);
      const gain = (2 - magnitude) / (2 + magnitude);
      return {
        prompt: 'A diffusion eigenmode starts at amplitude 1 and has z=−' + magnitude + ' at every Crank–Nicolson step. Find its signed amplitude after ' + steps + ' steps.',
        expected: gain ** steps,
        explanation: 'The Crank–Nicolson gain is (2+z)/(2−z) = ' + (2 - magnitude) + '/' + (2 + magnitude) + '. Raise that signed gain to power ' + steps + '.',
      };
    }
    case 'split-diffusion': {
      const stiffnessX = 2 * int(2, 10);
      const stiffnessY = 2 * int(2, 10) + 1;
      return {
        prompt: 'A commuting two-dimensional diffusion mode has Δtλₓ=−' + stiffnessX + ' and Δtλᵧ=−' + stiffnessY + '. Find the signed amplification under one Peaceman–Rachford ADI step.',
        expected: ((2 - stiffnessX) * (2 - stiffnessY)) / ((2 + stiffnessX) * (2 + stiffnessY)),
        explanation: 'Directional Crank–Nicolson factors multiply. The product is (' + (2 - stiffnessX) + '/' + (2 + stiffnessX) + ')·(' + (2 - stiffnessY) + '/' + (2 + stiffnessY) + '). Each direction reverses the sign, so the product is positive.',
      };
    }
    case 'advection-modes': {
      const numerator = int(1, 8);
      const denominator = int(numerator + 1, 12);
      const courant = numerator / denominator;
      return {
        prompt: 'Periodic forward-Euler upwind advection with positive speed uses Courant number ' + numerator + '/' + denominator + '. Find the squared amplitude gain of a Fourier mode with θ=π/2 after one step.',
        expected: (1 - courant) ** 2 + courant ** 2,
        explanation: 'The left neighbor’s Fourier factor is exp(−iπ/2)=−i. The gain has real part 1−ν and imaginary part −ν. Its squared modulus is (' + (denominator - numerator) + '²+' + numerator + '²)/' + denominator + '².',
      };
    }
    case 'finite-volume': {
      const orientation = int(0, 1);
      const large = int(4, 15);
      const small = int(1, large - 1);
      const left = orientation ? large : small;
      const right = orientation ? -small : -large;
      return {
        prompt: 'For Burgers flux f(u)=u²/2, compute the Godunov face flux with left state ' + left + ' and right state ' + right + '.',
        expected: large * large / 2,
        explanation: 'The left state exceeds the right state, so the entropy solution is a shock with speed (' + left + '+(' + right + '))/2. It moves ' + (orientation ? 'right, so the face sees the left state.' : 'left, so the face sees the right state.') + ' Evaluate u²/2 at that state.',
      };
    }
    case 'limited-reconstruction': {
      const center = int(-8, 8);
      const sign = int(0, 1) ? 1 : -1;
      const backward = sign * int(1, 8);
      const forward = (int(0, 3) ? sign : -sign) * int(1, 8);
      const slope = Math.sign(backward) === Math.sign(forward) ? sign * Math.min(Math.abs(backward), Math.abs(forward)) : 0;
      return {
        prompt: 'Uniform neighboring cells have means (' + (center - backward) + ',' + center + ',' + (center + forward) + '). Compute the center cell’s right-face trace using minmod reconstruction.',
        expected: center + slope / 2,
        explanation: 'The backward and forward differences are ' + backward + ' and ' + forward + '. Minmod keeps their common sign and smaller magnitude, or returns zero when signs differ. It gives slope ' + slope + ', so the right trace is ' + center + ' + (' + slope + ')/2.',
      };
    }
    case 'weak-forms': {
      const constant = int(1, 9);
      const linear = int(1, 8);
      const right = int(-6, 6);
      return {
        prompt: 'For −(κu′)′=f on [0,1] with outward derivative flux κ∂ₙu=g at both ends, let f(x)=' + constant + '+' + linear + 'x and g(1)=' + right + '. Find the compatible outward flux g(0).',
        expected: -constant - linear / 2 - right,
        explanation: 'Test the weak form with v=1. The derivative term vanishes. The remaining equation is 0=' + constant + '+' + linear + '/2+g(0)+(' + right + ').',
      };
    }
    case 'fem-assembly': {
      const a = int(1, 7);
      const b = int(1, 7);
      const leftK = int(1, 6);
      const rightK = int(1, 6);
      const source = int(1, 8);
      const boundary = int(1, 5);
      const hLeft = a / (a + b);
      const hRight = b / (a + b);
      return {
        prompt: 'A two-element P₁ mesh on [0,1] has lengths ' + a + '/' + (a + b) + ' and ' + b + '/' + (a + b) + ' with diffusivities ' + leftK + ' and ' + rightK + '. The source is ' + source + ', u(0)=0 and u(1)=' + boundary + '. Find the free nodal solution.',
        expected: (source / 2 + rightK * boundary / hRight) / (leftK / hLeft + rightK / hRight),
        explanation: 'The free diagonal is κLeft/hLeft+κRight/hRight. The load from the constant source is f(hLeft+hRight)/2=f/2. Moving the right boundary coupling to the load adds κRight·u(1)/hRight. Divide the updated load by the free diagonal.',
      };
    }
    case 'fem-in-2d': {
      const width = int(2, 9);
      const slant = int(1, 7);
      const height = int(1, 8);
      const dx = int(1, 5);
      const dy = int(1, 5);
      return {
        prompt: 'Find the second vertex diagonal K₂₂ for a P₁ triangle with vertices (0,0), (' + width + ',0), (' + slant + ',' + height + '), and diffusion tensor diag(' + dx + ',' + dy + ').',
        expected: (dx * height * height + dy * slant * slant) / (2 * width * height),
        explanation: 'The gradient of the second hat function is (1/' + width + ',−' + slant + '/(' + width + '·' + height + ')). Take its diffusion-weighted squared length and multiply by the triangle’s area ' + width + '·' + height + '/2.',
      };
    }
    case 'mixed-stokes': {
      const a = int(2, 8);
      const b = int(2, 8);
      const coupling = int(1, 4);
      const f = int(1, 8);
      return {
        prompt: 'In a gauge-fixed Stokes model A=diag(' + a + ',' + b + '), B=[1,−' + coupling + '], and f=(' + f + ',0). Solve Au+Bᵀp=f and Bu=0 for the scalar pressure p.',
        expected: f * b / (b + a * coupling * coupling),
        explanation: 'Eliminate u=A⁻¹(f−Bᵀp). The Schur equation is (1/' + a + '+' + coupling + '²/' + b + ')p=' + f + '/' + a + '.',
      };
    }
    case 'solvers-verification': {
      const slow = int(2, 6);
      const fast = int(12, 24);
      const p = int(1, 4) * slow;
      const q = int(1, 4) * fast;
      return {
        prompt: 'For SPD A=diag(' + slow + ',' + fast + ') and signed residual r=(' + p + ',−' + q + '), compute the squared energy norm eᵀAe of the exact algebraic error e.',
        expected: p * p / slow + q * q / fast,
        explanation: 'Since Ae=r, eᵀAe=rᵀA⁻¹r. Square each residual coordinate and divide by the corresponding eigenvalue, then add the results.',
      };
    }
    case 'verification-capstone': {
      const n = 2 * int(3, 12) - 1;
      const steps = int(2, 5);
      const r = int(2, 10) / 2;
      return {
        prompt: 'Start a centered finite-difference heat solve on [0,1] with ' + n + ' interior nodes in pure sine mode k=' + ((n + 1) / 2) + ' of amplitude 1. Use Δt/h²=' + r + ' and backward Euler. After ' + steps + ' steps, find the numerical amplitude minus the exact semidiscrete amplitude.',
        expected: (1 + 2 * r) ** (-steps) - Math.exp(-2 * r * steps),
        explanation: 'The centered stencil gives h²λ=4sin²(π/4)=2. Thus z=−2Δt/h². Backward Euler multiplies by 1/(1−z) per step, and exact semidiscrete evolution multiplies by exp(z). Raise each gain to the same step count, then subtract.',
      };
    }
    default:
      return null;
  }
}
