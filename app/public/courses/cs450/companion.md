# CS 450 supplementary problems

These problems connect rounding, sampling, stability, and parameter estimation. Work each problem before consulting its solution. In numerical checks, report the quantity compared, its reference value, and whether your result is a bound or an estimate.

## 1. How a full-rank least-squares problem loses a direction

**Problem.** Let δ = 2⁻²⁷, let A have rows (1,1), (δ,0), and (0,δ), and let b = (2,δ,δ)ᵀ. Find the exact least-squares solution and the singular values. In binary64 with rounding to nearest, compute the explicitly formed Gram matrix AᵀA. Now perturb b to (2,δ+ε,δ−ε)ᵀ for ε = 2⁻³⁷. Predict the exact coefficient changes. Explain what Householder QR can preserve and what it cannot recover about the original measurements.

**Worked solution.** Since A(1,1)ᵀ = b and δ > 0, the original solution is uniquely x = (1,1)ᵀ. The Gram matrix has diagonal 1+δ² and off-diagonal 1. Its eigenvectors are the normalized sum and difference of the coordinate axes, with eigenvalues 2+δ² and δ². The singular values of A are their square roots and κ₂(A) ≈ √2·2²⁷.

The spacing between 1 and the next larger binary64 number is 2⁻⁵². Since δ² = 2⁻⁵⁴, each 1+δ² rounds to 1, and the computed Gram matrix is all ones. Its rank is one. The first subtraction during elimination gives a zero pivot. A Householder factorization works on A itself, preserving the order-δ separation of the original columns without first squaring it.

The perturbed data are exactly A(1+ε/δ, 1−ε/δ)ᵀ. The error in each parameter has magnitude ε/δ = 2⁻¹⁰ and the relative two-norm coefficient error is also 2⁻¹⁰. Both data sets give zero exact residual. QR can retain the weakly observed direction and solve the stated least-squares problem. Estimating the unperturbed coefficient difference requires information about the measurement uncertainty.

**Mastery check.** Construct the same example with δ = 2⁻²⁵. Explain why the Gram matrix can be nonsingular in binary64 while still providing little margin against rounding in its small mode. **Check your reasoning.** δ² is four spacings at 1, so the small eigenvalue survives this construction. Entrywise errors on the scale of a rounding unit can already perturb an appreciable fraction of that mode.

## 2. Certify what an adaptive quadrature rule can miss

**Problem.** Composite Simpson samples x = j/8 for j = 0,…,8. Its coarser comparison uses even j only. Construct a nonnegative C² function supported in (0,1/8) that vanishes at every sampled node and integrates to 10⁻³. Then assume a known bound |f″| ≤ M on [0,1]. Derive a guaranteed bound for the composite trapezoid rule, and find the smallest integer panel count that guarantees error at most 10⁻⁴ from that bound when M = 24.

**Worked solution.** Choose a = 1/32, w = 1/16, and define f(x) = C t³(1−t)³ with t = (x−a)/w on [a,a+w], with f = 0 elsewhere. Both joins have zero value, first derivative, and second derivative, so the extension is C². Its integral is Cw/140, since integrating t³−3t⁴+3t⁵−t⁶ from zero to one gives 1/140. Set C = 140·10⁻³/w = 2.24. Both Simpson estimates return zero and their difference is zero. The true integral is 10⁻³. A new sample at x = 1/16 hits the center of this particular bump. Any finite set of sample positions leaves a gap in which another bump can be placed when no smoothness bound is known.

For each trapezoid panel [a,a+h], integrate the linear interpolation remainder bound (M/2)(x−a)(a+h−x), which gives Mh³/12. Summing N equal panels on [0,1] gives M/(12N²). The requirement 24/(12N²) ≤ 10⁻⁴ gives N ≥ √20000, so N = 142 is the smallest count certified by this bound. The worst-case order and constant are attained by a quadratic with f″ = M because the interpolation error has a fixed sign. This is a guarantee for the trapezoid rule under the stated hypothesis.

**Mastery check.** Explain why knowing only that f is C² does not supply a usable numeric value for M. Then verify that 141 panels fail to meet the stated bound. **Check your reasoning.** A continuous second derivative is bounded on a compact interval, but its norm can be arbitrarily large across the class. The 141-panel bound is 2/19881 ≈ 1.006×10⁻⁴.

## 3. Absolute stability and unresolved stiff decay

