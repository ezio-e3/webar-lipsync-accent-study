# Analysis report: accent × lip-sync WebAR study (N = 28, v3.2)

Report writer: review agent `28`. Source of every number: `analysis/review/v3/VERIFIED_LEDGER_v3.md` (cited as [entry], e.g. [F3]). Method citations from section L of the earlier verified ledger (`analysis/review/VERIFIED_LEDGER.md`), which still apply, are cited as [L1]–[L28]; new ones as [L29]–[L32]. Conflict resolutions: [XR-1]–[XR-7] (ledger section XR; detail in `27_cross_review.md` §3).

---

## 0. Read me first

This report presents the analysis of the database snapshot `export_2026-11-25` (N = 28 usable participants) [A7][Conv].

This is a technical report of the confirmatory and sensitivity analyses of the 2 × 2 within-subject WebAR study (accent: Familiar/Ghanaian vs Unfamiliar/French-accented English; lip-sync: Synchronised vs Degraded). It is source material for the thesis, not thesis prose.

- **Data snapshot:** `<data-export-dir>/export_2026-11-25/json/`; 31 completed sessions, 28 usable participants [A7][Conv].
- **Script:** `analysis/run_analysis_v3.R`, version v3.2 (with review fixes G1–G4 in `analysis/review/v3/FIXES_v3_1.md`). Outputs: `analysis/output_v3/` (v3.2; v3.0 and v3.1 archived).
- **Review:** phase-3 agents `21`–`26` re-derived the numbers from the raw export with their own code; agent `27` cross-reviewed them and wrote the ledger, and checked v3.2 against v3.1 (only the TLX power curve changed, now with a Kenward-Roger in-loop test; every model value is identical).

Status of each value (as in the ledger):

- **V** = VERIFIED: independently reproduced from the data by at least one reviewer.
- **VA** = VERIFIED-ARITHMETIC: the formula was re-applied to the reported inputs.
- **R** = REPORTED with a consistent but not identical independent check (Monte Carlo values).
- **†** = REPORTED-NOT-REPRODUCED: from the output only; it may be stated but carries a dagger everywhere.

Report-specific markers (exempt from the ledger check, listed by the checker):

- A superscript **ᵈ** marks a **derived** value, computed in this report from ledger values with the formula stated next to it.
- **[meta]** marks software metadata copied from the header of `results_v3.md` (not a ledger value).

If more participants complete, every number changes and the script must be re-run from the new export and re-reviewed. Command:

```
PATH="<R library with the packages listed>/bin:$PATH" \
  Rscript analysis/run_analysis_v3.R <data-export-dir>/export_YYYY-MM-DD/json analysis/output_v3
```

The hard-coded decisions in the script (researcher = enrolment `1`, PXX1 as the borderline-engagement participant, named item screens, SESOIs) must be re-checked against any new export.

---

## 1. Summary of findings

- **Sample.** 102 people opened the study, 97 started, 31 completed and 28 were usable [A1][A2][A7]. The analysed set is 215 clips, 8,042 DRT hits and 430 comprehension items [A18]. Attrition was driven by the headphone screen: 28/75 (37.3%) failed [A5].
- **The accent manipulation worked on perception.** More exposure to Ghanaian than French-accented English (23/0 non-zero pairs, W+ = 276, r = 1.00, p < .001) [D3]; the French speaker was rated harder to understand (M 4.18 vs 2.36; exact p = .00058, r = 0.80) [D4]; and more accented (M 6.14 vs 4.36; exact p = .0023, r = 0.69; sign test p = .035) [D5].
- **Primary hypothesis (accent × lip-sync interaction) on DRT reaction time: not significant.** Log-RT a:l = 0.0430 (SE 0.0431), t(3.94) = 1.00, p = .375, a ratio of ratios of +4.39%, 95% CI [−7.44, +17.73] [F3]. The additive check agrees: mean RT a:l = 22.37 ms (32.19), t(3.84) = 0.70, p = .527 [F5].
- **Interaction on NASA-TLX workload: not significant.** Kenward-Roger (primary): a:l = 0.187 (SE 0.194), t(3.99) = 0.97, p = .389, 95% CI [−0.352, 0.726] [F9]. Satterthwaite sensitivity: p = .335 [F10].
- **No main effect of accent or lip-sync on RT or workload**, and no a, l or a:l term is significant in any RT or TLX model, primary, covariate or sensitivity (min p = .220 Satterthwaite; .286 under TLX KR) [F18].
- **Comprehension: no effect is significant on any test in any item set** (smallest p: bootstrap .250, LRT .172, Wald .144) [G11]. Accent b = −0.618, p_boot = .250 [G3]; a:l b = 0.332, p_boot = .763 [G5]. The screened set equals all items [G7]. The sign of a:l flips across item sets (+0.33, −0.44, −1.11) and is not interpretable [G12].
- **The null interactions are undetermined, not evidence of absence.** All interaction TOSTs are "undetermined" [H1][H2][H3][H4]. With design df ≈ 4, equivalence of the interaction at these SESOIs cannot be reached for RT, mean RT or comprehension even with an estimate of exactly 0; for TLX only if the clip variance is truly 0 [H6]. Power at 1× SESOI: log RT .132, TLX (KR) .342 in the best case (clip variance 0), comprehension .06 [J2].
- **Lip-sync main effect, equivalence (post hoc SESOIs, descriptive, α = .05, N = 28, 8 clips)** [P16]:
  - **TLX:** lip-sync effects of ±0.5 points or more on Raw NASA-TLX (1–7) are rejected: KR TOST p = .004, 90% CI [−0.22, 0.20], estimate −0.01. This holds at clip variance 0.0196 (p = .012) and at the REML 95% upper limit 0.061 (p = .035), and would fail only above ≈ 0.087 [P16][P10].
  - **DRT RT:** the 90% CI is −3.6% to +5.6%, so slowing above ≈ 5.6% is unlikely; equivalence at the planned ±5% is not shown (p = .068, undetermined) [P16][P1]. The bound depends on the clip-variance estimate, and the DRT's sensitivity in this task is uncertain [P13][P14].
  - **Mean RT and comprehension:** undetermined (p = .107 and p = .176) [P3][P12].
- **TLX precision depends on an unknown clip variance.** At clip variance 0.0196 the TLX TOST p is .161 and power at 1× SESOI .23; at 0.061 they are .239 and .145 [J10][J11]. TLX is not "the best-powered outcome" [K2].
- **One covariate effect: workload ratings fell across the session**, by ≈ 0.09 points per clip (b = −0.0915, p = .020; KR p = .020) [F25]. The RT position effect is not significant (+0.51%/clip, p = .244) [F24].
- **Bayes factors only as ranges:** log RT BF01 1.28–40.69 [I1], TLX 1.76–9.13 [I2], comprehension 2.65–19.40 [I3]; the upper RT value conflicts with the TOST and must not be quoted alone [I4].
- **Analysis choice matters only for comprehension accent.** By-participant paired t-tests (items/clips fixed) give an accent difference on comprehension (p = .006) that the mixed model does not support (p_boot = .250) [G19]; every other conclusion is the same under both approaches (§6.9).

---

## 2. Data and participants

### 2.1 Participant flow

| Stage | n | Definition / note | Ref | Status |
|---|---|---|---|---|
| Opened the study (registration) | 102 | participants table | [A1] | V |
| Started a session | 97 | | [A2] | V |
| Finished setup checklist | 78 | operational definition: selected a headphone type | [A3] | V |
| Took headphone screen / passed | 75 / 47 | pass ≥ 5/6 (Woods et al.) | [A4][L14] | V |
| Reached videos / completed / usable | 41 / 31 / 28 | completed = has `post_experiment_responses`; usable = completed and ≤ 2 excluded clips | [A7][A8] | V |

- Headphone screen: 28/75 (37.3%) failed; 20 scored ≤ 2/6 on attempt 1 [A5]. First-attempt scores of the 28 who failed: 0×5, 1×9, 2×6, 3×7, 4×1 [A6].
- Participants excluded (> 2 excluded clips): PXX2 (8 clips), PXX3 (6), PXX4 (3) [A8]. PXX2: hit rate < .50 on 8 clips (+1 blur); PXX3: hit rate on 6 (+2 blur); PXX4: page-hidden/blur during playback on 3 clips (g1, g4_degraded, f4_degraded) [A9]. Exclusion criteria are the frozen set `2026-10-14-v1`; re-applied to every completed session, 0 of 248 decisions disagree with the stored ones [A16].

### 2.2 Clip exclusions

- Completed sessions: 248 clips, 26 excluded [A10]. Usable participants: 224 clips, 9 excluded [A11].
- The 9 usable-participant exclusions: PXX5 f3 (blur); PXX5 f6_degraded (look-away); PXX6 f2 (look-away); PXX7 f3 (look-away, 0.532); PXX8 f3 (look-away); PXX9 f2 (hit rate .026); PXX10 g1, PXX11 g4_degraded, PXX12 g5_degraded (no DRT rows) [A12].
- By reason: look-away 4, blur/hidden 1, "hit rate" 4 (= 1 behavioural + 3 technical) [A14]. By cell: F+Degraded 2, F+Sync 1, U+Degraded 1, U+Sync 5; 6 of 9 are Unfamiliar [A15].
- No borderline decisions among new participants: highest kept look-away 0.159; lowest kept hit rate 0.55 (PXX12 f2) [A17].
- ISO-style check: under ISO scoring (premature excluded), 15 of the 245 completed-session clips with ≥ 1 DRT row fall below .50, the same as under the project rule; 0 decisions differ. The other 3 completed clips have no DRT rows and are excluded under either rule [A20].
- Blur counters are not interruptions: 50 kept clips have `window_blur_count` > 0; these blurs occurred before the first play [A21] (count V; timing rule † for new participants).

**Technical exclusions (video stalling).** Three clips were excluded by the frozen "no resolved probes" rule but have **zero DRT rows of any kind**. The video stalled repeatedly in each: `stuck_recovery` events PXX12 g5_degraded 163, PXX10 g1 162, PXX11 g4_degraded 146, whereas all other 276 trials have median 0 such events and maximum 73 (and those still logged DRT rows) [A13]. These are **technical (playback) exclusions, not behavioural**; only 1 hit-rate exclusion is behavioural (PXX9 f2) [A13]. That the stalling *caused* the missing DRT rows is an inference [A13]. They stay excluded under the frozen rule (open decision D14).

### 2.3 Analysed set

- 28 participants, 215 clips, 8,042 DRT hits, 430 comprehension items (question index 0 and 1 only) [A18].
- Every participant has all 4 cells; every kept clip has exactly 1 TLX row and 2 items [A19].

### 2.4 Sample (N = 28)

All values V.

