# CS 556 companion problem set

## Algebraic multigrid — interpolation, convergence, and cost

Estimated time is 90–120 minutes. Attempt each problem before reading its worked solution. The exercises extend the coarse/fine splitting, smoothed aggregation, AMG theory, and parallel AMG lectures in the [Illinois CS 556 syllabus](https://relate.cs.illinois.edu/course/cs556-f26/).

### 1. Derive ideal interpolation from a weighted graph

Let $A$ be the Laplacian of a four-node path with consecutive edge weights $4,1,9$. Choose coarse coordinates at nodes 1 and 4 and fine coordinates at nodes 2 and 3. For a coarse vector $c=(c_1,c_4)^T$, define the ideal interpolant as the fine vector $Pc$ of minimum $A$-energy among all vectors with those two endpoint values.

1. Derive the two fine rows of $P$ by minimizing the energy and compute $P^TAP$.
2. Compare against the piecewise constant map $P_0c=(c_1,c_1,c_4,c_4)^T$. Both reproduce constants. Find their energy ratio on the coarse vector $c=(1,0)^T$.
3. Explain why harmonic interpolation may increase stencil width on a general graph and identify what determines the quality of a sparse approximation.

**Worked solution**

The energy is $4(v_1-v_2)^2+(v_2-v_3)^2+9(v_3-v_4)^2$. The stationarity equations at fine nodes are
$$
\begin{bmatrix}5&-1\\-1&10\end{bmatrix}
\begin{bmatrix}v_2\\v_3\end{bmatrix}
=
\begin{bmatrix}4c_1\\9c_4\end{bmatrix}.
$$
The determinant is $49$, giving $v_2=(40c_1+9c_4)/49$ and $v_3=(4c_1+45c_4)/49$. The discrete current $q=4(v_1-v_2)=v_2-v_3=9(v_3-v_4)$ is constant. The endpoint drop equals $q(1/4+1+1/9)=49q/36$. Consequently
$$
P^TAP=\frac{36}{49}\begin{bmatrix}1&-1\\-1&1\end{bmatrix}.
$$
The piecewise constant interpolant assigns the entire unit drop to the edge of weight 1. Its energy is 1, so its energy relative to the ideal result is $49/36$.

In block form, the fine interpolation is $-A_{FF}^{-1}A_{FC}$, which can connect a fine node to coarse neighbors through many intermediate fine nodes. A sparse approximation must capture low-energy changes for the error left by relaxation. Test the energy or the approximation error of representative vectors, check reproduction of known near-nullspace modes, and measure both hierarchy sparsity and two-grid convergence.

### 2. Preserve multiple near-nullspace modes

Consider two aggregate points at $(0,0)$ and $(2,0)$ with planar displacement coordinates ordered $(u_{1x},u_{1y},u_{2x},u_{2y})$. A planar rigid rotation about the origin has infinitesimal displacement $(-y,x)$. Build the local candidate matrix $B$ whose three columns represent unit x-translation, unit y-translation, and unit rotation.

1. Find an orthonormal tentative basis $Q$ and a coefficient matrix $R$ with $B=QR$.
2. Find the squared Euclidean error when projecting the rotation onto the two translation vectors alone.
3. Let a global tentative prolongator satisfy $P_0 B_c=B_f$, and let $P=(I-\omega D^{-1}A)P_0$. Derive the reproduction defect on $B_f$ and how it changes when boundary constraints turn exact null modes into near-null modes.

**Worked solution**

The candidates are $t_x=(1,0,1,0)^T$, $t_y=(0,1,0,1)^T$, and $r=(0,0,0,2)^T$. The first two normalized columns are $q_1=t_x/\sqrt{2}$ and $q_2=t_y/\sqrt{2}$. Subtract the translation projection from $r$ to get $(0,-1,0,1)^T$, so $q_3=(0,-1,0,1)^T/\sqrt{2}$. Thus $Q=[q_1,q_2,q_3]$ and
$$
R=\sqrt{2}\begin{bmatrix}1&0&0\\0&1&1\\0&0&1\end{bmatrix}.
$$
The translation-only residual has squared norm 2, half the rotation vector’s squared norm. A one-node aggregate supplies at most two independent displacement directions, regardless of the number of candidate columns. A rank-revealing factorization can account for this local dependence.

The reproduction defect is $PB_c-B_f=-\omega D^{-1}AB_f$. For exact null modes it vanishes. Boundary constraints can make $AB_f$ nonzero. Estimate the defect in a declared norm, using admissible candidates that respect the constrained degrees of freedom, and test whether the remaining error is reduced effectively by the full cycle.

### 3. Diagnose a coarse space with an exact two-grid factor

Use $A=\operatorname{diag}(1,100)$, two smoothing sweeps with a stipulated error map $S=\operatorname{diag}(99/100,0)$, and the one-dimensional coarse space spanned by $p=(1,a)^T$. Apply one sweep before and after the exact Galerkin correction. The resulting error map is
$$
E=S\bigl(I-p(p^TAp)^{-1}p^TA\bigr)S .
$$

1. Derive the only potentially nonzero eigenvalue of $E$ and compute it for $a=0,1/10,1$.
2. Express the result using the $A$-angle between $p$ and $e_1$, and explain what this example predicts for noisy near-nullspace vectors.

**Worked solution**

Since the two sweeps annihilate the second component before it can enter or leave the full cycle, only $E_{11}$ can be nonzero. Because $p^TAp=1+100a^2$ and $p^TAe_1=1$,
$$
E_{11}=\left(\frac{99}{100}\right)^2
\frac{100a^2}{1+100a^2}.
$$
The factors are 0, $9801/20000\approx0.49005$, and $9801/10100\approx0.97040$, respectively. In the energy inner product, $\cos^2\angle_A(p,e_1)=(1+100a^2)^{-1}$, so the factor is $(99/100)^2\sin^2\angle_A(p,e_1)$. A Euclidean perturbation of size 0.1 gives an energy-angle error of 45 degrees. Coarse candidates with visible high-energy components can therefore degrade the cycle even when they look close in Euclidean coordinates.

### 4. Choose a hierarchy using a parallel cost model

At a fixed machine size, two AMG hierarchies have the following measured inputs. The iteration counts refer to the same outer solver and true-residual target. Setup is reusable across right-hand sides with a fixed matrix.

| Quantity | Hierarchy A | Hierarchy B |
| --- | ---: | ---: |
| Nonzeros by level, in millions | 10, 3, 1 | 10, 6, 3 |
| Setup | 90 ms | 140 ms |
| Outer iterations | 36 | 18 |
| Non-cycle cost per iteration | 1 ms | 1 ms |
| Model for one cycle | 2 ms per million nonzeros plus 4 ms | 2 ms per million nonzeros plus 12 ms |

1. Compute both operator complexities and the break-even number of right-hand sides.
2. Suppose deeper levels become communication-bound at a larger machine size and the cycle’s additive overhead doubles. Recompute the break-even.
3. Propose a benchmark that checks why the model can fail.

**Worked solution**

Operator complexities are $14/10=1.4$ and $19/10=1.9$. At the first machine size the cycle costs are $32$ and $50$ ms, and total solve costs excluding setup are $36(32+1)=1188$ ms and $18(50+1)=918$ ms. For $m$ right-hand sides, B costs less if $140+918m<90+1188m$, or $m>5/27$. One right-hand side is enough. At the larger size the new cycle costs are 36 and 62 ms. The solve costs are 1332 and 1134 ms, so the setup break-even is $m>25/99$. B still wins for one right-hand side, with a smaller modeled per-solve margin of 198 ms.

Time each level separately, with explicit measurements for halo exchange, packing, smoother work, and coarse solve. Report per-rank rows and nonzeros along with median and maximum times so imbalance is visible. Record actual convergence at matched stopping tolerances, compare one solve with repeated solves, and compare the measured timing difference against the model’s 270 ms and 198 ms per-solve predictions. Sparse work can dominate the fine levels while latency or idle ranks dominate coarse levels. A hierarchy’s aggregate nonzero count captures neither rank imbalance nor message latency.