**Problem.** Consider y′ = λy at step h = 0.05 for two real eigenmodes λ₁ = −1 and λ₂ = −800. Derive the amplification factors for backward Euler and the implicit trapezoid method. Compare one-step results, find the remaining magnitude of a unit fast mode after ten steps for all three evolutions including exact time propagation, and explain which scheme is preferable if the output is sensitive to spurious fast oscillations. Discuss the slow mode separately.

**Worked solution.** For z = hλ, backward Euler gives R_BE(z) = 1/(1−z). The implicit trapezoid update yₙ₊₁ = yₙ + (z/2)(yₙ+yₙ₊₁) gives R_TR(z) = (1+z/2)/(1−z/2). At z = −0.05 the factors are 20/21 ≈ 0.952381 and 39/41 ≈ 0.951220, compared with exp(−0.05) ≈ 0.951229. The trapezoid method resolves the slow mode more accurately at this h.

At z = −40 the factors are 1/41 and −19/21, compared with exp(−40). Both methods are stable, meaning |R| ≤ 1, but at t = 0.5 the fast magnitude is 41⁻¹⁰ ≈ 7.45×10⁻¹⁷ for backward Euler, (19/21)¹⁰ ≈ 0.368 for implicit trapezoid, and exp(−400) ≈ 1.92×10⁻¹⁷⁴ exactly. The trapezoid result changes sign on each step. Backward Euler is preferable here when damping the unresolved component is the priority. Its slow-mode error should still be assessed by a step-halving study. On the negative real axis, R_BE(z) tends to zero and R_TR(z) tends to −1 as z tends to −∞, which explains the different stiff limits.

**Mastery check.** At z = −40, compute the signed fast-mode result after three steps. Explain how two backward Euler half steps can damp a spurious fast component before switching to implicit trapezoid, and what should be checked before choosing when to switch. **Check your reasoning.** The signed values are 41⁻³ and −(19/21)³. Two backward Euler half steps suppress the fast mode by 1/441 over one h. Check the residual fast-mode amplitude and slow-mode accuracy before switching.

## 4. Bias in identifying a diffusion coefficient

**Problem.** Suppose the exact midpoint observation for the heat equation with initial shape sin(πx) at T = 1 is m = exp(−0.05π²). You infer α from this observation using backward Euler with Δt = 1/4 and the centered Dirichlet stencil with h = 1/4. Derive the reported coefficient α̂. Determine the direction of space-only and time-only biases. Give the leading terms in the coefficient bias as h and Δt go to zero. Finally, find a first-order bound for the effect of absolute measurement uncertainty |δm| ≤ 10⁻⁴ on α̂ at the indicated grid and step size.

**Worked solution.** The spatial eigenvalue for the sine mode is λₕ = 4sin²(πh/2)/h², which equals 32−16√2 ≈ 9.37258 at h = 1/4. Backward Euler gives m = (1+α̂λₕΔt)^(−T/Δt). Inverting yields α̂ = (m^(−Δt/T)−1)/(λₕΔt) ≈ 0.05604, about 12.1% high. The space-only coefficient α_S = 0.05π²/λₕ ≈ 0.05265 is high since λₕ < π². Holding λ = π² and introducing backward Euler also biases the inferred coefficient high, because log(1+x) < x for x > 0. Both approximations damp this mode more slowly than its continuum decay for the same positive coefficient.

Writing α = 0.05 and using m = exp(−απ²T), expand the discrete inversion as (exp(απ²Δt)−1)/(λₕΔt). The spatial symbol satisfies λₕ = π²−π⁴h²/12+O(h⁴). Multiplying the expansions gives
α̂−α = απ²h²/12 + α²π²Δt/2 + O(h⁴+h²Δt+Δt²).
Each leading term is positive.

Differentiate the inverse map to get dα̂/dm = −m^(−Δt/T−1)/(λₕT). At m ≈ 0.61050 its magnitude is about 0.1977, so the first-order measurement contribution is at most about 1.98×10⁻⁵. For a rigorous bound on that finite perturbation, evaluate the derivative magnitude at m−10⁻⁴, where it is larger, and use the mean value theorem. In this example the numerical bias is roughly 300 times the linearized measurement uncertainty. To test the expansion, refine h at tiny fixed Δt and then refine Δt at tiny fixed h. Compare the observed coefficient differences before fitting measurements with noise.

**Mastery check.** Predict the leading coefficient-bias ratio if h is halved and Δt is quartered together. Describe why that single experiment cannot separate the contributions. **Check your reasoning.** The leading bias falls by a factor of four, since both h² and Δt fall by that amount. An observed ratio near four does not identify either coefficient independently.

Course reference [Illinois RELATE CS 450](https://relate.cs.illinois.edu/course/cs450-s26/)
