// Deliberately incorrect implementations of pilot labs for trusted review.
export const pilotCourses = ['cs450', 'cs555', 'cs556', 'cs598'];

export const mutants = [
  {
    course: 'cs555',
    module: 'poisson-stencils',
    name: 'reverses the sign of the Poisson operator',
    source: `function solve(left, center, right, h) {
      return (left - 2 * center + right) / (h * h);
    }`,
  },
  {
    course: 'cs555',
    module: 'tensor-products',
    name: 'uses horizontal grid spacing along both dimensions',
    source: `function solve(nx, ny, kx, ky, hx, hy) {
      const x = 2 * Math.sin(kx * Math.PI / (2 * (nx + 1))) / hx;
      const y = 2 * Math.sin(ky * Math.PI / (2 * (ny + 1))) / hx;
      return x * x + y * y;
    }`,
  },
  {
    course: 'cs555',
    module: 'heat-time',
    name: 'discards the sign of the Crank–Nicolson amplification',
    source: `function solve(method, z) {
      if (method === "FE") return 1 + z;
      if (method === "BE") return 1 / (1 - z);
      return Math.abs((1 + z / 2) / (1 - z / 2));
    }`,
  },
  {
    course: 'cs555',
    module: 'advection-modes',
    name: 'clamps the upstream index at the periodic boundary',
    source: `function solve(values, index, courant) {
      return (1 - courant) * values[index] + courant * values[Math.max(0, index - 1)];
    }`,
  },
  {
    course: 'cs555',
    module: 'finite-volume',
    name: 'omits the zero state in a transonic rarefaction',
    source: `function solve(left, right) {
      if (left > right) return (left + right >= 0 ? left * left : right * right) / 2;
      return Math.min(left * left, right * right) / 2;
    }`,
  },
  {
    course: 'cs555',
    module: 'limited-reconstruction',
    name: 'reconstructs extrema without limiting the slope',
    source: `function solve(left, center, right) {
      const backward = center - left;
      const forward = right - center;
      const slope = Math.sign(backward) * Math.min(Math.abs(backward), Math.abs(forward));
      return center + slope / 2;
    }`,
  },
  {
    course: 'cs555',
    module: 'fem-assembly',
    name: 'drops Dirichlet contributions to the free load',
    source: `function solve(hLeft, hRight, kLeft, kRight, f, gLeft, gRight) {
      const diagonal = kLeft / hLeft + kRight / hRight;
      return f * (hLeft + hRight) / (2 * diagonal);
    }`,
  },
  {
    course: 'cs555',
    module: 'fem-in-2d',
    name: 'uses signed determinant as the element measure',
    source: `function solve(x0, y0, x1, y1, x2, y2) {
      const edgeX = x2 - x0;
      const edgeY = y2 - y0;
      const determinant = (x1 - x0) * edgeY - (y1 - y0) * edgeX;
      return (edgeX * edgeX + edgeY * edgeY) / (2 * determinant);
    }`,
  },
  {
    course: 'cs450',
    module: 'error-floating-point',
    name: 'subtracts after rounding the square root',
    source: 'function solve(x) { return Math.sqrt(1 + x) - 1; }',
  },
  {
    course: 'cs450',
    module: 'linear-systems',
    name: 'forgets to eliminate the right-hand side',
    source: `function solve(A, b, i) {
      const first = Math.abs(A[0][0]) >= Math.abs(A[1][0]) ? 0 : 1;
      const second = 1 - first;
      const multiplier = A[second][0] / A[first][0];
      const x1 = b[second] / (A[second][1] - multiplier * A[first][1]);
      return [(b[first] - A[first][1] * x1) / A[first][0], x1][i];
    }`,
  },
  {
    course: 'cs450',
    module: 'eigenproblems',
    name: 'assumes the vector has unit norm',
    source: `function solve(A, v) {
      return A.reduce((total, row, i) => total +
        v[i] * row.reduce((sum, entry, j) => sum + entry * v[j], 0), 0);
    }`,
  },
  {
    course: 'cs450',
    module: 'nonlinear-equations',
    name: 'returns the last evaluated midpoint rather than the final interval midpoint',
    source: `function solve(c, lo, hi, n) {
      const f = x => x ** 3 - c;
      if (f(lo) === 0) return lo;
      if (f(hi) === 0) return hi;
      let mid = (lo + hi) / 2;
      for (let i = 0; i < n; i++) {
        mid = (lo + hi) / 2;
        if (f(mid) === 0) return mid;
        if (Math.sign(f(mid)) === Math.sign(f(lo))) lo = mid;
        else hi = mid;
      }
      return mid;
    }`,
  },
  {
    course: 'cs450',
    module: 'interpolation',
    name: 'interpolates between outer endpoints only',
    source: `function solve(xs, ys, x) {
      const node = xs.indexOf(x);
      if (node >= 0) return ys[node];
      if (xs.length === 1) return ys[0];
      const last = xs.length - 1;
      return ys[0] + (ys[last] - ys[0]) * (x - xs[0]) / (xs[last] - xs[0]);
    }`,
  },
  {
    course: 'cs450',
    module: 'quadrature',
    name: 'uses weight four on every interior node',
    source: `function solve(degree, a, b, n) {
      const h = (b - a) / n;
      let total = a ** degree + b ** degree;
      for (let i = 1; i < n; i++) total += 4 * (a + i * h) ** degree;
      return h * total / 3;
    }`,
  },
  {
    course: 'cs450',
    module: 'initial-value',
    name: 'uses the starting slope for the full step',
    source: `function solve(lambda, h, n, y0) {
      return y0 * (1 + h * lambda) ** n;
    }`,
  },
  {
    course: 'cs450',
    module: 'partial-differential',
    name: 'assumes zero exterior values in a periodic problem',
    source: `function solve(u, r, i) {
      return r * (u[i - 1] ?? 0) + (1 - 2 * r) * u[i] + r * (u[i + 1] ?? 0);
    }`,
  },
  {
    course: 'cs450',
    module: 'diffusion-capstone',
    name: 'uses the continuum spatial eigenvalue in the discrete mode calculation',
    source: `function solve(alpha, M, dt, n) {
      return (1 + alpha * dt * Math.PI ** 2) ** -n;
    }`,
  },
  {
    course: 'cs556',
    module: 'sparse-residuals',
    name: 'omits couplings to neighboring interior nodes',
    source: `function solve(x, b) {
      return x.reduce((sum, value, i) => sum + (b[i] - 2 * value) ** 2, 0);
    }`,
  },
  {
    course: 'cs556',
    module: 'cg',
    name: 'uses the wrong sign for the conjugate direction recurrence',
    source: `function solve(d, b, k) {
      const dot = (a, c) => a.reduce((sum, x, i) => sum + x * c[i], 0);
      let r = [...b];
      let p = [...b];
      let squared = dot(r, r);
      for (let step = 0; step < k && squared > 1e-28; step++) {
        const Ap = p.map((x, i) => x * d[i]);
        const alpha = squared / dot(p, Ap);
        r = r.map((x, i) => x - alpha * Ap[i]);
        const next = dot(r, r);
        p = r.map((x, i) => x - (next / squared) * p[i]);
        squared = next;
      }
      return squared;
    }`,
  },
  {
    course: 'cs556',
    module: 'smoothing',
    name: 'uses the periodic denominator in the Dirichlet modal angle',
    source: `function solve(n, j, omega, sweeps) {
      return Math.abs(1 - omega * (1 - Math.cos(j * Math.PI / n))) ** sweeps;
    }`,
  },
  {
    course: 'cs556',
    module: 'two-grid',
    name: 'restricts the error instead of the residual',
    source: `function solve(e) {
      const p = [0.5, 1, 0.5];
      const coarse = p.reduce((sum, value, i) => sum + value * e[i], 0);
      const error = e.map((value, i) => value - p[i] * coarse);
      return error.reduce((sum, value, i) =>
        sum + value * (2 * value - (error[i - 1] ?? 0) - (error[i + 1] ?? 0)), 0);
    }`,
  },
  {
    course: 'cs556',
    module: 'v-cycle',
    name: 'uses the fine-grid operator scaling on coarse grids',
    transform: (reference) => reference.replace('cycle(coarse, scale / 4)', 'cycle(coarse, scale)'),
  },
  {
    course: 'cs556',
    module: 'amg',
    name: 'smooths without accounting for degree on the weighted graph',
    source: `function solve(weights, p, omega) {
      const smooth = p.map((value, i) =>
        value - omega * ((weights[i - 1] ?? 0) * (value - (p[i - 1] ?? 0))
          + (weights[i] ?? 0) * (value - (p[i + 1] ?? 0))));
      return weights.reduce((sum, w, i) => sum + w * (smooth[i] - smooth[i + 1]) ** 2, 0);
    }`,
  },
  {
    course: 'cs598',
    module: 'scaling',
    name: 'models latency as a constant independent of rank count',
    source: `function solve(serialMs, latencyMs, limit) {
      let best = 1;
      for (let ranks = 2; ranks <= limit; ranks *= 2) {
        const ideal = serialMs / ranks;
        if (ideal / (ideal + latencyMs) >= 0.8) best = ranks;
      }
      return best;
    }`,
  },
  {
    course: 'cs598',
    module: 'mpi-messages',
    name: 'fits round-trip observations as one-way observations',
    source: `function solve(bytesA, rttA, bytesB, rttB, targetBytes) {
      return rttA + (rttB - rttA) * (targetBytes - bytesA) / (bytesB - bytesA);
    }`,
  },
  {
    course: 'cs598',
    module: 'collectives',
    name: 'sums only the current rank’s local prefix',
    source: `function solve(chunks, rank, index) {
      return chunks[rank].slice(0, index + 1).reduce((sum, value) => sum + value, 0);
    }`,
  },
  {
    course: 'cs598',
    module: 'fft-poisson',
    name: 'uses the continuum Fourier symbol',
    source: `function solve(n, h, k, l, f) {
      if (k === 0 && l === 0) return 0;
      return f * (n * h / (2 * Math.PI)) ** 2 / (k * k + l * l);
    }`,
  },
  {
    course: 'cs598',
    module: 'banded',
    name: 'forgets elimination updates to the right-hand side',
    source: `function solve(d, rhs, index) {
      const diagonal = rhs.map(() => d);
      for (let i = 1; i < rhs.length; i++) diagonal[i] -= 1 / diagonal[i - 1];
      let value = 0;
      for (let i = rhs.length - 1; i >= index; i--) value = (rhs[i] + value) / diagonal[i];
      return value;
    }`,
  },
  {
    course: 'cs598',
    module: 'routing',
    name: 'keeps only the last contribution for a global ID',
    source: `function solve(ranks, globalId) {
      let result = 0;
      for (const records of ranks) {
        for (const [id, value] of records) {
          if (id === globalId) result = value;
        }
      }
      return result;
    }`,
  },
  {
    course: 'cs598',
    module: 'halos',
    name: 'assumes homogeneous exterior values at rank interfaces',
    source: `function solve(old, rhs, left, right, omega, index) {
      const neighbors = (old[index - 1] ?? 0) + (old[index + 1] ?? 0);
      return (1 - omega) * old[index] + omega * (rhs[index] + neighbors) / 2;
    }`,
  },
];
