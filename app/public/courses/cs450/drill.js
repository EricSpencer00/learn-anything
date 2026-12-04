function randomInteger(seed) {
  let state = Number(seed) >>> 0;
  return (min, max) => {
    state = (state + 0x6D2B79F5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    const fraction = ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
    return min + Math.floor(fraction * (max - min + 1));
  };
}

const display = value => String(Number(value.toPrecision(9)));

export function generate(moduleId, seed) {
  const pick = randomInteger(seed);

  switch (moduleId) {
    case 'error-floating-point': {
      const delta = pick(1, 8) * 10 ** -pick(3, 7);
      const epsilon = pick(1, 9) * 10 ** -pick(8, 10);
      const expected = 100 * epsilon / delta;
      return {
        prompt: 'Let s = 1 + δ and t = 1 − δ with δ = ' + display(delta)
          + '. Each measured input may shift independently by at most ε = ' + display(epsilon)
          + '. Find the sharp worst-case relative error in d = (s − t)/2, as a percentage.',
        expected,
        explanation: 'The nominal half-difference is δ. Equal and opposite measurement errors give |Δd| = ε, the largest possible change. The percentage error is 100ε/δ = '
          + display(expected) + '%.',
      };
    }

    case 'linear-systems': {
      const a = pick(1, 3);
      const b = pick(4, 8);
      const c = pick(5, 9);
      const d = pick(-2, 2);
      const x = pick(-4, 5);
      const y = pick(-9, 12);
      const first = a * x + b * y;
      const second = c * x + d * y;
      return {
        prompt: 'Solve the system ' + a + 'x₁ + (' + b + ')x₂ = ' + first
          + ' and ' + c + 'x₁ + (' + d + ')x₂ = ' + second
          + ' by elimination with partial pivoting. Report x₂.',
        expected: y,
        explanation: 'Swap the rows because ' + c + ' has larger magnitude than ' + a
          + '. Eliminate x₁ from the new second row using multiplier ' + a + '/' + c
          + '. Then x₂ = (' + first + ' − (' + a + '/' + c + ')·' + second
          + ')/(' + b + ' − (' + a + '/' + c + ')·(' + d + ')) = ' + y + '.',
      };
    }

    case 'least-squares': {
      const h = pick(1, 6);
      const values = [pick(-6, 4), pick(2, 10), pick(5, 18)];
      const [left, center, right] = values;
      const curvature = left - 2 * center + right;
      const expected = curvature ** 2 / 6;
      return {
        prompt: 'Fit y = a + bx by ordinary least squares to x = (−' + h + ', 0, ' + h
          + ') and y = (' + values.join(', ') + '). Find the sum of squared residuals.',
        expected,
        explanation: 'Both design columns are orthogonal to the vector (1, −2, 1), which has squared norm 6. The residual is the projection of y onto that vector. The inner product is '
          + curvature + ', giving squared residual (' + curvature + ')²/6 = ' + display(expected) + '.',
      };
    }

    case 'eigenproblems': {
      const a = pick(1, 12);
      const b = pick(-5, 5);
      const d = pick(2, 14);
      const u = pick(1, 5);
      const v = pick(-6, -1);
      const numerator = a * u ** 2 + 2 * b * u * v + d * v ** 2;
      const denominator = u ** 2 + v ** 2;
      return {
        prompt: 'Compute the Rayleigh quotient of the symmetric matrix [[' + a + ', ' + b
          + '], [' + b + ', ' + d + ']] at v = (' + u + ', ' + v + ').',
        expected: numerator / denominator,
        explanation: 'Use vᵀAv/vᵀv because the given vector is not normalized. The numerator is '
          + numerator + ' and the denominator is ' + denominator + ', giving '
          + display(numerator / denominator) + '.',
      };
    }

    case 'nonlinear-equations': {
      const lower = pick(1, 4);
      const width = pick(2, 4);
      const upper = lower + width;
      const n = pick(2, 6);
      const c = lower ** 3 + pick(1, upper ** 3 - lower ** 3 - 1);
      let lo = lower;
      let hi = upper;
      for (let step = 0; step < n; step++) {
        const mid = (lo + hi) / 2;
        const value = mid ** 3 - c;
        if (value === 0) {
          lo = mid;
          hi = mid;
          break;
        }
        if (value < 0) lo = mid;
        else hi = mid;
      }
      const expected = (lo + hi) / 2;
      return {
        prompt: 'Apply ' + n + ' bisection steps to f(x) = x³ − ' + c + ' on [' + lower + ', '
          + upper + ']. Return the midpoint of the retained bracket, or the root if a midpoint is exact.',
        expected,
        explanation: 'This f is strictly increasing on the interval. Each negative midpoint replaces the left endpoint and each positive midpoint replaces the right endpoint. The final bracket is ['
          + lo + ', ' + hi + '], giving ' + expected + '.',
      };
    }

    case 'optimization': {
      const small = pick(1, 6);
      const large = small + pick(3, 28);
      const expected = 2 / (small + large);
      return {
        prompt: 'For gradient descent on f(x,y) = (' + small + 'x² + ' + large
          + 'y²)/2, find the positive fixed step α that minimizes the maximum one-step error multiplier magnitude over the two coordinate directions.',
        expected,
        explanation: 'The coordinate multipliers are 1 − ' + small + 'α and 1 − ' + large
          + 'α. At the minimax step their signs are opposite and their magnitudes agree, so α = 2/('
          + small + ' + ' + large + ') = ' + display(expected) + '.',
      };
    }

    case 'interpolation': {
      const offset = pick(-4, 3);
      const middle = offset + pick(1, 3);
      const right = middle + pick(2, 4);
      const target = middle + 1;
      const coefficient = pick(1, 4);
      const baseline = pick(-7, 9);
      const f = x => baseline + coefficient * (x - offset) * (x - right);
      const expected = f(target);
      return {
        prompt: 'The unique quadratic interpolant passes through (' + offset + ', ' + f(offset)
          + '), (' + middle + ', ' + f(middle) + '), and (' + right + ', ' + f(right)
          + '). Find its value at x = ' + target + '.',
        expected,
        explanation: 'Both endpoint values are ' + baseline + ', so subtracting that value leaves a quadratic proportional to (x − ('
          + offset + '))(x − ' + right + '). The middle point fixes the coefficient at ' + coefficient
          + '. Substituting x = ' + target + ' gives ' + expected + '.',
      };
    }

    case 'differentiation': {
      const a = pick(-6, 6);
      const b = pick(1, 5);
      const c = pick(1, 8);
      const h = pick(1, 4) / 4;
      const center = step => a + b * step ** 2 + c * step ** 4;
      const coarse = center(h);
      const fine = center(h / 2);
      const expected = a - c * h ** 4 / 4;
      return {
        prompt: 'At x = 0 use centered differences D(h) and D(h/2) to estimate the derivative of f(x) = ('
          + a + ')x + ' + b + 'x³ + ' + c + 'x⁵ with h = ' + h
          + '. Compute the Richardson estimate (4D(h/2) − D(h))/3.',
        expected,
        explanation: 'At zero the centered quotient is a + bh² + ch⁴. The coarse value is '
          + display(coarse) + ' and the fine value is ' + display(fine)
          + '. Richardson cancels the h² term, leaving a − ch⁴/4 = ' + display(expected) + '.',
      };
    }

    case 'quadrature': {
      const a = pick(1, 5);
      const b = pick(-4, 4);
      const upper = pick(1, 3);
      const panels = 2 * pick(1, 3);
      const h = upper / panels;
      const expected = a * upper ** 5 / 5 + b * upper ** 3 / 3 + (2 / 15) * a * upper * h ** 4;
      return {
        prompt: 'Apply composite Simpson quadrature with ' + panels + ' equal panels on [0, '
          + upper + '] to f(x) = ' + a + 'x⁴ + (' + b + ')x². Report the quadrature value.',
        expected,
        explanation: 'Here h = ' + display(h)
          + '. Simpson is exact on x². For ax⁴ on [0,L], adding the per-pair Simpson errors gives the positive bias (2/15)aLh⁴. The quadrature is the exact integral plus that bias, giving '
          + display(expected) + '.',
      };
    }

    case 'initial-value': {
      const lambda = -pick(2, 12);
      const h = pick(1, 4) / 40;
      const n = pick(2, 5);
      const y0 = pick(1, 7);
      const z = lambda * h;
      const factor = 1 + z + z * z / 2;
      const expected = y0 * factor ** n;
      return {
        prompt: 'Use the explicit midpoint method for y′ = (' + lambda + ')y with y(0) = '
          + y0 + '. Take ' + n + ' steps of size ' + h + ' and report the final value.',
        expected,
        explanation: 'The midpoint predictor is yₙ(1 + z/2), where z = λh = '
          + display(z) + '. Updating with its slope gives a factor 1 + z + z²/2 = '
          + display(factor) + ' per step. Raise that factor to ' + n + ' and multiply by the initial value to get '
          + display(expected) + '.',
      };
    }

    case 'boundary-value': {
      const a = pick(1, 6);
      const b = pick(-3, 4);
      const intervals = 2 * pick(1, 5);
      const h = 1 / intervals;
      const expected = a / 16 + b / 4 + a * h * h / 4;
      return {
        prompt: 'Solve −u″ = −' + (12 * a) + 'x² + (' + (-2 * b)
          + ') with u(0) = 0 and u(1) = ' + (a + b) + ' on [0,1]. Use centered second differences with '
          + intervals + ' equal intervals. Report the discrete value at x = 1/2.',
        expected,
        explanation: 'The continuum solution is ' + a + 'x⁴ + (' + b
          + ')x². Applying the discrete −u″ operator to it gives the required forcing minus 2ah². Adding the correction ah²x(1−x) supplies the missing 2ah² and has zero boundary values. At x = 1/2 this gives a/16 + b/4 + ah²/4 = '
          + display(expected) + '.',
      };
    }

    case 'partial-differential': {
      const alpha = pick(1, 8) / 10;
      const h = pick(1, 6) / 20;
      const expected = h * h / (2 * alpha);
      return {
        prompt: 'A 1D explicit Euler heat solver uses an even periodic grid with spacing h = ' + h
          + ' and diffusivity α = ' + alpha
          + '. Find the largest time step for which the alternating mode has amplification magnitude at most 1.',
        expected,
        explanation: 'The alternating mode has amplification 1 − 4r, where r = αΔt/h². Requiring |1 − 4r| ≤ 1 gives r ≤ 1/2, so Δt = h²/(2α) = '
          + display(expected) + ' at the limit.',
      };
    }

    case 'fourier-supplement': {
      const sampleCount = 2 * pick(5, 14);
      const amplitude = pick(2, 10);
      const frequency = pick(1, sampleCount / 2 - 1);
      const physicalFrequency = pick(1, 4) * sampleCount - frequency;
      const expected = amplitude * sampleCount / 2;
      return {
        prompt: 'Take N = ' + sampleCount + ' equally spaced samples xⱼ = ' + amplitude
          + 'cos(2π·' + physicalFrequency + '·j/N), j = 0,…,N−1. For the unnormalized DFT, report the real coefficient at bin k = '
          + frequency + '.',
        expected,
        explanation: 'The physical frequency is congruent to −' + frequency + ' modulo N. The sampled cosine is the sum of equal exponential components in bins '
          + frequency + ' and ' + (sampleCount - frequency)
          + '. Those bins are distinct and the unnormalized transform multiplies each component’s amplitude by N, yielding '
          + expected + '.',
      };
    }

    case 'diffusion-capstone': {
      const t = pick(1, 6) / 4;
      const m1 = pick(75, 93) / 100;
      const m2 = pick(45, 74) / 100;
      const expected = -(Math.log(m1) + 2 * Math.log(m2)) / (5 * t * Math.PI ** 2);
      return {
        prompt: 'Use the model m(t) = exp(−απ²t) with unit initial amplitude. Readings are '
          + m1 + ' at t = ' + t + ' and ' + m2 + ' at t = ' + (2 * t)
          + '. Estimate diffusivity α by ordinary least squares on log amplitudes with intercept fixed at zero.',
        expected,
        explanation: 'The fitted slope is Σtᵢlog(mᵢ)/Σtᵢ². For measurements at t and 2t, this is [log(m₁) + 2log(m₂)]/(5t). Dividing the slope by −π² gives α = '
          + display(expected) + '.',
      };
    }

    default:
      return null;
  }
}
