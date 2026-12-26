# Reading notes for the opening of the map (my own notes: what each source states, where)

## mackenzie (quant-ph/0004090), hbar = 1 unless restored; step delta = T/N; q_0 = q, q_N = q'
- 2.1 (eqs 1-12): K(q',T;q,0) = <q'|e^{-iHT}|q>; composition; N-fold slicing; short-time kernel;
  delta as momentum integral; midpoint rule for V; phase-space path integral; Gaussian momentum integrals give
  (m/2 pi i delta)^{N/2}; K = int Dq e^{iS}.
- 2.2.1 free particle: (13) momentum form; (14) K = (m/2 pi i T)^{1/2} exp(i m (q'-q)^2/2T); (15) hbar restored,
  phase = classical action of straight path.
- 2.2.2 oscillator: (16) q = q_c + y, y(0)=y(T)=0; linear term vanishes; Jacobian 1; (17)
  K = (m w/2 pi i sin wT)^{1/2} e^{iS[q_c]}; S[q_c] = (m w/2 sin wT)((q'^2+q^2) cos wT - 2 q' q).
  Fluctuation integral not carried out: two routes named (position space; Fourier sine modes a_k). No caustics.
- 3 classical limit (no numbered eqs): S[q+eta] = S[q] + int eta dS/dq + O(eta^2); neighbouring paths differ in
  phase by (1/hbar) int eta dS/dq, large when hbar small, so they cancel; at a stationary path the first-order
  term is absent, neighbours add. Needs action scale >> hbar. No quantitative width given (left as an exercise).

## skinner ch. 3 (AQFT/chap3.pdf), Euclidean time, target (N,G), S = int (1/2 G xdot xdot + V) dt
- 3.1.1: (3.4) H; (3.5) heat kernel K_T(y0,y1) = <y1|e^{-HT/hbar}|y0>; (3.6) heat equation; (3.7) rotation to
  Schrodinger; (3.9) flat kernel (2 pi hbar t)^{-n/2} exp(-|x-y|^2/2 hbar t); (3.10)-(3.11) small-time form on a
  curved target; (3.12) N chunks; (3.13) concatenation; (3.14)-(3.17) measure and path integral for fixed ends.
- 3.1.2: (3.18)-(3.20) Z(T) = Tr e^{-TH} = integral over loops (maps from a circle).
- 3.1.3: (3.21)-(3.26) insertions = time-ordered products; (3.27) no derivatives: nothing depends on order.
- 3.2.1: (3.28) p = G xdot; (3.29a,b) x(t) xdot(t-) vs x(t) xdot(t+); (3.30) difference = hbar K_T;
  (3.31)-(3.32) on the lattice: integrate by parts in x_t, concatenate; (3.33) <(x-y)^2> = hbar t.
  Typical paths continuous, nowhere differentiable; naive continuum action does not exist on them.
- 3.2.2: (3.34) cubes argument: no translation-invariant measure in infinite dimensions; (3.35) Wiener measure
  = slices times Gaussian weight together; (3.36) Kac's formula with potential.

## grosche (hep-th/9302097)
- II.1: (1.1) Schrodinger eq on a manifold; (1.3) kernel; (1.6) flat lattice definition, eps = T/N;
  (1.7)-(1.8) DeWitt curved-space integral, Delta V = -hbar^2 R/6m at prepoint; (1.9)-(1.10) Trotter;
  (1.16)-(1.17) table of correspondence rules (Weyl, symmetric, standard, anti-standard, Born-Jordan).
- II.2 Weyl: (2.1) p_a = (hbar/i)(d_a + Gamma_a/2), Gamma_a = d_a ln sqrt g; (2.2) H Weyl ordered;
  (2.3) Delta V_Weyl = (hbar^2/8m)(g^{ab} Gamma^d_{ac} Gamma^c_{bd} - R); midpoint lattice (2.24);
  (2.30) Delta q^a Delta q^b ~ (i eps hbar/m) g^{ab}.
- II.3 product ordering: g_ab = h_ac h_bc; (3.6)-(3.7) Delta V_Prod; (3.15) product-form lattice.
- Lattice point for the metric changes Delta V at order hbar^2; lattice point for V does not matter.
- III.1: (1.4) free kernel in D dims and Fourier form; (1.6) energy Green function.
- III.2: (2.1) general quadratic Lagrangian; (2.6) K = e^{iS_cl/hbar} F; (2.10) F = (m/2 pi i hbar f)^{1/2},
  f = lim eps det B; (2.12) g'' + w^2(t) g = 0, g(t')=0, g'(t')=1; (2.14) kernel for 0 < wT < pi;
  (2.15)-(2.18) Mehler formula gives spectrum E_n = hbar w (n+1/2) and Hermite eigenfunctions;
  (2.19)-(2.20) beyond first half period: Maslov phase exp(-i pi (1/2+n)/2) with |sin wT|;
  (2.21) at T = n pi/w kernel = exp(-i pi n/2) delta(x' - (-1)^n x'').

## mackenzie 1.2, 2.1 detail, 5
- 1.2: path integrals give no new single-particle results; value is intuition (double slit), clean classical
  limit, and field theory.
- 2.1: (1) K = <q'|e^{-iHT}|q>; (2) split at t1; (3) N steps delta = T/N; (4) first-order expansion of short-time
  factor; (5) delta function as dp/2pi integral; (6) H term gives p^2/2m + V(q_{j+1}); (7) one-step kernel with
  H(p_j, qbar_j), qbar_j midpoint; choice of point for V immaterial in the limit; (8) product, qdot_j =
  (q_{j+1}-q_j)/delta; (9) N momentum integrals, N-1 position integrals; (10) phase-space form; (11) momentum
  integrals done: (m/2 pi i delta)^{N/2}, damping exp(-eps p^2) for convergence; (12) K = int Dq e^{iS}.
  (10),(12) are shorthand for (9),(11) at N -> infinity; Dq is a notation; (10) general, (12) for H = p^2/2m + V.
- 5: (30) Z = sum e^{-beta E_j}; (31) int dq K(q,-i beta; q,0) = Z; (32) Euclidean path integral, weight e^{-S_E}.

## srednicki ch. 6 (hbar = 1)
(6.1) H; (6.2) N+1 steps, N insertions; (6.3) BCH; (6.4) split kinetic/potential; (6.5) momentum insertion;
(6.6) Weyl ordering for general H; (6.7) midpoint rule qbar_j; (6.8) phase-space integral; (6.9) Lagrangian
form if H quadratic in p; (6.10) qdot = dH/dp; (6.11)-(6.13) insertions give time-ordered products;
(6.14) functional derivative; (6.15)-(6.18) sources f, h: H -> H - f q - h p; derivatives give T-products;
(6.19)-(6.21) ground-to-ground amplitude, H -> (1 - i eps) H; (6.22)-(6.23) perturbation theory by functional
derivatives.
## srednicki ch. 7
(7.1) H osc; (7.3) Lagrangian form with eps; (7.4) Fourier convention q~(E) = int dt e^{iEt} q(t);
(7.6) action in E; (7.7) shift x~ = q~ + f~/(E^2 - w^2 + i eps); (7.10) <0|0>_f = exp{(i/2) int dE/2pi
f~(E) f~(-E)/(-E^2 + w^2 - i eps)}; (7.11) time-domain; (7.12) G(t) = int dE/2pi e^{-iEt}/(-E^2 + w^2 - i eps);
(7.13) (d^2 + w^2) G = delta; (7.14) G(t) = (i/2w) e^{-i w |t|}; (7.15)-(7.18) T-products: <0|T Q1 Q2|0> = G/i;
2n-point = i^{-n} sum over pairings. (m = 1 from 7.3 on? check: G has no m; source normalisation.)

## osborn 1.1-1.2 (hbar = 1, K(q,q';t) = <q|e^{-iHt}|q'>)
(1.16) kernel; (1.17)-(1.19) slices; (1.20)-(1.26) free kernel via momentum integral and Fresnel integral;
(1.27)-(1.30) BCH, Trotter; (1.31)-(1.39) discretised integral, action, measure d[q];
oscillator: (1.42)-(1.43) classical solution; (1.44)-(1.47) on-shell action by integration by parts; (1.48) w->0
check; (1.49)-(1.52) q = q_c + f, exact split, measure translation invariant; (1.53) sine series; (1.54)-(1.56)
action and measure in modes; (1.57) Fresnel; (1.58) infinite product; (1.59) free normalisation C_0;
(1.60) prod (1 - w^2T^2/n^2pi^2) = sin wT/wT; (1.61) factor sqrt(m w/2 pi i sin wT); (1.62) kernel;
(1.63)-(1.66) spectral sum, T = -i tau, tau -> infinity picks ground state; (1.67)-(1.70) Euclidean;
(1.71)-(1.79) tunnelling, E = 0 path, Gamow factor; (1.80)-(1.81) ordering ambiguity carries over:
different discretisations can give different answers.

## dunne (0711.1178)
s1: (1) semiclassical prefactor = 1/sqrt det; s2: (5) proper time, (6) heat-kernel expansion, (7)-(8) zeta
definition det = exp(-zeta'(0)). s3: (9) Dirichlet problem on [0,L]; (10) phi(0)=0, phi'(0)=1; (11) det = phi(L)
(as a ratio); (12)-(13) det(-d^2+m^2)/det(-d^2) = prod(1 + m^2L^2/n^2pi^2) = sinh mL/mL both ways;
(14)-(16) Poschl-Teller; (17) reflectionless; (18)-(20) general boundary conditions 2x2; (21)-(25) radial.

## etingof ch. 1 and 2 and 6
1.1: Newton (1.1); H; Hamilton (1.2); L, S; first variation = -int (grad U + m q'') eps; fixed endpoints;
Remark 1.1: a critical point, not necessarily a minimum (stationary action). 1.3: Brownian paths with density
e^{-S/kappa}; (1.7)-(1.8) correlation functions; kappa -> 0 gives classical trajectory. 1.4: (1.9) quantum
postulate: kappa -> -i hbar... e^{iS/hbar}; Remark 1.10: classical limit by cancellation, stationary phase.
1.6: only the Wick-rotated integral is rigorous; Feynman-Kac connects the pictures.
2: Lemma 2.1 Fourier transform of Gaussian; Thm 2.2 I_g'(hbar) = I_{Delta_B g/2}; Thm 2.6 Laplace 1D:
int g e^{-f/hbar} = hbar^{1/2} e^{-f(c)/hbar} I(hbar), I(0) = sqrt(2pi) g(c)/sqrt(f''(c)), I smooth on [0,inf);
Rem 2.7 coefficients; Thm 2.8 stationary phase 1D: I(0) = sqrt(2pi) e^{+-i pi/4} g(c)/sqrt|f''(c)|; Lemma 2.10
no critical point: O(hbar^n) / rapidly decaying; Rem 2.11 hbar -> i hbar; (2.8) model integral, a_n =
(-1)^n sqrt(2pi) (4n-1)!!/(2^n n!) zero radius; 2.5 Borel; (2.9) Stirling from f = x - log x, a_1 = 1/12;
Thm 2.16-2.17 d dims: (2pi)^{d/2} e^{i pi sigma/4} g(c)/sqrt|det Hess|, sigma signature; Thm 2.18/Cor 2.19 Morse
lemma; Lemma 2.21; Rem 2.22 several critical points add.
6: A = -d^2/dt^2 + m^2; (6.2) G(t) = e^{-m|t|}/2m; Rem 6.4 Euclidean A invertible, unrotated not;
U = m^2q^2/2 - sum g_n q^n/n!; Feynman rules; Prop 6.8 Wick: G_2k = hbar^k sum pairings; Ex 6.9 2-pt to order g
(quartic): e^{-m|t|}/2m + (g/16m^4) e^{-m|t|}(1 + m|t|); 6.5 clustering; 6.6 Z(J), W = log Z(J)/Z(0) connected;
Prop 6.17 W_0 = -S_E(q_J) + (q_J,J), W_1 = -1/2 log det; (6.4) G_L on the circle; Rem 6.29 Z(m,L) =
1/(e^{mL/2} - e^{-mL/2}); Ex 7.27 = Tr e^{-LH}.

## mnev (1707.08096) 3.1, 3.2, 3.7
3.1: (31) 1D Gauss; (32) int e^{-Q} = pi^{n/2} det Q^{-1/2}; (33) Fresnel; (34) int e^{iQ} = pi^{n/2}
e^{(pi i/4) sign Q} |det Q|^{-1/2}; Remark 3.1: defined with a damping e^{-eps Q_0}, eps -> 0.
3.2: Thm 3.2 stationary phase on a manifold, compact support, nondegenerate critical points: sum over critical
points of e^{ikf} (2pi/k)^{n/2} |det f''|^{-1/2} e^{(pi i/4) sign f''} mu + O(k^{-n/2-1}). Lemmas 3.4-3.6:
no critical point => faster than any power (integrate by parts); only the jet at the point matters.
Proof: partition of unity, Morse lemma, Fresnel integral.
3.7: Thm 3.48 full series = leading term x exp( (1/hbar) sum over connected graphs, vertices valency >= 3,
hbar^{loops}/|Aut| x weight ), propagator i f''^{-1}, vertices i d^d f. Thm 3.50 Laplace 1D; Thm 3.51
Feynman-Laplace in n dims.
