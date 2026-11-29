# Analysis

- `run_analysis_v3.R`: the full confirmatory analysis (linear mixed models for DRT
  reaction time and NASA-TLX, a binomial GLMM for comprehension, equivalence tests,
  Bayes factors, simulation-based power, manipulation checks and figures).
  Usage: `Rscript analysis/run_analysis_v3.R <export_json_dir> <output_dir>`
- `run_equivalence_main_effects_v3.R`: equivalence tests (TOST) for the lip-sync
  main effect, computed from the `results_v3.json` written by the script above.
- `ANALYSIS_REPORT.md`: the verified analysis report (N = 28).

Requires R 4.5 with lme4, lmerTest, pbkrtest, emmeans, car and jsonlite.
The input is a JSON export of the study database (one file per table; see
`sql/schema.sql` and `docs/DATA_DICTIONARY.md`). Participant data are not
included in this repository.