| Characteristic | Value | Ref |
|---|---|---|
| Age | 18–61, M 28.21, SD 7.65, Mdn 28 | [B1] |
| Gender | 18 male, 10 female | [B2] |
| English | 20 L1; L2 (n = 8): C2 4, C1 2, B2 1, B1 1 | [B3] |
| Status | working professional 10, postgraduate 11, undergraduate 6, other 1 | [B4] |
| Qualification | Bachelor's 15, Master's 6, secondary 5, doctorate 2 | [B5] |
| AR/VR experience | a few times 18, never 10 | [B6] |
| Device | iPhone 15, Android phone 11, tablet 2 (PXX13, PXX14; inferred from user agent, X11 Linux) | [B7] |
| Headphones | Bluetooth 20, wired 8 (27 from `audio_setup`, 1 (PXX5) from the event fallback) | [B8] |
| Counterbalancing orders 0–7 | 4,5,2,5,5,2,3,2 (not balanced); condition order equals the actual trial sequence in all 28 sessions | [B9] |
| Session duration | median 51.30 min overall; 49.66 min (range 33–86) for the 2-question version | [B10] |
| 3-question version | 5 usable participants (PXX15, PXX16, PXX17, PXX18, PXX19); only questions 0–1 analysed | [B11] |
| Researcher's own session (PXX15) | included; sensitivity analysis without PXX15 | [B12] |

### 2.5 Data quality

- Level CSVs equal the raw rebuild: clip 215/215 rows, 0 mismatches in 14 columns; probe and item multisets identical [C1].
- DRT timing: all analysed hits 101–2,481 ms (inside the 100–2,500 window) [C2].
- Comprehension scoring: `is_correct` = (selected == key) in 430/430 analysed rows [C3].
- TLX `average_score` is the unweighted mean of six 1–7 subscales, stored to 2 dp (max difference 0.0033); unrounded means move TLX a:l by 0.0008 (0.1882 vs 0.1874); quote the stored-score value [C4][XR-4].
- Overall DRT hit rate (project rule, premature = miss): .9676 (mean of clip rates); .9664 (mean of participant means) [C5]. ISO-style: .9704 (clip mean); .9693 (participant mean) [C6].
- Premature responses (analysed clips) 26; false alarms per clip 1.549; median baseline RT 451.25 ms [C7]. Kept-clip DRT totals: Hit 8,042, Miss 241, Premature 26, FA 333 [C8].
- Self-reports (215 kept clips): interrupted no 166, briefly 42, yes 7; volume changed 7 [C9].

---

## 3. Manipulation checks

Method: Wilcoxon signed-rank, zero differences dropped, midranks, matched-pairs rank-biserial r; sign test alongside; the normal-approximation p is labelled approximate. Higher = harder / more accented [D3].

| Check | Descriptives | Test | Ref | Status |
|---|---|---|---|---|
| Exposure | Ghanaian: daily 26, monthly 1, < monthly 1. French: < monthly 14, monthly 8, never 3, daily 3 | see next row | [D1][D2] | V |
| Exposure Ghanaian > French (PRIMARY) | 23 non-zero pairs (5 zeros), 23/0 | W+ = 276, W− = 0, r = 1.00; exact p = 2.38 × 10⁻⁷, report p < .001; sign test 23/23, p = 2.4 × 10⁻⁷; approx p = 1.7 × 10⁻⁵, z = −4.30 | [D3] | V |
| Comprehensibility (PRIMARY) | Ghanaian M 2.36 (SD 2.13, Mdn 1.5); French M 4.18 (SD 1.79, Mdn 4.5); French harder 19, equal 7, Ghanaian harder 2 | W+ 208, W− 23; exact p = .00058; r = 0.80; sign 19/21, p = .00022; approx p = .0012 | [D4] | V |
| Accentedness (secondary) | Ghanaian M 4.36 (SD 2.53, Mdn 4, IQR 2–7); French M 6.14 (SD 1.74, Mdn 6); French more 17, equal 5, Ghanaian more 6 | W+ 233.5, W− 42.5; exact p = .0023; r = 0.69; sign 17/23, p = .035; approx p = .0035 | [D5] | V |

- The JSON stores Monte Carlo p values for exposure (bound 5.0 × 10⁻⁶) and accentedness (.0022), correctly labelled; the exact values above are from agent `26`'s enumeration [D3][D5][XR-5].
- Exposure-mismatch participants: PXX20, PXX9, PXX16, PXX17; all four are ties (equal exposure to both accents), none is a reversal [D6]. Without them (N = 24): exposure 23/23, p = 2.4 × 10⁻⁷; comprehensibility exact p .0047, r .75; accentedness exact p .0090, r .66, sign p .064 [D7] (reviewer values).
- Without the researcher (N = 27): exposure p 4.8 × 10⁻⁷; comprehensibility unchanged; accentedness exact p .0017, r .72 [D8] (reviewer values).
- Lip-sync mismatch noticed (asked from memory, not tied to condition): never 6, in a few videos 11, about half 4, most 7 [D9]. Awareness answers mentioning lip/sync/mouth 0, accent 1 [D10].
- PXX11 rated Ghanaian 9/9 on both scales vs French 4/4, the largest reversal; possibly a scale misreading; note only, do not exclude [D11].
- Keep separate: comprehensibility is a perception result, not comprehension accuracy.

---

## 4. Descriptive results

Cell means are means of participant means, ±1 SE across participants, n = 28 per cell [Conv]. F = Familiar (Ghanaian), U = Unfamiliar (French-accented); Sync = Synchronised, Deg = Degraded.

| Outcome | F+Sync | F+Deg | U+Sync | U+Deg | Ref | Status |
|---|---|---|---|---|---|---|
| Median RT (ms) | 476.44 (24.04) | 466.98 (20.59) | 476.17 (26.97) | 489.79 (26.81) | [E1] | V |
| Mean RT of hits (ms) | 522.72 (29.61) | 511.06 (23.74) | 521.18 (30.93) | 534.22 (31.38) | [E2] | V |
| Hit rate (project rule) | .9648 (.0123) | .9662 (.0091) | .9668 (.0116) | .9674 (.0109) | [E3] | V |
| Hit rate (ISO-style) | .9690 (.0116) | .9706 (.0083) | .9685 (.0110) | .9694 (.0105) | [E4] | V |
| Raw TLX (1–7) | 3.506 (.268) | 3.403 (.270) | 3.524 (.279) | 3.631 (.258) | [E5] | V |
| Comprehension, all items | .759 (.047) | .723 (.052) | .625 (.054) | .652 (.052) | [E6] | V |
| Comprehension "screened" | identical to all items (no item < 25%) | | | | [E7] | V |

---

## 5. Statistical methods

Methods are those implemented in `run_analysis_v3.R` and checked by the review agents.

### 5.1 Design and coding

- 2 × 2 within-subject design; each clip exists in one condition only (clips nested in cells), so no by-clip slopes are possible [L1]. Only 8 clips, 2 per cell; the design df for a, l and a:l are ≈ 4 [K1]. Counterbalancing by Williams Latin square (Williams 1949, Aust J Sci Res A 2(2), 149–168; issue 2, not 3) [L25].
- Effect coding (±0.5): a = +0.5 Unfamiliar / −0.5 Familiar; l = +0.5 Degraded / −0.5 Synchronised; a:l = lip-sync cost (Unfamiliar) − lip-sync cost (Familiar) [Conv]. Citation: Schad et al. 2020 (abstract only) [L22].
- DRT parameters: 3–5 s interval, 1 s stimulus, hit 100–2,500 ms (ISO 17488:2016) [L13]. Premature responses were scored as misses, a conservative deviation from ISO 17488; the ISO-style rate changes no decision [K10]. "Mean RT of hits" is the usual DRT summary; do not attribute it to ISO [L13].
- NASA-TLX: raw (unweighted) mean of the subscales on a 1–7 scale, a disclosed deviation; not comparable to 0–100 norms unless rescaled (x−1)/6 × 100 [K8][L23].
- Comprehension: four-option multiple-choice items; only question index 0 and 1 are analysed for every participant [A18].

### 5.2 Linear mixed models (RT, TLX)

