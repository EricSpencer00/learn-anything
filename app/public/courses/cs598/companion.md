# CS 598 PA problem set — Distributed solver design and verification

Allow 70–90 minutes. Work through the problems before reading the solutions. Assume exact arithmetic for derivations and use the stated wall-clock models for timing. All problem data are original. The exercises extend the course modules on distributed FFTs, conjugate gradients, multigrid, and halo exchange.

## Problems

### 1. A periodic FFT solver inside preconditioned CG

On a periodic 1D grid with eight points, unit spacing, and indices modulo eight, let $B$ be the positive constant-coefficient Laplacian. Let the variable-coefficient operator $A$ have edge weights $a_j$ on edge $(j,j+1)$, where $2\le a_j\le 5$. In both cases enforce a mean-zero solution. Use the Euclidean inner product.

1. A forcing $f_j=6\cos(\pi j/2)$ is given. Derive the stencil symbol and the corresponding mean-zero solution to $Bu=f$. Verify the row at $j=0$ and explain how to handle a forcing that instead contains a nonzero constant offset.
2. Prove $\kappa_2(B^{-1/2}AB^{-1/2})\le 5/2$ on the mean-zero subspace. Explain what the FFT does when applying the preconditioner. Identify the matrix whose condition number appears in your argument and explain why ordinary Euclidean CG on $B^{-1}A$ does not generally have the required symmetry.
3. On a larger instance of the same discretization, unpreconditioned CG takes 78 iterations at 46 µs each. The FFT-based preconditioner costs 95 µs per iteration in addition to that base time, and setup costs 520 µs for this solve. What is the largest iteration count with which preconditioned CG wins? State a numerical check needed for the comparison.

### 2. Weighted Jacobi and coarse-grid correction

For the unit-spacing stencil $-u_{j-1}+2u_j-u_{j+1}$, analyze weighted Jacobi on an infinite grid using error modes $e^{ij\theta}$. Call a mode high frequency when $\pi/2\le |\theta|\le \pi$.

1. Derive the error multiplier for weight $\omega$. Find the positive weight that minimizes its maximum magnitude over the high-frequency band. Compare it with plain Jacobi on the alternating mode and explain why smoothing leaves long wavelengths.
2. Now use three interior Dirichlet nodes, matrix $A=\operatorname{tridiag}(-1,2,-1)$, one coarse unknown, prolongation $P=(1/2,1,1/2)^T$, and restriction $R=P^T$. Compute $A_c=RAP$ and the coarse correction for fine-grid error $e=P$.
3. Repeat the coarse-correction calculation for $e=(1,0,-1)^T$. Compute what one step of the optimal weighted Jacobi from part 1 does to that error. Explain what each operation contributes to this two-grid example.

### 3. Verify a distributed transpose without an FFT

Distribute a $6\times 8$ array by rows across two ranks. Rank 0 owns rows 0–2 and rank 1 owns rows 3–5. After redistribution, rank 0 should own full columns 0–3 and rank 1 full columns 4–7. To make the exchange visible, set $A_{ij}=100i+j$ using zero-based indices and 8-byte values.

1. Each source packs a destination block in row-major order. Write the exact payload rank 0 sends to rank 1. Compute off-rank bytes per rank and list the final six values in column 6 on rank 1.
2. Define the local indexing formula that unpacking should use when each destination stores one whole column contiguously. Express it in terms of global $i,j$ and the destination's first global column $j_0$.
3. A programmer checks only that a transpose followed by its inverse reproduces the input. Explain a packing error this could miss and design a forward-only test. Add one extra test that would reveal a bug hidden by the single two-rank layout.

### 4. Find the overlap limit from actual work

A 2D five-point Jacobi stencil uses periodic square subdomains of side $s$. For a reference subdomain with $s=64$, there are four distinct neighbors. Each directional message sends $s$ doubles. Model the four transfers as serialized with cost $\alpha +\beta m$ per message. Use $\alpha =2$ µs, $\beta=0.001$ µs/byte, and one update cost $\gamma =0.00075$ µs per cell. Assume one phase for the interior and one for the boundary.

1. Give the time without overlap and the ideal time if the four-message phase progresses while the entire halo-independent interior is computed. Compute the maximum savings for $s=64$.
2. In a larger process grid with smaller subdomains, set $s=16$ and recompute the times and maximum savings. Why does perfect MPI progress no longer give much speedup?
3. In a real benchmark, the optimized version shows a much shorter wait time but the same full iteration time. Name a concrete measurement that would identify whether overhead was shifted to another phase and one model assumption that could fail.

## Worked solutions

### 1. A periodic FFT solver inside preconditioned CG

