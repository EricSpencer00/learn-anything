# CS 555 companion exercises

These original exercises extend the numerical PDE modules on advection, conservation laws, and diffusion. Try the derivations before using the worked solutions. Each problem ends with a check that can become a regression test.

## 1. Upwind transport with an inflow boundary

On the interval [0,1], solve uₜ+2uₓ=0 with zero initial data in the open interval and inflow u(0,t)=1+t. Use four cells of width h=1/4, timestep Δt=1/16, and cell-average upwinding. At the inflow face, use g(tⁿ)=1+tⁿ.

1. Derive the exact solution by tracing a characteristic backward. Where does it have a jump?
2. Compute all four cell averages after two numerical updates. Check the cell-weighted mass against the discrete net boundary flux.
3. For two runs of the scheme with different initial values and inflows g and ĝ, derive a one-step bound on the difference in the cell-weighted L¹ norm. Identify the outflow term that can make the inequality strict.

### Worked solution

A characteristic from (x,t) reaches x=0 at time t−x/2 if x<2t. Thus u=1+t−x/2 for x<2t and u=0 for x>2t. The jump at x=2t results from the mismatch at the initial corner. Its value at the jump does not affect a cell integral.

The Courant number is ν=2Δt/h=1/2. Set U₀ⁿ=g(tⁿ) and use Uⱼⁿ⁺¹=(Uⱼⁿ+Uⱼ₋₁ⁿ)/2. The first update yields (1/2,0,0,0). Since g(1/16)=17/16, the second yields (25/32,1/4,0,0). The mass is (1/4)(25/32+1/4)=33/128. There is no outflow during these steps. The two inflow contributions sum to Δt·2(1+17/16)=33/128.

For Dⱼ=Uⱼ−Ûⱼ and D₀=g−ĝ, use the triangle inequality and sum h|Dⱼⁿ⁺¹| over j=1,…,4. This gives

$$
h\sum_{j=1}^4 |D_j^{n+1}|
\le h\sum_{j=1}^4 |D_j^n|+2\Delta t\left(|g(t^n)-\widehat g(t^n)|-|D_4^n|\right).
$$

A difference carried through the last cell can leave the computational domain. An opposite-sign pair of neighboring differences can also cancel in the convex update.

**Regression check.** Use the two-step vector above and verify the mass identity after each step. Then inject a pulse at the rightmost cell with zero inflow and verify that the loss in global mass is the right-face flux times Δt.

## 2. Entropy distinguishes two Burgers weak solutions

Consider Burgers’ equation uₜ+(u²/2)ₓ=0 with Riemann data u_L=−2 and u_R=1. For entropy η(u)=u²/2, take entropy flux q with q′(u)=η′(u)f′(u).

1. Compute the Rankine–Hugoniot speed of a discontinuity joining these states.
2. Use the distributional inequality ηₜ+qₓ≤0 to decide whether the discontinuity is admissible.
3. Give the entropy solution and its Godunov flux. Compare it with the flux obtained by moving the inadmissible discontinuity at its Rankine–Hugoniot speed.

### Worked solution

The jump speed is s=(1/2−2)/(1−(−2))=−1/2. This speed satisfies the weak conservation law. For a moving jump with [v]=v_R−v_L, the distributional entropy production is ([q]−s[η])δ(x−st). Since q′=u², choose q=u³/3. Here [q]=3 and [η]=−3/2. The coefficient is 3−(−1/2)(−3/2)=9/4>0. The entropy inequality rules out the jump.

For t>0 and ξ=x/t, the entropy solution equals −2 for ξ≤−2, ξ for −2≤ξ≤1, and 1 for ξ≥1. The interface ξ=0 lies inside the fan, so the Godunov flux is f(0)=0. The inadmissible jump moves left, exposing the right state u_R=1 at the interface and giving flux 1/2. Both constructions satisfy Rankine–Hugoniot where applicable, while only the rarefaction satisfies the entropy condition.

**Regression check.** Test both orderings of the states. For (1,−2), the admissible shock speed is −1/2, so the Godunov flux is f(−2)=2. The two test calls exercise the shock and transonic fan branches.