- Estimation: lme4, REML, best of 5 `allFit` optimisers [Conv]. All non-TLX models are non-singular, and all 5 optimisers converge to the reported criterion (spread ≤ 1.5 × 10⁻⁹ restarted from the best fit) [F15].
- Random-effects rule: start from `(1 + a + l + a:l || participant) + (1|clip)`, plus `(1|participant:clip)` for probe-level RT and `(1|item)` for comprehension; remove only terms whose variance is estimated at exactly 0; `(1|clip)` is kept in LMMs even at variance 0 (design-required) [Conv]. Dropped terms are exactly zero (θ < 1e-4); final structures match an independent drop loop in all 18 models [F16].
- Citations for the rule: Barr et al. 2013, JML 68:255 [L1]; GLMM FAQ and lme4 `?isSingular` for removing exactly-zero variance terms [L2]. Do not attribute the rule to Matuschek et al. 2017; Bates et al. 2015 only for "overparameterisation may lead to uninterpretable models" [L2].
- **Degrees of freedom (changed).** Satterthwaite (lmerTest) is primary, **except where the by-clip variance is estimated at exactly 0, where Kenward-Roger (pbkrtest) is primary**. That covers every TLX model at N = 28 [Conv]. KR was computed for clip-level models only; it is not available for the probe-level RT models (n = 8,042) [Conv]. In the RT clip-level models Satterthwaite and KR agree closely (df 3.8 vs 4.0); they differ in every TLX model [K5].
- **Why KR is primary for TLX** [F11][L29][L30][L31]:
  - At θ_clip = 0 the derivative of Var(b_a:l) with respect to θ_clip is exactly 0, so Satterthwaite (lmerTest's delta method on θ; Kuznetsova et al. 2017 JSS 82(13), Appendix A [L31]) ignores the clip level and its df revert to the residual df (≈ 184) although a, l and a:l vary only between 8 clips [F10][F11][K2].
  - The design (containment, "inner-outer") df are 8 clips − 4 cells = 4. KR reproduces them (df 3.99–4.02) [F11][F17]. A by-clip check (lm, df 4) gives a:l p = .310, consistent with KR [F11].
  - The Satterthwaite df are unstable: leaving out PXX6 alone gives a clip variance of 0.0083 and Satterthwaite df 3.90 (p = .475) [F11]. Karl et al. 2026 (arXiv:2602.10026, preprint) describe this discontinuous jump to the pooled residual df at a zero variance [L30].
  - Simulation (agent `24`, 1,000 reps per cell): given a zero clip-variance estimate, Satterthwaite's Type I error is .19 at a true clip variance of 0.0196 (KR .05) and .38 at 0.05 (KR .15) [F12].
  - Sources: GLMM FAQ df section ("K-R is probably the most reliable option"; the "inner-outer" rule) and Halekoh & Højsgaard 2014, JSS 59(9) (KR for variance-component models; reproduces the exact F test in balanced designs) [L29]. Luke 2017 is not cited for this choice (its simulations do not cover boundary fits) [L32].
  - The TLX clip variance is a genuine boundary estimate, not an optimiser failure: the REML profile rises monotonically from 0, and the method-of-moments estimate is < 0 [F13]. Its REML-profile 95% upper limit is ≈ 0.061 (≈ 0.037 with the boundary-mixture critical value 2.71) [F14]. 0.020 is an ML-profile limit and must not be called the REML upper bound [F14][XR-1].
- Models as finally fitted:

| Model | Final random-effects structure (fixed part `a*l`) | Ref |
|---|---|---|
| log RT, probe level (PRIMARY RT) | `(1|participant) + (0+al|participant) + (1|clip) + (1|participant:clip)`; a and l slopes dropped (variance 0); REML criterion 2942.450; not singular | [F1] |
| Mean RT of hits, clip level (ms) | `(1|participant) + (1|clip)` (all slopes 0) | [F5] |
| Median RT, clip level (ms) | `(1|participant) + (0+a|participant) + (1|clip)` | [F6] |
| Raw NASA-TLX, clip level (PRIMARY workload) | `(1|participant) + (1|clip)`; all slopes dropped; clip variance exactly 0 (singular, kept); variances participant 1.811, clip 0, residual 0.503; KR primary | [F7] |

- Log RT tests a multiplicative (ratio) effect; % = `100(exp(b) − 1)`. Citation: Lo & Andrews 2015; caveat: they prefer a Gamma/inverse-Gaussian identity-link GLMM, which was not run [L5]. The ms models are additive checks and agree [K9].
- Simple effects: lip-sync cost within each accent, emmeans; Satterthwaite for RT, KR for TLX [F22].
- Covariate models: centred position with a by-participant position slope; Bluetooth ±0.5. The position slope is supported (REML LRT RT χ² = 10.17, p = .0014; TLX χ² = 62.1, p < 10⁻¹⁴) [F28].
- Sensitivity: Matuschek-style backward LRT selection (α = .20) [L3][F34].

### 5.3 Comprehension GLMM and test hierarchy

- Primary model: `correct ~ a*l + (1|participant) + (0+l|participant) + (1|item)`, binomial logit, Laplace; a and al slopes and `(1|clip)` dropped (variance 0); not singular; −2 logLik 481.054 (lme4 `deviance()` 380.936 is the conditional deviance); variances participant 1.037, participant l 0.603, item 0.584 [G1]. Citation for the logit mixed model: Jaeger 2008 [L6].
- **Primary test: parametric bootstrap LRT**, 1,000 simulations; χ² LRT and Wald z secondary [G2]. Citations: GLMM FAQ ("Wald < LRT < MCMC/parametric bootstrap"), Bolker et al. 2009 TREE, lme4 `?pvalues` [L7].
- Rationale: the χ² LRT is anticonservative here; the null bootstrap puts 8.0–13.1%† of its mass above 3.84 across sets and terms (exact per-set percentages other than all items †) (all items 8.0–9.5%), with null mean LRT 1.30–1.58 [G13].
- Item sets: all items (PRIMARY) = "screened" (no item below 25%, so the < 25% rule drops nothing; the screening decision is moot) [G7]; without both f3 items [G8]; `drop_all_three` = without the f3 items plus g5_degraded-Q2 (the lowest-accuracy item at an interim check) [G9]. Every screen is post hoc [K6].

### 5.4 Equivalence tests (TOST)

- Two one-sided tests at α = .05, i.e. the 90% CI, on the a:l estimate; each LMM uses its primary df (Satterthwaite for RT, KR for TLX); comprehension uses Wald z with the bootstrap p as the NHST p [H1].
- SESOIs: log RT ±5% (log 0.0488) [H1]; mean RT ±25 ms [H2]; TLX ±0.5 [H3]; comprehension ±0.5 log-odds [H4]. **SESOIs were set after data collection, so the TOST is descriptive** [K4].
- "Undetermined" = neither significant nor equivalent; never "no effect" [H6]. Citations: Lakens 2017 SPPS; Lakens, *Improving Your Statistical Inferences* ch. 9; caveat: the SESOI should be specified in advance and justified, which was not done here, and applying the TOST to a mixed-model coefficient is an extension [L8].

### 5.5 Bayes factors

- Approximate BIC Bayes factor from the ML LRT for a:l; BF01 > 1 favours no interaction; secondary; no evidence labels; the range over n = observations, participant × clip or items, participants and clips is reported [I1][I4]. Citation: Wagenmakers 2007 PB&R, with the caveat that the unit-information prior favours H0; Jones 2011 (effective n) abstract only [L9].

### 5.6 Sensitivity (power) simulation

- Simulation from the fitted final N = 28 models with a:l set to multiples of the SESOI. New random effects are drawn **only for terms with non-zero estimated variance**; no clip effects are drawn for TLX (variance 0) or comprehension (clip dropped), so those curves are **best cases** [J1].
- In-loop tests use each model's primary df: Satterthwaite t for RT, **Kenward-Roger t for TLX** (v3.2); comprehension uses a size-adjusted LRT (critical value from the a:l = 0 simulation). Curve: 500 sims per point; projection and scenarios: 200 per point; Monte Carlo CIs exact binomial [J1].
- No post-hoc ("observed effect") power and no N for 80% at the observed effect is reported, deliberately [J14]. Citations: Lakens 2022 Collabra [L10]; Kumle, Võ & Draschkow 2021 BRM (≥ 1,000 sims recommended; 500/200 used) [L11]; Westfall, Kenny & Judd 2014 for power plateauing with participants when stimuli are random (abstract only) [L12].
- Clip-variance floor on SE(a:l), with the MDE80 floor using the additive t multiplier t(.975,4) + t(.80,4) = 3.717 (normal 2.802 is a lower bound) [J8].
- TLX clip-variance scenarios: SE = √(SE0² + 2v), df 4, at v = 0 (estimate), 0.0196 (a plausible small clip variance: the estimate from an earlier interim snapshot) and 0.061 (≈ REML 95% upper limit) [J10]. The approximation matches an exact REML/GLS fit with the clip variance fixed (SE 0.2772 vs 0.2772; 0.3997 vs 0.3995) [J10].
- Best-case analytic paired-t MDEs (clips fixed) for reference only [J12].

### 5.7 Manipulation checks

Wilcoxon signed-rank as in §3 [D3]. Exposure item adapted from LEAP-Q (Marian et al. 2007; per language, not per accent) [L28]; 9-point comprehensibility/accentedness scales after Munro & Derwing 1995 (anchor wording not verified) [L24].

### 5.8 By-participant paired t-tests

Descriptive only: clips and items are treated as fixed, so these tests do not generalise over clips or items. They are set against the mixed models in §6.9.

### 5.9 Software

R 4.5.3 (2026-03-11); lme4 2.0.6, lmerTest 3.2.1, pbkrtest 0.5.5, emmeans 2.0.4; seed 20261123; optimisers bobyqa, Nelder_Mead, nlminbwrap, nloptwrap (NLOPT_LN_NELDERMEAD, NLOPT_LN_BOBYQA); optimx and dfoptim not installed [meta]. Review scripts used Python (pandas, scipy, statsmodels) and R.

---

## 6. Results

### 6.1 DRT reaction time

**Primary: log RT of hits, probe level** (Satterthwaite df).

| Term | b (SE) | t(df) | p | 95% CI (log) | % change [95% CI] | Ref | Status |
|---|---|---|---|---|---|---|---|
| a (accent) | 0.0099 (0.0211) | t(3.80) = 0.47 | .663 | [−0.0499, 0.0697] | +1.00% [−4.86, +7.22] | [F1] | V |
| l (lip-sync) | 0.0091 (0.0211) | t(3.79) = 0.43 | .690 | [−0.0507, 0.0689] | +0.91% [−4.95, +7.13] | [F2] | V |
| **a:l** | **0.0430 (0.0431)** | **t(3.94) = 1.00** | **.375** | [−0.0773, 0.1632] | **+4.39% [−7.44, +17.73]** (ratio of ratios) | [F3] | V |

- Intercepts-only reference (= Matuschek-reduced): a:l 0.0426 (0.0421), t(3.79) = 1.01, p = .372 (+4.35% [−7.40, +17.59]) [F4].
- **Mean RT of hits, clip level (ms):** a 7.31 (16.10), t(3.85), p = .674; l 1.04 (16.09), t(3.84), p = .952; **a:l 22.37 (32.19), t(3.84) = 0.70, p = .527, 95% CI [−68.46, 113.21]**; KR a:l df 4.00, p = .525 [F5].
- **Median RT, clip level (ms):** a:l 21.07 (24.96), t(3.78) = 0.84, p = .449, [−49.84, 91.97]; KR p = .446; a 8.95, p = .539; l 2.10, p = .875 [F6].

**Simple effects** (lip-sync cost within each accent; emmeans, Satterthwaite):

| Outcome | Familiar (Ghanaian) | Unfamiliar (French) | Ref |
|---|---|---|---|
| log RT | −0.0124 (0.0300), df 3.86, p = .701 (−1.23% [−9.25, +7.49]) | 0.0306 (0.0302), df 3.95, p = .370 (+3.10% [−5.23, +12.17]) | [F19] |
| mean RT (ms) | −10.15 (22.70), df 3.80, p = .679 | 12.22 (22.82), df 3.88, p = .621 | [F20] |
| median RT (ms) | −8.44 (17.59), p = .658 | 12.63 (17.72), p = .517 | [F21] |

**Covariates.**

- RT position (practice/fatigue): b = 0.00509 (0.00425), t(21.98) = 1.20, p = .244 = +0.51%/clip [−0.37, +1.40]; not significant [F24].
- Bluetooth main effect on RT: −0.0799 (0.0875), p = .370 (−7.7%) [F26].
- a:l with covariates: RT 0.0443 (0.0434), t(5.02), p = .354 (+4.53%) [F27].

**By-participant paired t (descriptive; clips fixed).** Median-RT interaction contrast 23.08 ms (SD 86.69), t(27) = 1.41, p = .170, dz = 0.27; 16 supporting / 0 tied / 12 opposing [F35]. Mean-RT contrast 24.70 ms (SD 92.96), t(27) = 1.41, p = .171; 13/0/15 [F36].

### 6.2 NASA-TLX (raw, 1–7)

**Primary: Kenward-Roger** (clip variance estimated at exactly 0; see §5.2).

| Term | b (SE) | KR t(df) | p | 95% CI | Ref | Status |
|---|---|---|---|---|---|---|
| a | 0.139 (0.0972) | t(4.02) = 1.43 | .226 | [−0.130, 0.408] | [F7] | V |
| l | −0.0103 (0.0970) | t(4.00) = −0.11 | .920 | [−0.280, 0.259] | [F8] | V |
| **a:l** | **0.187 (0.194)** | **t(3.99) = 0.97** | **.389** | **[−0.352, 0.726]** | [F9] | V |

- **Satterthwaite (sensitivity only; df revert to the residual df because the clip variance is 0):** a p = .154 (df 184.15); l p = .915; a:l 0.187 (0.194), t(184.09), p = .335, [−0.195, 0.570] [F10]. Do not present this as the primary result [N1].
- Simple effects, KR (primary): lip cost Familiar −0.104 (0.136), df 3.88, p = .489, [−0.487, 0.279]; Unfamiliar 0.083 (0.138), df 4.12, p = .578, [−0.296, 0.463] [F22]. Satterthwaite sensitivity: −0.104, df 184.09, p = .446; 0.083, df 184.10, p = .547 [F23].
- **Position:** b = −0.0915 (0.0369), t(27.04) = −2.48, p = .020, [−0.167, −0.016] (Satterthwaite); KR t(26.95), p = .020 (computed by agent `27`). Workload ratings fell by ≈ 0.09 points per clip. The position slope varies within participants, so it is not affected by the clip-variance problem [F25].
- Bluetooth main effect on TLX −0.199 (0.582), p = .736 [F26]. a:l with covariates, KR 0.162 (0.171), t(8.05), p = .369 (Satterthwaite t(26.19), p = .350) [F27].
- By-participant paired t (descriptive): interaction contrast 0.210 (SD 0.913), t(27) = 1.22, p = .234, dz = 0.23; 13/2/13; PXX16 = +3.085 (largest) [F37].
- The participant-level TLX lip cost for the Familiar accent is not significant: −0.103, t(27) = −1.41, p = .171; LMM KR p = .489 [F38].

**TLX clip-variance scenario table (a:l; SE = √(SE0² + 2v), df 4)** [J10][J11]. Simulated power is KR (Satterthwaite in brackets), N = 28, 200 sims per point. All three scenarios are "undetermined".

| Clip variance v | SE | p | 95% CI | 90% CI | TOST p | Clip floor (SE; MDE80) | Power at a:l = 0 / 1× / 2× / 3× SESOI | Ref |
|---|---|---|---|---|---|---|---|---|
| 0 (estimate) | 0.194 | .389 | [−0.352, 0.726] | [−0.226, 0.601] | .091 | not estimable | .000 [.06] / .315 [.49] / .955 [.96] / 1.00 | [J10][J11][F9] |
| 0.0196 (plausible small value; estimate from an earlier interim snapshot) | 0.277 | .536 | [−0.582, 0.957] | [−0.403, 0.778] | .161 | 0.198; 0.736 | .025 [.055] / .23 [.265] / .78 [.795] / .97 | [J10][J11] |
| 0.061 (≈ REML 95% upper limit) | 0.400 | .663 | [−0.922, 1.297] | [−0.664, 1.039] | .239 | 0.349; 1.298 | .035 [.05] / .145 [.165] / .49 [.50] / .75 [.75] | [J10][J11] |

- For v = 0, quote the 500-sim KR curve (§6.7: power .342 at 1× SESOI) rather than the 200-sim scenario row (.315); both agree within Monte Carlo error. For v > 0, quote the scenario rows [XR-7].

### 6.3 Comprehension

**Item analysis** (accuracy, exact Clopper–Pearson 95% CI, two-sided exact binomial p against .25):

| Item | Correct / n | Accuracy [95% CI] | p vs .25 | Ref |
|---|---|---|---|---|
| f3-Q1 | 9/25 | 36.0% [18.0, 57.5] | .246 | [G15] |
| g5_degraded-Q2 | 11/27 | 40.7% [22.4, 61.2] | .074 | [G15] |
| f4_degraded-Q2 | 13/28 | 46.4% [27.5, 66.1] | .015 | [G15] |
| other 13 items | — | 57.1–88.9% | < .001 | [G15] |

- No item is below 25%; the lowest is f3-Q1 [G16]. Required wording: "the lowest-accuracy item (f3-Q1, 36% correct, 95% CI 18–57%, not significantly different from chance, binomial p = .246)". Never "faulty" [G18].
- Answer distributions (key first; χ² against uniform, approximate): f3-Q1 analysed 9/10/4/2, p = .067 (all completed 10/15/4/2, p = .004): one distractor is chosen as often as the key or more often, which points to key/distractor ambiguity rather than guessing. f3-Q2 15/7/2/1, p < .001. g5_degraded-Q2 analysed (n = 27) KEY 11 / 7 / 7 / 2, χ²(3) = 6.04, p = .110; all completed (n = 31) KEY 12 / 8 / 7 / 4, χ²(3) = 4.23, p = .238; no dominant distractor [G17].

**GLMM results: item sets × three tests.** b in log-odds; p_boot = parametric bootstrap (PRIMARY).

| Item set | Term | b (SE) | OR [95% CI] / Wald CI | p_boot | p LRT | p Wald | Ref |
|---|---|---|---|---|---|---|---|
| All items (PRIMARY) = screened | a | −0.618 (0.452) | OR 0.54 [0.22, 1.31]; Wald CI [−1.504, 0.269] | **.250** | .184 | .172 | [G3] |
| All items (PRIMARY) = screened | l | −0.056 (0.477) | OR 0.95 | .917† | .907 | .907 | [G4] |
| All items (PRIMARY) = screened | a:l | 0.332 (0.903) | OR 1.39 [0.24, 8.19]; Wald CI [−1.438, 2.103] | **.763** | .716 | .713 | [G5] |
| Without both f3 items (n 380, 14 items) | a | −0.217 (0.476) | — | .684† | .652 | .648 | [G8] |
| Without both f3 items | l | −0.466 | — | .485† | .358 | .346 | [G8] |
| Without both f3 items | a:l | −0.445 (0.952) | — | .683† | .643 | .640 | [G8] |
| `drop_all_three` (n 353, 13 items, 7 clips) | a | −0.563 (0.385) | OR 0.57 [0.27, 1.21] | .250 | .172 | .144 | [G9] |
| `drop_all_three` | l | −0.116 (0.394) | — | .809 | .772 | .768 | [G9] |
| `drop_all_three` | a:l | −1.107 (0.771) | Wald CI [−2.617, 0.404] | .291 | .176 | .151 | [G9] |

- Bootstrap checks: agent `23`'s own bootstrap gave all-items a .244 [G3] and a:l .753 [G5]; agent `27`'s own 500-sim bootstrap for `drop_all_three` gave a .250, l .816, a:l .281 [G9][XR-6]. The "screened" bootstrap differs from all items only by seed (a .251, l .901, a:l .756) [G7].
- Headline: **no comprehension effect is significant on any test in any item set**; smallest p: bootstrap .250 (primary), LRT .172, Wald .144 [G11].
- `drop_all_three` keeps `(1|clip)` (var 0.039; item var 0.116); −2LL 368.072 [G9]. Without both f3 items `(1|clip)` was dropped; −2LL 412.552 [G8].
- All-items simple effects (log-odds): lip cost Familiar −0.222 (0.663†), p = .738; Unfamiliar 0.110 (0.650†), p = .865 [G6]. `drop_all_three` simple effects: Familiar 0.437† (0.524†), p .404†; Unfamiliar −0.670† (0.577†), p .245† [G10].
- The sign of a:l depends on which items are included: +0.33 (all = screened), −0.44 (no f3), −1.11 (no f3 + g5-Q2). It is not interpretable: with 2 clips per cell, the interaction cannot be separated from clip/item difficulty [G12].
- Singular bootstrap refits† (alternative model, of 1000): all items a 199†, l 218†, a:l 224†; drop_f3 296†/288†/352†; drop_all_three 933†/957†/962† [G14].
- By-participant paired t (descriptive; items fixed): accent −0.103 (−10.3 pp), t(27) = −2.96, p = .006, dz = −0.56; interaction (+ = hypothesis) −0.0625, t(27) = −0.81, p = .423 (8/9/11). These are **not** evidence of effects (§6.9) [G19].
- An ad hoc set without the two lowest items (f3-Q1, g5-Q2) gives accent Wald p = .047, LRT p = .064. **Do not report this as a finding**: post hoc, not a reported screen, and the asymptotic tests are anticonservative [G20].

### 6.4 Sensitivity analyses

a:l shown (RT: Satterthwaite; TLX: KR primary, Satterthwaite [S] in brackets). No a, l or a:l term is significant in any of these models [F18].

| Model | RT (log) a:l | TLX a:l | Ref |
|---|---|---|---|
| Without PXX15 (researcher) | 0.0428 (0.0441), p = .387 | 0.201 (0.201), KR p = .373 [S .318] | [F29] |
| Without tablets (PXX13, PXX14) | 0.0315 (0.0399), p = .470 | 0.208 (0.209), KR p = .376 [S .321] | [F30] |
| Without PXX1 | 0.0381 (0.0392), p = .382 | 0.239 (0.194), KR p = .286 [S .220] | [F31] |
| Without PXX20, PXX9, PXX16, PXX17 (exposure mismatch) | 0.0508 (0.0468), p = .338 | 0.112 (0.195), KR df 3.98, p = .597 [S .567] | [F32] |
| Bluetooth moderation (exploratory; a:l:bt) | −0.0506 (0.0644), t(22.75), p = .440 | 0.256 (0.428), KR df 177.2, p = .551 (S identical; df ≈ 177 because bt is between-participant and the l/al slopes are 0) | [F33] |
| Covariates (position + Bluetooth) | 0.0443 (0.0434), t(5.02), p = .354 | KR 0.162 (0.171), t(8.05), p = .369 | [F27] |

- Matuschek-style backward selection (α = .20): log RT → intercepts only (al slope χ² 0.094, p = .760), a:l p = .372; mean RT already intercepts-only; median RT a:l 21.10, p = .461; TLX unchanged; rt_cov keeps only the pos_c slope (pos_c p = .251, a:l p = .355); tlx_cov keeps a, al, pos_c slopes (pos_c −0.0919, p = .019; a:l p = .361 Satterthwaite, KR .381) [F34].
- Headphone subgroups (exploratory, by-participant): wired n = 8: RT −8.34 ms, p = .768; TLX 0.011, p = .969. Bluetooth n = 20: RT 35.65 ms, p = .089; TLX 0.290, p = .202 [F40].
- Comprehension item-set sensitivity: §6.3.

### 6.5 Equivalence tests (TOST on a:l; descriptive, SESOIs post hoc)

| Outcome (SESOI) | Estimate | 90% CI | p NHST | p TOST | Bound reachable with estimate 0 | Conclusion | Ref | Status |
|---|---|---|---|---|---|---|---|---|
| log RT (±5%, log 0.0488) | 0.0430 | [−0.0492, 0.1352] = [−4.8%, +14.5%] | .375 | .450 | 0.0922 (9.7%) | undetermined | [H1] | VA |
| mean RT (±25 ms) | 22.37 | [−47.07, 91.81] | .527 | .469 | 69.44 | undetermined | [H2] | VA |
| TLX (±0.5), KR df 3.99 | 0.187 | [−0.226, 0.601] | .389 | .091 | 0.414 | undetermined | [H3] | VA |
| Comprehension, all = screened (±0.5 log-odds) | 0.332 | [−1.154, 1.818] | .763 | .426 | 1.486 | undetermined | [H4][H5] | VA |

- With design df ≈ 4, equivalence at these SESOIs cannot be reached for RT, mean RT and comprehension even at an estimate of exactly 0. For TLX (KR) the reachable bound 0.414 is just below the 0.5 SESOI, but only if the clip variance is truly 0; at 0.0196 it is 0.59 and at 0.061 it is 0.85 [H6].
- TLX TOST under the clip-variance scenarios: .091 (v = 0), .161 (v = 0.0196), .239 (v = 0.061) [J10]. A TLX TOST on Satterthwaite df (≈ 184) overstates precision and must not be quoted [H7][K2].

### 6.5b Equivalence for the lip-sync main effect (TOST on l; descriptive, SESOIs post hoc)

Two one-sided tests at α = .05 (the 90% CI) on the lip-sync main effect l (Degraded − Synchronised), using the l estimates of the primary models. Each LMM uses its primary df (Satterthwaite for RT, KR for TLX); comprehension uses Wald z with the bootstrap p as the NHST p; the four-way classification follows Lakens 2017 [P1]. Produced by `analysis/run_equivalence_main_effects_v3.R` as post-processing of the v3.2 estimates and verified independently by agent `29` [P1].

| Outcome (SESOI) | Estimate (SE, df) | 90% CI | p NHST | p TOST | Conclusion | Ref |
|---|---|---|---|---|---|---|
| DRT log RT (±5%, log 0.0488) | 0.00907 (0.02108, Satterthwaite df 3.79) = +0.91% | [−0.0366, 0.0547] = [−3.59%, +5.62%] | .690 | .068 | **undetermined** (equivalence at ±5% not shown) | [P1] |
| DRT mean RT (±25 ms) | 1.04 ms (16.09, Satterthwaite df 3.84) | [−33.68, 35.75] ms | .952 | .107 | undetermined | [P3] |
| **TLX (±0.5 points, 1–7), KR (primary)** | −0.0103 (0.09702, KR df 4.00) | [−0.217, 0.197] | .920 | **.0036** | **equivalent** (clip variance at its estimate 0) | [P4] |
| TLX, Satterthwaite (**sensitivity only**; df 184 is an artefact of the zero clip variance; never quote this p as the result) | −0.0103 (0.09700, df 184.1) | [−0.171, 0.150] | .915 | 5.3 × 10⁻⁷ | equivalent | [P5] |
| TLX scenario v = 0 (estimate) | = KR row | [−0.217, 0.197] | .920 | .0036 | equivalent | [P6] |
| TLX scenario v = 0.0196 (plausible small clip variance); SE = √(SE_KR² + v/2), df 4 | −0.0103 (0.1386) | [−0.306, 0.285] | .944 | .0121 | equivalent | [P7] |
| TLX scenario v = 0.061 (≈ REML 95% upper limit); df 4 | −0.0103 (0.1998) | [−0.436, 0.416] | .961 | .0352 | equivalent | [P8] |
| Comprehension (±0.5 log-odds), Wald z | −0.056 (0.477) | [−0.840, 0.728] | .917 (bootstrap; Wald .907) | .176 | **undetermined** | [P12] |

**TLX robustness.**
- Refit with the clip variance fixed (lmer at fixed θ, KR): v 0.0196: SE_KR 0.1382, KR df 3.996, b −0.0110, p_TOST .0120, CI [−0.306, 0.284]; v 0.061: SE_KR 0.1986, KR df 3.997, b −0.0114, p_TOST .0349, CI [−0.435, 0.412]. The scenario formula is slightly conservative (SE ratio 1.003–1.006) [P9].
- The lip-sync TLX effect stays equivalent at ±0.5 up to a clip variance of ≈ 0.087 (SE < 0.2297 with t₄), which is above the REML 95% upper limit 0.061 [P10].
- Design-based check (lm on 8 participant-centred clip means, 4 df): l −0.0104 (SE 0.0784), 90% CI [−0.178, 0.157], p_TOST .0017; clip variation is included empirically [P11].

**RT: report the CI bound, not equivalence.**
- Equivalence at the planned ±5% is not shown (p = .068). The smallest symmetric bound for which equivalence holds is 5.62%; the bound reachable with an estimate of 0 is 0.0457 (4.7%) [P1].
- Wording to use: "the 90% CI is −3.6% to +5.6%; slowing > 5.6% and speeding > 3.6% are each rejected at one-sided α = .05" [P2]. Wider bounds (±6%, ±7%) were chosen after the CI was known and are not reported as equivalence tests [P2].
- **Clip-variance sensitivity (stress test):** the ML-profile 95% upper limit of the RT clip SD is 0.0371 (var ≈ 0.0014, 2.8 × the 0.000497 estimate). At v = 0.0014 (approx. SE 0.0297, df 4) the 90% CI is ≈ [−5.3%, +7.5%]; ±5% p .126, ±6% p ≈ .087, ±7% .060, ±8% .042. The REML profile for RT was not computed [P13].
- **DRT sensitivity caveat:** trial median RT is not above the 30 s DRT-only baseline (median participant ratio −0.7%; mean of participant mean differences −50 ms). This is a crude check (one 30 s baseline block; order and practice confounded), not a formal test, but it means a small RT bound says little about "no extra load" unless the DRT's sensitivity in this task is shown otherwise [P14].

**Mean RT and comprehension.** Mean RT is undetermined at ±25 ms; only effects larger than ≈ ±36 ms are rejected (KR version p_TOST .105, same class) [P3]. Comprehension is undetermined; the Wald CI (df ∞, clip variance dropped) is likely too narrow, and the conclusion is the same either way [P12].

### 6.6 Bayes factors (approximate BIC; secondary; no evidence labels)

| Outcome | ML LRT χ²(1), p | BF01 by n | Range | Ref | Status |
|---|---|---|---|---|---|
| log RT | 1.58, p = .209 | observations (8,042) 40.69; participant×clip (215) 6.65; participants (28) 2.40; clips (8) 1.28 | 1.28–40.69 | [I1] | V |
| TLX | 0.95, p = .331 | observations (215) 9.13; participants (28) 3.30; clips (8) 1.76 | 1.76–9.13 | [I2] | V |
| Comprehension, all (= screened) | 0.13, p = .716 | observations (430) 19.40; items (16) 3.74; participants (28) 4.95; clips (8) 2.65 | 2.65–19.40 | [I3] | V |

The RT BF01 at n = observations (≈ 41) conflicts with the TOST interval, which cannot exclude a 5% effect; quote the range only [I4]. The TLX BF uses a singular fit (clip variance 0) [I2][F7].

### 6.7 Sensitivity power analysis

**TLX values are best case on clip variance (v = 0).** Following agent `27`'s guidance [XR-7]: quote the KR curve values below when the clip variance is assumed 0, and the scenario rows (§6.2) otherwise.

**Type I error of the in-loop test at N = 28 (a:l = 0)** (status R): log RT .048 [.031, .071]; TLX (KR) .012 [.004, .026] (conservative, as expected for KR when the clip variance is 0); comprehension nominal χ² LRT .096 [.072, .125], hence the size adjustment [J1].

**Power at N = 28** (curve, 500 sims per point; exact binomial MC CI where available) [J1]:

| a:l effect | log RT | TLX (KR; best case, clip var 0) | Comprehension (size-adjusted) | Ref | Status |
|---|---|---|---|---|---|
| 0.5 × SESOI | .084† | .048† | .03† | [J4] | † |
| 1 × SESOI | .132 [.104, .165] | .342 [.300, .385] | .06 [.04, .09] (nominal .13) | [J2] | R |
| 1.5 × SESOI | .240† | .828† | .10† | [J4] | † |
| 2 × SESOI | .394 [.351, .438] | .960 [.939, .975] | .15 [.12, .18] (nominal .27) | [J3] | R |
| 3 × SESOI | .726† | .998† | .37† | [J4] | † |
| 4 × SESOI | .924† | 1.000† | .49† | [J4] | † |

- **Effect detectable with 80% power at N = 28:** log RT 0.1646 = 3.37 × SESOI = +17.9% RT; TLX (KR) 0.7356 = 1.47 × SESOI (best case: clip variance 0); comprehension: 80% not reached at ≤ 4 × SESOI [J5].
- **TLX MDE80 by clip variance:** v = 0: 0.7356 (1.47 × SESOI; quote "0.74 (best case)"); v = 0.0196: ≈ 1.05 (2.1 × SESOI; quote "≈ 1.0"); v = 0.061: not reached at ≤ 3 × SESOI (.75 at 1.5 points; quote "> 1.5") [J9].
- Independent checks: RT/comprehension agent `25` (200 sims) RT .095, comprehension nominal .140 at 1×; TLX KR at v = 0: agent `24` .333 (1,000 reps), v3.1 scenario .315 (200); all within MC error [J2][XR-7].

**Clip-variance floor (additive t multiplier 3.717, df 4; VA)** [J8]:

- log RT: SE floor 0.0315; MDE80 floor 0.1172 = 12.4% RT (normal 9.2%), from var_clip 0.000497 [J8].
- TLX: not estimable (clip variance at the boundary 0); 0.736 at v = 0.0196 and 1.298 at v = 0.061 [J10].
- Comprehension: SE floor 0.764; MDE80 floor 2.84 log-odds (normal 2.14). This is a lower bound, because the dropped clip variance is set to 0 and only var_item 0.584 enters [J8].
- No number of participants removes this floor [K1].

**Best case only** (clips fixed; analytic paired t): MDE dz 0.549 / 0.511 / 0.454 / 0.413 at N = 28/32/40/48; TLX 0.502 → 0.377 points; median-RT contrast 47.6 → 35.8 ms; comprehension 0.223 → 0.168 (proportion). This overstates sensitivity [J12].

**Projection for planning a future study (planning only; not a property of this study; †):** RT 1×: .13 (N 28) → .17†/.18†/.15† (N 32/40/48); RT 2×: .39 → .41†/.45†/.51†. TLX (KR, best case) 1×: .34 → .42†/.52†/.62†; 1.5×: .83† → .87†/.93†/.96†; 2×: .96 → .995† at every N > 28. Comprehension (size-adjusted) ≤ .23† everywhere [J6]. Comprehension nominal LRT Type I by N: .096 (28), .065† (32), .070† (40), .100† (48) [J7].

**Caveats** [J13]: power depends on the variance estimates of the simplified N = 28 models (zero slopes and zero clip variance stay at 0), so it is optimistic; recycled participants for N > 28 do not preserve counterbalancing; singular fits are kept and counted (TLX ≈ 300/500 per point); 500/200 sims are below Kumle et al.'s ≥ 1,000. Simulated power is conditional on point estimates of variance components from 28 participants and 8 clips; var_clip is very uncertain, and for TLX it sits at the boundary [K18].

### 6.8 Lip-sync main effects: confidence intervals as bounds on effect size

None of the lip-sync main effects is significant; the CIs bound how large they could plausibly be (each conditional on its model). For TLX the 95% CI below assumes the clip variance at its estimate 0, but the main-effect bound is robust: at ±0.5 the lip-sync TLX effect stays equivalent up to a clip variance of ≈ 0.087, above the REML 95% upper limit 0.061 (§6.5b) [F7][P10].

| Outcome | Estimate (Degraded − Synchronised) | 95% CI | Interpretation | Ref |
|---|---|---|---|---|
| log RT (probe, primary) | +0.91% (b 0.0091) | [−4.95%, +7.13%] (log [−0.0507, 0.0689]) | the CI bounds the lip-sync effect on RT; effects outside it are not supported | [F2] |
| Mean RT (ms) | 1.04 (16.09), p = .952 | not in ledger | — | [F5] |
| Median RT (ms) | 2.10, p = .875 | not in ledger | — | [F6] |
| TLX (KR, primary) | −0.0103 (0.0970) | [−0.280, 0.259] | the CI bounds the lip-sync effect on TLX; robust to plausible clip variances (equivalent at ±0.5 up to ≈ 0.087) | [F8][P10] |
| Comprehension (log-odds) | −0.056 (0.477), OR 0.95 | Wald [−0.991ᵈ, 0.879ᵈ] (derived: `b ± 1.96 × SE` from the rounded ledger values); OR [0.37ᵈ, 2.41ᵈ] (derived: exp of the bounds) | wide: compatible with sizeable effects in either direction | [G4] |

### 6.9 Analysis choice check: lenient vs mixed-model results

The "lenient" analysis is the by-participant paired t-test on participant cell means, df 27 (participant as the only random factor; the 8 clips and 16 items treated as fixed), so it is descriptive only [F39j][K1][K7]. The mixed models treat clips (and items) as random. Partial eta squared is **derived** from the paired t as `eta2p = t^2/(t^2 + 27)`; it is descriptive only and inherits the lenient approach's assumptions [F39j].

| Outcome | Effect | Lenient: paired t (clips/items fixed) | Split (supporting / tied / opposing) | eta2p (derived) | Mixed model (primary test) | Same conclusion? | Ref |
|---|---|---|---|---|---|---|---|
| RT (median ms) | accent | 11.27 ms (SD 59.96), t(27) = 0.99, p = .329, dz = 0.19, 95% CI [−11.98, 34.52] | not in ledger | 0.035ᵈ | median RT a 8.95, p = .539; log RT a p = .663 | yes (n.s.) | [F39a][F6][F1] |
| RT (median ms) | lip-sync | 2.08 ms (SD 32.46), t(27) = 0.34, p = .737, dz = 0.06, 95% CI [−10.50, 14.67] | not in ledger | 0.004ᵈ | median RT l 2.10, p = .875; log RT l p = .690 | yes (n.s.) | [F39b][F6][F2] |
| RT (median ms) | interaction | 23.08 ms (SD 86.69), t(27) = 1.41, p = .170, dz = 0.27, 95% CI [−10.54, 56.70] | 16 / 0 / 12 | 0.069ᵈ | median RT a:l 21.07, p = .449; log RT a:l p = .375 | yes (n.s.) | [F39c][F6][F3] |
| TLX | accent | 0.124 (SD 0.467), t(27) = 1.40, p = .172, dz = 0.26, 95% CI [−0.057, 0.304] | not in ledger | 0.068ᵈ | KR a 0.139, p = .226 | yes (n.s.) | [F39d][F7] |
| TLX | lip-sync | 0.002 (SD 0.334), t(27) = 0.03, p = .973, dz = 0.01, 95% CI [−0.127, 0.132] | not in ledger | 0.000ᵈ | KR l −0.0103, p = .920 | yes (n.s.) | [F39e][F8] |
| TLX | interaction | 0.210 (SD 0.913), t(27) = 1.22, p = .234, dz = 0.23, 95% CI [−0.144, 0.565] | 13 / 2 / 13 | 0.052ᵈ | KR a:l 0.187, p = .389 | yes (n.s.) | [F39f][F9] |
| Comprehension | accent | −0.103 (SD 0.183), t(27) = −2.96, p = .006, dz = −0.56, 95% CI [−0.174, −0.032] | not in ledger | 0.245ᵈ | GLMM a −0.618, p_boot = .250 (Wald .172) | **no** | [F39g][G3] |
| Comprehension | lip-sync | −0.004 (SD 0.247), t(27) = −0.10, p = .924, dz = −0.02, 95% CI [−0.100, 0.091] | not in ledger | 0.0004ᵈ | GLMM l −0.056, p_boot .917† | yes (n.s.) | [F39h][G4] |
| Comprehension | interaction | −0.0625 (SD 0.406), t(27) = −0.81, p = .423, dz = −0.15, 95% CI [−0.220, 0.095] | 8 / 9 / 11 | 0.024ᵈ | GLMM a:l 0.332, p_boot = .763 | yes (n.s.) | [F39i][G5] |

- Split counts are in the ledger for the interaction contrasts only (F39c, F39f, F39i); the accent and lip-sync rows (F39a, F39b, F39d, F39e, F39g, F39h) give no supporting/tied/opposing counts. The "screened" comprehension contrasts are identical to the all-items ones [F39j].
- **Where the approaches differ (comprehension accent).** Each accent condition is represented by only 2 clips per cell (4 clips, 8 items per accent), so the paired t compares two particular sets of clips, and part of the 10.3-point difference may be due to the French-accented clips simply being harder (clip/item difficulty), which the paired t counts as an accent effect; the GLMM treats clip/item difficulty as random variation and finds the difference compatible with chance [G19][G12][K1].
- **Why the mixed model is primary.** He & Lee (2022, *Frontiers in Psychology* 13:955722, doi:10.3389/fpsyg.2022.955722) show by simulation that a by-participant (F1) RM-ANOVA has an inflated Type I error (0.110–0.323 in their null conditions, against ≈ 0.055–0.085 for GLMMs) in designs where different items appear at different condition levels, which matches the clips-nested-in-cells structure here; the exact numbers belong to their simulation conditions, not this design [L33]. Source status: full text read by the coordinator's fetch agent (except the later discussion section), not by a review agent [L33].
- The paired t on RT and TLX does not change any conclusion; the interaction splits are close to even (RT 16/0/12; TLX 13/2/13; comprehension 8/9/11), and the TLX contrast leans on one participant (PXX16 = +3.085) [F39c][F39f][F39i][F37].

### 6.10 Not available / not verified

Not in the ledger; do not state from this report (look up in `results_v3.md` only if the researcher accepts unverified values, and flag them):

- Individual accuracies, CIs and p values for the 13 items other than f3-Q1, g5_degraded-Q2 and f4_degraded-Q2 (only their range is in the ledger); f3-Q2 accuracy [G15].
- 95% CIs and t values for a and l in the mean-RT model; SEs, t and CIs for a and l in the median-RT model [F5].
- Kenward-Roger results for any probe-level model (not computed); KR for the Matuschek TLX entries, tlx_cov bt and tlx_bt_moderation a:bt/l:bt.
- Supporting/tied/opposing split counts for the accent and lip-sync paired contrasts (the ledger gives them for the interaction contrasts only).
- Random-effect variance estimates other than those stated (TLX, comprehension, var_clip for RT).
- The TLX l and a SEs under the clip-variance scenarios (the scenarios cover a:l only).
- The actual lip-sync audio offset in the Degraded clips (open decision D3).

---

## 7. Figures

All in `analysis/output_v3/figures/` (v3.2, generated with the outputs). Error bars are ±1 SE across participants where shown [Conv].

| File | Shows | Remaining issue |
|---|---|---|
| `fig_participant_flow.png` | Horizontal bar chart of the participant flow from registration to "Usable", with the largest drop (headphone-screen pass) highlighted and a footnote on the setup-checklist definition. | None; registration is included. |
| `fig_condition_means.png` | Four panels of cell means (mean of participant means, ±1 SE): A mean RT of DRT hits, B raw NASA-TLX, C comprehension all items (primary), D comprehension "screened", labelled "Screened = all items" [Conv]. | Panel A shows mean RT, while the per-participant figure panel A shows median RT; keep captions explicit. |
| `fig_interaction_per_participant.png` | One point per participant for the interaction contrast (A median RT, ms; B TLX points; C comprehension, percentage points); black line = mean; descriptive (clips/items fixed). | None; axes cover all points. Caption must say "descriptive, clips/items fixed". |
| `fig_item_accuracy.png` | Accuracy per comprehension item with exact binomial 95% CIs and the 25% chance line; f3-Q1, f3-Q2 and g5_degraded-Q2 (the items examined in the screening sensitivity analyses) highlighted [G15][G16]. | Cosmetic: the legend text crosses the dashed chance line. Use the required wording for f3-Q1 (§6.3) in the caption. |
| `fig_power_simulation.png` | Panels A–C: power at N = 28 against a:l in multiples of the SESOI (MC CIs; B titled "KR test; clip var. 0 = best case"; C size-adjusted). Panels D–F: projection over N for 1.0×, 1.5×, 2.0× SESOI (planning only) [J2][J3][J4][J6]. | Cosmetic: panel F legend (lower right) overlaps the 1.0× and 1.5× lines and the N = 48 points. Most curve points other than 1× and 2× are † values (§6.7). The TLX panel must be captioned as best case. |

---

## 8. Limitations of the analysis

1. **Only 8 clips (2 per cell, nested in cells)**, so the design df for a, l and a:l are ≈ 4. This bounds inference and generalisation to other speakers and clips, and the clip-variance floor cannot be removed by adding participants. Accent and lip-sync are confounded with clip identity [K1].
2. **TLX by-clip variance is estimated at exactly 0 (boundary).** Satterthwaite df then revert to ≈ 184, so KR (df ≈ 4) is primary. Every TLX precision statement (TOST, power, floor) depends on the unknown clip variance; the data are compatible with clip variances up to ≈ 0.06, and at plausible values TLX has no more precision than RT. Do not describe TLX as "the best-powered outcome" [K2].
3. **Power is low and the TLX power figures are best case.** Power at the SESOI: RT .13, comprehension .06; TLX (KR) .34 even in the best case (clip variance 0), and .23 at clip variance 0.0196 / .145 at 0.061. All interaction results are inconclusive, not evidence of absence [K3]. The simulations also keep zero slopes at 0, use 500/200 sims and recycle participants for N > 28 [J13].
4. **SESOIs were set after data collection**, so the TOST and power analyses are descriptive [K4]. No published NASA-TLX minimal important difference and no published meaningful DRT RT threshold was found, so all four SESOIs (±5%, ±25 ms, ±0.5 TLX, ±0.5 log-odds) are researcher judgements set post hoc, not literature-based [P15].
5. KR was computed only for clip-level models; Satterthwaite and KR agree closely in the RT clip-level models (df 3.8 vs 4.0) and differ in every TLX model [K5].
6. The comprehension interaction cannot be separated from item/clip difficulty, and its sign flips across item sets; every item screen is post hoc [K6].
7. Comprehension significance depends on the test: asymptotic tests are anticonservative with 8 clips / 16 items. The by-participant accent difference (p = .006) is not supported by the GLMM (p_boot .250) [K7].
8. **Bayes factors are approximate** (BIC; unit-information prior; n-dependent), so only ranges are reported [I1][I4].
9. Raw TLX on a 1–7 scale is not comparable to 0–100 norms (rescale (x−1)/6 × 100 if comparing) [K8].
10. The log-RT interaction is multiplicative; the additive (ms) models agree [K9].
11. Premature DRT responses were scored as misses, a conservative deviation from ISO 17488; the ISO-style rate changes no decision [K10].
12. Online, unsupervised, on participants' own phones: the device mix includes 2 tablets and 20 Bluetooth headsets (71%); sensitivity analyses without tablets and with Bluetooth moderation change nothing [K11].
13. **No added background noise; listening environment uncontrolled.** Neither the app nor the delivery re-encode added noise: the audio stream was copied bit-for-bit, and the app contains no noise-mixing code [O1]. Participants listened online on their own phones and headphones in uncontrolled environments, so ambient noise varied and was not measured [O2]. The researcher must confirm that the source recordings (render / voice tracks) contain no added noise before the speech is described as "clean" without qualification (open decision D15) [O1]. If the speech was clean, listening effort and the audiovisual benefit of lip movements may differ under noise, so the null lip-sync and interaction results may not transfer to noisy listening conditions.
14. Heavy attrition: 28/75 failed the headphone screen (37%), and 31 of 97 starters completed [K12].
15. Three clips were lost to a technical DRT/playback failure (repeated video stalls, no DRT rows); they are excluded under the frozen rule [K13].
16. The familiarity labels do not fit 4 participants (PXX20, PXX9, PXX16, PXX17: equal exposure to both accents); excluding them changes nothing. Accentedness is the weakest check (r = 0.69; sign test p = .035, and .064 without the mismatch participants) [K14].
17. Lip-sync noticing was asked from memory and cannot be tied to condition; 6/28 never noticed a mismatch [K15].
18. 6 of the 9 usable-participant clip exclusions are Unfamiliar-accent clips (5 U+Sync); 3 of these 9 are technical. Small, but the data loss is uneven across cells [K16].
19. Counterbalancing orders are unbalanced at N = 28 (4,5,2,5,5,2,3,2); position is handled as a covariate [K17].
20. Simulated power is conditional on point estimates of variance components from 28 participants and 8 clips; var_clip is very uncertain, and for TLX it sits at the boundary [K18].
21. The researcher's own session (PXX15) is included; removing it changes no conclusion [K19].
22. **DRT sensitivity is uncertain.** Trial median RT was not above the 30 s DRT-only baseline (median participant ratio −0.7%). This is a crude check (one baseline block; order and practice confounded), but it means small RT bounds say little about "no extra load" unless the DRT's sensitivity in this task is shown otherwise [P14].

---

## 9. Claims not to make

Each line gives the claim to avoid and the statement to use instead.

- Do not call the exclusion criteria "pre-registered"; say "fixed and version-stamped (2026-10-14-v1) before data collection" [A16].
- Do not call any comprehension item "faulty". Use: "the lowest-accuracy item (f3-Q1, 36% correct, 95% CI 18–57%, not significantly different from chance, binomial p = .246)" [G18].
- Do not report the Satterthwaite TLX result (a:l p = .335, t(184.1)) as primary; the primary result is KR t(3.99), p = .389, [−0.352, 0.726] [N1].
- Do not claim equivalence for the interaction; every interaction TOST is "undetermined" (neither significant nor equivalent) [H6].
- Do not write "lip-sync had no effect" on RT or comprehension; only the TLX lip-sync main effect is shown to be equivalent at ±0.5 (post hoc SESOI) [P17][P4].
- Do not base any equivalence claim on the Satterthwaite TLX df (≈ 184; TLX lip-sync p_TOST 5.3 × 10⁻⁷ is a sensitivity value only) [P17][P5].
- Do not claim RT equivalence at ±5% (p = .068), and do not present ±6% or ±7% RT bounds as pre-set equivalence tests; use the CI wording (−3.6% to +5.6%) [P17][P2].
- Do not present any SESOI as literature-based or preregistered [P17][P15].
- Do not report a TLX TOST on Satterthwaite df (≈ 184) as being close to equivalence; the KR TOST p is .091, .161 at v 0.0196 and .239 at v 0.061 [N2].
- Do not report the TLX clip floor as 0 or "no floor"; it is not estimable (0.736 at v 0.0196, 1.30 at v 0.061) [N3].
- Do not quote TLX power or MDE80 from a Satterthwaite in-loop test, or an MDE80 interpolated from a coarse grid; use the KR curve (MDE80 0.7356, power .342, best case, clip var 0; ≈ 1.05 at v 0.0196) [N4][N4b].
- Do not describe TLX as "the best-powered outcome" [K2].
- Do not say Satterthwaite and KR df agree everywhere, or that Satterthwaite df are about 4 for TLX; that holds only for the RT models [N5].
- Do not call 0.020 the REML upper limit of the TLX clip variance; the REML limit is ≈ 0.061 (or 0.037 with the boundary mixture) [N6].
- Do not say new clip effects were drawn in every simulation; random effects were drawn only for terms with non-zero variance (best case) [N7].
- Do not describe the 3 stalled clips as behavioural exclusions; the hit-rate exclusions are 1 behavioural + 3 technical [N12][A13].
- Do not write "15 of 245 completed-session clips" without qualification; write "15 of 245 clips with ≥ 1 DRT row" (248 completed clips) [N13].
- Do not report the exposure p as 0, and do not label Monte Carlo manipulation-check p values as exact; exposure exact p = 2.38 × 10⁻⁷, report p < .001 [N8][N9].
- Do not present the by-participant comprehension accent difference (p = .006) as an effect; the GLMM accent p_boot = .250 [G19].
- Do not describe any screened comprehension accent effect as "suggestive"; no comprehension effect is significant on any test [N11].
- Do not report the ad hoc "without the two lowest items" accent result (Wald p = .047) as a finding [G20].
- Do not use the χ² LRT or Wald z as the primary comprehension test; the parametric bootstrap is primary [G2].
- Do not interpret the comprehension interaction or its sign; it flips across item sets (+0.33, −0.44, −1.11) [G12].
- Do not report the participant-level TLX lip cost for the Familiar accent as a lip-sync effect (p = .171; LMM KR p = .489) [F38].
- Do not report the RT position effect as significant (+0.51%/clip, p = .244) [F24].
- Do not quote the RT BF01 upper value (40.69) alone or with evidence labels; quote the range 1.28–40.69 [I1][I4].
- Do not report post hoc ("observed") power or an N for 80% power at the observed effect [J14].
- Do not label the analytic best-case RT row as mean RT; it is the median-RT contrast [N14].
- Do not attribute the random-effects rule to Matuschek et al. 2017; cite Barr et al. 2013 and the GLMM FAQ / `?isSingular` [L1][L2].
- Do not say premature responses were "scored as a miss per ISO 17488", or that "ISO 17488 uses mean RT"; premature-as-miss is a conservative deviation and mean RT of hits is the usual DRT summary [L13].
- Do not cite Brysbaert & Stevens 2018 (1,600 observations) to justify N [L-end].
- Do not report Woods et al. as "18% of loudspeaker users passed"; their figures are 5% desktop (1/20) to 18% laptop (4/22) [L14].
- Do not use statements from `docs/METHODOLOGY_BRIEF.md` that conflict with this report without checking them (open decision D10).


## 10. Open decisions for the researcher

Pending decisions, not findings (status from `27_cross_review.md` §4 and §8).

| # | Decision | Status at N = 28 |
|---|---|---|
| D1 | **SESOIs and their justification** (RT ±5%, mean RT ±25 ms, TLX ±0.5, comprehension ±0.5 log-odds; set after data collection) [H1][H2][H3][H4]. No published TLX minimal important difference or DRT threshold exists, so justify each with researcher reasoning, e.g. TLX ±0.5 on 1–7 = 8.3% of the range ≈ 0.88 × the mean within-participant clip-to-clip SD (0.57); mean RT ±25 ms ≈ 4.8% of the 517.9 ms mean [P15][P3]. State them as post hoc. | open; TLX conclusions also depend on D11/D12 |
| D2 | **Item-screening rule** (< 25% correct) | **moot** [G16]: no item is below 25%, so screened = all items; all items stays primary. Remaining question: keep the name-defined post hoc screens (drop_f3; f3 + g5-Q2) as sensitivity analyses, and check the content of f3-Q1 (a distractor is chosen as often as the key); `docs/COMPREHENSION_WORDING_REVIEW.md` now concerns f3-Q1 |
| D3 | **Lip-sync offset**: confirm the audio-lead value in the Degraded clips and how it was verified in the rendered WebAR playback | open |
| D4 | **Final N / closing date** | snapshot `export_2026-11-25`, N = 28 [A7]. **Before any further data collection, check the app for the DRT/playback stalling failure** (3 clips with no DRT rows and repeated `stuck_recovery` events) [A14]. Projections show little gain from more participants |
| D5 | **Bayes factors**: keep the BIC range, or replace with an SESOI-scaled BF (Dienes half-normal, or brms) | open |
| D6 | **Simulation size**: accept 500/200 sims with MC CIs or rerun at ≥ 1,000; now also covers the 200-sim TLX scenario points [J1][J13] | open |
| D7 | **Which sensitivity analyses go in the main text** | open |
| D8 | **Pre-registration wording**: "fixed and version-stamped before data collection" | open |
| D9 | **Citation checks**: the checks still marked PARTIAL in §11 (ISO 17488 full text [L13] for DRT dot size, Munro & Derwing anchors, Hart & Staveland anchors, a replacement for Anwyl-Irvine et al., the Westfall et al. full text), plus L29–L32 (Halekoh & Højsgaard supported; Karl et al. preprint partial), plus two sources that returned 403 to agent `29` and remain unopened: Lakens, Scheel & Isager (2018; cite only via the Lakens chapter) and the ISO 17488:2016 page [P15]. (He & Lee 2022 is no longer pending: opened by the coordinator's fetch agent, not a review agent [L33]) | open |
| D10 | **Update `docs/METHODOLOGY_BRIEF.md`** (stale statements and item numbers that do not match this report) | open |
| D11 | **Accept KR as primary for TLX** (applied in v3.1 as G1) | open: confirm |
| D12 | **Which TLX clip-variance scenario carries the headline precision statement** (recommend: report all three; do not headline the v = 0 row alone) [J10] | open |
| D13 | Rerun the TLX power curve/projection with a KR in-loop test | **closed** in v3.2 (G4) |
| D14 | **Wording of the 3 technical exclusions**; they stay excluded under the frozen rule (re-inclusion would add their items and need a rerun) [A14] | open |
| D15 | **Confirm the source recordings were noise-free.** The app and delivery added no noise [O1], but no document states that the production-stage recordings (render / voice tracks) contain no added noise. Confirm before describing the stimuli as "clean speech" without qualification (see the noise limitation in §8) | open |

---

## 11. Method citations

### 11.1 Supported or partially supported (with caveats)

| Choice | Citation (status) | Caveat | Ref |
|---|---|---|---|
| Crossed participant + clip random effects; maximal structure justified by the design | Barr et al. 2013, JML 68:255 (SUPPORTED) | correlations omitted (`||`); no clip slopes possible | [L1] |
| Removing only exactly-zero variance terms leaves estimates unchanged | GLMM FAQ; lme4 `?isSingular` (SUPPORTED) | not Matuschek et al. 2017; Bates et al. 2015 only for overparameterisation (PARTIAL) | [L2] |
| LRT backward selection (α = .20) as sensitivity | Matuschek et al. 2017 (PARTIAL: abstract only) | conclusions unchanged | [L3] |
| REML + Satterthwaite df, KR check (amended: KR primary where the clip variance is 0) | Luke 2017 (PARTIAL); Kuznetsova et al. 2017 (PARTIAL); GLMM FAQ on KR cost (SUPPORTED); plus L29 | KR not run on probe-level models | [L4][F7] |
| **KR primary when the clip variance is estimated at 0; KR reproduces the design (containment) df** | Halekoh & Højsgaard 2014, JSS 59(9) (SUPPORTED); GLMM FAQ df section ("K-R is probably the most reliable option"; "inner-outer" rule) (SUPPORTED) | — | [L29] |
| Satterthwaite jumps to the pooled residual df at a zero variance | Karl et al. 2026, arXiv:2602.10026 (PARTIAL: preprint) | cite as a preprint; its focus is prediction, transfer supported by agent `24`'s computation | [L30] |
| lmerTest Satterthwaite derivation (delta method on θ) | Kuznetsova et al. 2017 JSS 82(13) (SUPPORTED: Appendix A) | — | [L31] |
| (Not for the TLX df choice) | Luke 2017 (PARTIAL: abstract only) | its simulations do not cover boundary fits | [L32] |
| By-participant (F1) RM-ANOVA inflates Type I error when different items appear at different condition levels; mixed models with item/clip random effects as the inferential test, paired t descriptive only | He & Lee 2022, *Frontiers in Psychology* 13:955722, doi:10.3389/fpsyg.2022.955722 (OPENED: full text read by the coordinator's fetch agent, apart from the later discussion section; not opened by a review agent); F1 Type I 0.110–0.323 vs GLMMs ≈ 0.055–0.085 | numbers are from their simulation conditions, not this design; the later discussion section was not read | [L33] |
| Log RT as a ratio effect | Lo & Andrews 2015 (SUPPORTED) | they prefer a Gamma/inverse-Gaussian identity-link GLMM; not run | [L5] |
| Logit mixed model for item accuracy | Jaeger 2008 (SUPPORTED) | — | [L6] |
| Parametric bootstrap as primary GLMM test | GLMM FAQ; Bolker et al. 2009 TREE; lme4 `?pvalues` (SUPPORTED) | some bootstrap refits singular (§6.3) | [L7] |
| Equivalence testing / "undetermined" | Lakens 2017 SPPS; Lakens, *Improving Your Statistical Inferences* ch. 9 (SUPPORTED) | SESOI not specified in advance; TOST on a mixed-model coefficient is an extension | [L8] |
| BIC Bayes factor as approximate | Wagenmakers 2007 PB&R (SUPPORTED); Jones 2011 effective n (PARTIAL) | n-dependence; report the range only | [L9] |
| Resource-constraint justification + sensitivity analysis; no post-hoc power | Lakens 2022 Collabra (SUPPORTED) | — | [L10] |
| Simulation-based power for mixed models | Kumle, Võ & Draschkow 2021 BRM (SUPPORTED) | ≥ 1,000 sims recommended; 500/200 used | [L11] |
| Power plateaus with participants when stimuli are random | Westfall, Kenny & Judd 2014 JEP:G (PARTIAL) | shown numerically here (clip floor) | [L12] |
| DRT parameters (3–5 s, 1 s, 100–2,500 ms) | ISO 17488:2016 (SUPPORTED: preview text); TU Darmstadt IAD page | premature-as-miss is a deviation; mean RT of hits not attributed to ISO | [L13] |
| Headphone screen (6 trials, 200 Hz, −6 dB, anti-phase, pass ≥ 5/6) | Woods et al. 2017 APP (SUPPORTED) | loudspeaker pass 5% desktop (1/20), 18% laptop (4/22); 64.7% online pass | [L14] |
| A visual DRT also loads visual attention | Stojmenova & Sodnik 2018 (SUPPORTED) | — | [L15] |
| Within-subject d = 0.4 needs ~52 participants; attenuated interaction ×4 | Brysbaert 2019 J Cogn (SUPPORTED) | — | [L16] |
| Attenuated interaction needs "at least" 4× the sample | Simonsohn 2014 Data Colada (PARTIAL) | blog post; between-subjects framing | [L17] |
| Reduced visual benefit for accented speech (two-sided H1) | Yi et al. 2013 JASA (SUPPORTED) | — | [L18] |
| Asymmetric audiovisual integration window | van Wassenhove et al. 2007; ITU-R BT.1359-1 +45/−125 detectability, +90/−185 acceptability (SUPPORTED) | — | [L19] |
| Gaze displacement and McGurk | Paré et al. 2003 (SUPPORTED): lessened beyond 10–20°, negligible at 60° | say "negligible", not "vanished" | [L20] |
| Exclusion/attrition reporting | Gagné & Franzen 2023 (SUPPORTED); Sauter et al. 2020 (SUPPORTED) | — | [L21] |
| Effect (±0.5) coding | Schad et al. 2020 (PARTIAL) | — | [L22] |
| Raw (unweighted) TLX | Hart 2006 (PARTIAL) | 1–7 scale is a disclosed deviation | [L23] |
| 9-point comprehensibility/accentedness scales | Munro & Derwing 1995 (PARTIAL) | anchor wording not verified | [L24] |
| Williams Latin square | Williams 1949, Aust J Sci Res A 2(2), 149–168 (SUPPORTED at title level) | issue 2, not 3 | [L25] |
| Vigilance: the first break reverses the decrement | Ross, Russell & Helton 2014, 232(6):1729–1737 (SUPPORTED) | — | [L26] |
| Manipulation checks may alter effects | Hauser et al. 2018 (PARTIAL) | — | [L27] |
| Exposure item | Marian et al. 2007 LEAP-Q (PARTIAL) | "adapted from LEAP-Q" | [L28] |

### 11.1b Sources for the equivalence analysis and SESOI justification

As recorded in ledger P15 and agent `29`'s report (`29_equivalence_main_effects.md` §6). "Opened" = full text read by agent `29` unless stated otherwise.

| Use | Source | URL | How it was checked | Ref |
|---|---|---|---|---|
| TOST on a model coefficient via the 90% CI; equivalence range "should be specified in advance"; SESOI justification methods (§9.7–9.12) | Lakens, *Improving Your Statistical Inferences*, ch. 9 (equivalence testing) | `https://lakens.github.io/statistical_inferences/09-equivalencetest.html` | opened by agent `29` (SUPPORTED) | [P15] |
| Precedent: TOST, 90% CI, log scale, PROC MIXED with DDFM=SATTERTH; methods "prespecified" | FDA (May 2026), *Statistical Approaches to Establishing Bioequivalence* | `https://www.fda.gov/regulatory-information/search-fda-guidance-documents/statistical-approaches-establishing-bioequivalence`; PDF `https://www.fda.gov/media/163638/download` | opened by agent `29` (SUPPORTED) | [P15] |
| Anchor-based MCID as a SESOI; SESOI "determined before collecting the data" | Harms & Lakens (2018) | `https://pmc.ncbi.nlm.nih.gov/articles/PMC6412612` | opened by agent `29` (SUPPORTED) | [P15] |
| NASA-TLX reference values: **benchmarks, not a MID** (domain means 35–56 on 0–100) | Hertzum (2021), Ergonomics 64(7) 869–878, doi:10.1080/00140139.2021.1876927 | `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE:%22Reference%20values%20and%20subscale%20patterns%20for%20the%20task%20load%20index%22&resultType=core&format=json` | abstract only (via Europe PMC) | [P15] |
| KR df for variance-component models (TLX) | Halekoh & Højsgaard (2014), JSS 59(9) | `https://www.jstatsoft.org/index.php/jss/article/view/v059i09/v59i09.pdf` | opened (by agent `24`, and again by agent `29`) (SUPPORTED) | [P15][L29] |
| KR "probably the most reliable option" | GLMM FAQ | `https://bbolker.github.io/mixedmodels-misc/glmmFAQ.html` | opened by agent `29` (SUPPORTED) | [P15] |
| Satterthwaite/KR in general (not boundary fits) | Luke (2017) | `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.3758/s13428-016-0809-y&resultType=core&format=json` | abstract only (PARTIAL) | [P15] |
| No meaningful DRT RT threshold (qualitative only) | Stojmenova & Sodnik (2018) | `https://pmc.ncbi.nlm.nih.gov/articles/PMC5855461` | opened by agent `29`; no threshold given | [P15] |
| No meaningful DRT RT threshold | Biondi (2024) | `https://pmc.ncbi.nlm.nih.gov/articles/PMC11475934` | opened by agent `29`; no threshold given | [P15] |
| No meaningful DRT RT threshold | TUM DRT methods page | `https://www.mec.ed.tum.de/en/lfe/research/methods/drt/` | opened by agent `29`; no threshold given | [P15] |
| SESOI justification (original paper) | Lakens, Scheel & Isager (2018), AMPPS, doi:10.1177/2515245918770963 | `https://journals.sagepub.com/doi/full/10.1177/2515245918770963` | **403, NOT opened**; cite only via the Lakens chapter (pending, D9) | [P15] |
| DRT standard | ISO 17488:2016 | `https://www.iso.org/standard/59887.html` | **403, NOT VERIFIED** (pending, D9) | [P15] |

Searches for a published NASA-TLX minimal important difference returned nothing citable; absence of a hit is not proof that none exists [P15].

### 11.2 Do not cite / cite with care

- **Do not cite as justification** [L-end]: Brysbaert & Stevens 2018 (1,600 rule) for N; Anwyl-Irvine et al. 2020 for stored or pre-registered exclusions; Vehlen et al. 2022 for browser gaze accuracy; Bridges et al. 2020 for frame-stamping; Hart & Staveland 1988 for the "Perfect/Failure" anchors (the manual says Good/Poor); Bargh & Chartrand 2000 for content. Also: Luke 2017 for the TLX df choice [L32].
- **Cite with care** (PARTIAL): Bates et al. [L2]; Matuschek et al. [L3]; Luke and Kuznetsova et al. (abstract-level claims) [L4]; Karl et al. (preprint) [L30]; Jones [L9]; Westfall, Kenny & Judd [L12]; Simonsohn (blog post) [L17]; Schad et al. [L22]; Hart [L23]; Munro & Derwing [L24]; Hauser et al. [L27]; Marian et al. [L28]; He & Lee (discussion section not read; opened by the coordinator's fetch agent, not a review agent) [L33].

---

## 12. Provenance

**Number source and resolutions**
- `analysis/review/v3/VERIFIED_LEDGER_v3.md`: verified ledger v3.2 (sole number source).
- `analysis/review/VERIFIED_LEDGER.md`: method-citation rows L1–L28 and the do-not-cite list only.
- `analysis/review/v3/27_cross_review.md` (incl. §8 v3.2 update): cross-review, conflict resolutions and open decisions.
- `analysis/review/v3/CONTEXT_v3.md`, `analysis/review/CONTEXT.md`: study facts and rules. `analysis/review/v3/FIXES_v3_1.md`: fixes G1–G4.

**Review reports** (all in `analysis/review/v3/`): `21_data_sample.md`, `22_lmm.md`, `23_comprehension.md`, `24_tlx_singular_standards.md`, `25_tost_bf_power.md`, `26_manipulation_checks.md`, `27_cross_review.md`. Review scripts: `analysis/review/v3/scripts/` (prefixed by agent number), including this report's self-check `analysis/review/v3/scripts/28_check.py`.

**Analysis script and outputs**
- Script: `analysis/run_analysis_v3.R` (v3.2).
- Lip-sync main-effect equivalence: `analysis/run_equivalence_main_effects_v3.R` (post-processing of the v3.2 estimates); outputs `analysis/output_v3/equivalence_main_effects_v3.json` and `analysis/output_v3/equivalence_main_effects_v3.md`; verification report `analysis/review/v3/29_equivalence_main_effects.md` (agent `29`, script `analysis/review/v3/scripts/29_equivalence.R`).
- Raw data: `<data-export-dir>/export_2026-11-25/json/`.
- Outputs (`analysis/output_v3/`): `results_v3.md`, `results_v3.json`, `models_v3.txt`, `run_log.txt`, `clip_level_v3.csv`, `probe_level_v3.csv`, `item_level_v3.csv`, `figures/`; previous versions in `archive_v3.0/` and `archive_v3.1/`.
- Earlier interim analyses exist in `analysis/review/archive_N18` and `analysis/output_v2` and are superseded; the `thesis/` drafts are not part of this analysis.