1. Substituting $v_j=e^{2\pi i kj/8}$ into $(Bv)_j=2v_j-v_{j-1}-v_{j+1}$ multiplies it by $2-2\cos(2\pi k/8)=4\sin^2(\pi k/8)$. The given cosine has frequencies $k=2,6$, both with eigenvalue 2. Thus $u_j=3\cos(\pi j/2)$. At $j=0$, $u_0=3$ and $u_1=u_7=0$, giving $2(3)-0-0=6$. Summing the rows of $Bu$ gives zero for every $u$, so a constant offset makes the forcing incompatible. Report the offset. If projection is authorized by the model, remove the mean before solving and set the zero solution mode to zero.
2. Expanding the quadratic forms gives $v^TAv=\sum_{j=0}^7 a_j(v_{j+1}-v_j)^2$ and $v^TBv=\sum_{j=0}^7(v_{j+1}-v_j)^2$. Bounding the coefficients yields $2v^TBv\le v^TAv\le 5v^TBv$. On mean-zero vectors the denominator is positive for $v\ne 0$. Substitute $v=B^{-1/2}w$ to constrain all Rayleigh quotients, and hence eigenvalues, of $B^{-1/2}AB^{-1/2}$ to $[2,5]$. Preconditioned CG equivalently uses CG on that symmetric positive definite transformed operator. It can apply $B^{-1}$ by transforming the residual, dividing the nonzero modes by the Laplacian symbol, and inverting the FFT. $B^{-1}A$ is similar to the symmetric transformed operator but usually fails Euclidean symmetry because $A$ and $B$ need not commute.
3. Baseline time is $78(46)=3{,}588$ µs. The preconditioned time for $k$ iterations is $520+141k$ µs. At $k=21$ it takes $3{,}481$ µs, and at $k=22$ it takes $3{,}622$ µs. The largest winning count is 21. Check explicitly computed $\|b-Ax\|_2/\|b\|_2$ against the same target in each solve, and confirm the solution is in the mean-zero subspace.

### 2. Weighted Jacobi and coarse-grid correction

1. Error updates by $I-\omega D^{-1}A$ with $D=2I$. Substituting the Fourier mode gives $1-\omega(1-\cos \theta)$. On the high-frequency band, $1-\cos \theta$ spans $[1,2]$, so the maximum magnitude equals $\max(|1-\omega|,|1-2\omega|)$. The optimum balances opposite endpoint signs at $\omega=2/3$ and gives $1/3$. Plain Jacobi has multiplier $-1$ at $\theta=\pi$ and leaves its error magnitude unchanged. At small $\theta$, $1-\cos \theta$ is about $\theta^2/2$, so the update factor is near one.
2. $AP=(0,1,0)^T$ and $A_c=P^TAP=1$. Define $e=u-x$, so the fine residual is $Ae$. For $e=P$, the restricted residual is $RAe=1$. Solve for scalar coarse error 1 and add $P$ to $x$, eliminating the fine error exactly.
3. $Ae=2e$, whose inner product with $P$ is zero. The coarse solve therefore gives zero correction. Weighted Jacobi multiplies this fine error by $1-(2/3)(1/2)(2)=1/3$, leaving $(1/3,0,-1/3)^T$. In this example coarse correction eliminates one component that can be represented on the coarse grid. Smoothing reduces a component the coarse solve cannot see.

### 3. Verify a distributed transpose without an FFT

1. Rank 0 sends $[4,5,6,7,104,105,106,107,204,205,206,207]$ to rank 1. Each rank sends $3(4)=12$ values off-rank, or 96 bytes. Rank 1's column 6 must contain $[6,106,206,306,406,506]$.
2. The array index within a destination is $(j-j_0)\cdot 6+i$. For a source that owns global rows from $i_0$, the receive block's packed index is $(i-i_0)\cdot 4+(j-j_0)$. This distinction is essential when a row-major message fills column-major output.
3. If the forward routine permutes two columns and the inverse undoes that same permutation, a round trip passes while the spectral division would apply the wrong wave numbers. Compare every destination entry against $100i+j$ at its promised global coordinate immediately after the forward exchange. Repeat on a shape with unequal ownership, such as five rows split as 3 and 2 if that layout is supported. If only equal slabs are supported, use three ranks and a rectangular array with both dimensions divisible by three to catch hard-coded peer counts.

### 4. Find the overlap limit from actual work

Let $C=\gamma s^2$ be total compute and $I=\gamma (s-2)^2$ be independent interior compute. The time without overlap is $C+H$, where $H=4(\alpha +8s\beta)$. Ideal overlap gives $\max(H,I)+(C-I)=C+H-\min(H,I)$.

| Local side (s) | Compute (C) (µs) | Interior (I) (µs) | Transfer (H) (µs) | Serialized (µs) | Ideal overlap (µs) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 64 | 3.072 | 2.883 | 10.048 | 13.120 | 10.237 |
| 16 | 0.192 | 0.147 | 8.512 | 8.704 | 8.557 |

At side 64 the upper bound on savings is 2.883 µs, a speedup of about 1.282. At side 16 the upper bound is 0.147 µs, a speedup of about 1.017. Both cases have more transfer time than interior work. Making the subdomain smaller removes most work that could hide this transfer while leaving the four startup costs.

Measure rank-maximum iteration time and collect per-rank timestamps for packing, posting, interior work, waiting, and boundary work. Different ranks may dominate different phases, so use full iteration time for the speedup and inspect slow-rank traces to locate shifted work. For example, progress polling could reduce the final wait while increasing interior overhead. Alternatively, concurrent transfers can violate the serialized model, or communication and computation can compete for memory bandwidth.

## Check your work

- Verify each algorithm's invariants. For these problems they include the mean-zero subspace, correct sender and receiver indices, and the distinction between all-cell and interior-only work.
- Relate a calculated speedup to a common numerical accuracy target. A performance prediction is incomplete if different stopping tests lead to different solution quality.
- State which assumptions limit each conclusion. Use at least one small, independently computed reference and one layout or parameter choice that differs from the data used to construct the model.

[Illinois CS 598 PA Fall 2026 syllabus and lectures](https://relate.cs.illinois.edu/course/CS598PA/)