## 3. Flux across a discontinuous material interface

Solve −(κu′)′=0 on [0,1] with u(0)=0, u(1)=1, κ=1 to the left of x=1/4 and κ=9 to the right. Assume continuity of u and of the flux at the interface.

1. Derive the constant physical flux J=−κu′ and the interface value.
2. Derive the exact two-point conductance for a source-free material segment containing one discontinuity. Express the result in terms of the lengths d_L,d_R and conductivities κ_L,κ_R.
3. Assemble two linear finite elements aligned to the interface and recover the same interface value from the free-row equations. What flux does the arithmetic length-weighted conductivity predict over [0,1]?

### Worked solution

Integration in each material gives 1=(−J)(1/4)+(−J/9)(3/4)=(−J)/3. Thus J=−3. The slope on the left is 3 and on the right is 1/3. The interface value is 3/4.

For a segment with endpoint values U_L and U_R, the same calculation gives

$$
J=-\frac{U_R-U_L}{d_L/\kappa_L+d_R/\kappa_R}.
$$

The two material resistances add. Dividing the full segment length by that resistance gives a distance-weighted harmonic conductivity. This formula uses the locally constant flux of the homogeneous segment.

The two stiffness conductances are 1/(1/4)=4 and 9/(3/4)=12. The middle row is (4+12)u_I−4u_L−12u_R=0. Substitution gives u_I=12/16=3/4. The arithmetic length-weighted conductivity is (1/4)·1+(3/4)·9=7, predicting flux −7 under a unit gradient over the full interval. The exact solution concentrates the gradient in the less conductive material.

**Regression check.** Verify that the element fluxes computed separately from the three nodal values are both −3, even if the interface lies away from the midpoint.

## 4. Boundary lifting before an ADI time step

On the unit square, consider uₜ=uₓₓ+uᵧᵧ+f with manufactured solution

$$
u(x,y,t)=e^{-2\pi^2t}\sin(\pi x)\sin(\pi y)+t(1+x).
$$

1. Determine f and all boundary traces.
2. Set ℓ(x,y,t)=t(1+x) and v=u−ℓ. Derive the equation for v and specify the boundary conditions used in both Peaceman–Rachford stages.
3. On the grid with hₓ=hᵧ=1/4 and Δt=1/10, calculate the numerical gain of the lifted product mode. Compare it to exact semidiscrete and continuum gains.
4. A program subtracts ℓ from the boundary data but leaves f unchanged in the lifted equation. What source term does that program incorrectly apply? Give a test that isolates this defect from splitting and spatial errors.

### Worked solution

The derivative and Laplacian of the exponential sine product agree, and ℓ is spatially affine. Thus f=1+x. On x=0 and x=1 the traces are t and 2t. On either y face the trace is t(1+x). The lift gives vₜ=Δv+f+Δℓ−ℓₜ=Δv. Both split stages use zero boundary data. Reconstruct u by adding the lift at the output time.

For either directional operator the positive eigenvalue is λ=64sin²(π/8)=32−16√2≈9.37258. Each Crank–Nicolson directional factor is (1−λ/20)/(1+λ/20)≈0.36181. Their product is about 0.13091. Exact semidiscrete evolution gives exp(−2λ/10)≈0.15343. The continuum factor is exp(−2π²/10)≈0.13891. Compute order against the semidiscrete factor when varying Δt on this fixed grid.

The omitted −ℓₜ leaves the spurious source 1+x. Use the manufactured solution u=ℓ alone, with the same f and boundary traces. It yields a zero lifted initial condition, zero lifted boundary data, and zero lifted forcing. Both stages must preserve the zero lifted field. This test has no active diffusion eigenmode or splitting error.

**Regression check.** First run the lift-only problem. Then run the product-mode problem and measure the gain of v rather than that of u. For either test, add ℓ back before comparing the physical field with its reference.

[University of Illinois CS 555 lecture syllabus](https://relate.cs.illinois.edu/course/cs555-s26/)
