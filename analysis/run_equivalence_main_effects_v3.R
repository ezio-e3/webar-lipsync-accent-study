#!/usr/bin/env Rscript
# =============================================================================
# Equivalence tests (TOST) for the lip-sync MAIN effect (l), N = 28 (v3.2)
#
# Post-processing only: reads the verified model estimates in
# analysis/output_v3/results_v3.json (written by run_analysis_v3.R v3.2) and
# applies the same TOST rule as run_analysis_v3.R `tost()` (Lakens 2017; four-way
# classification using both the NHST p and the TOST p). No model is refitted.
#
# Usage (from webar-app/):
#   Rscript analysis/run_equivalence_main_effects_v3.R [results_v3.json] [out_dir]
# Writes: <out_dir>/equivalence_main_effects_v3.json and .md
#
# SESOIs are the same post hoc values as in run_analysis_v3.R (set after data
# collection; descriptive, not confirmatory; to be justified by the researcher).
# TLX: Kenward-Roger primary (clip variance estimated at 0; FIXES_v3_1.md G1), plus
# clip-variance scenarios as in G2. For the l main effect each lip-sync level
# averages 4 clips, so Var(l) gains var_clip/4 + var_clip/4 = var_clip/2
# (the a:l contrast gains 2 * var_clip; G2).
# =============================================================================
suppressPackageStartupMessages(library(jsonlite))
args <- commandArgs(trailingOnly = TRUE)
IN  <- if (length(args) >= 1) args[1] else "analysis/output_v3/results_v3.json"
OUT <- if (length(args) >= 2) args[2] else "analysis/output_v3"
R <- fromJSON(IN, simplifyVector = FALSE)

SESOI <- list(rt_log = log(1.05), rt_ms = 25, tlx = 0.5, comp = 0.5)   # = run_analysis_v3.R
SCEN  <- list(list("estimated (0)", 0), list("small clip variance (earlier interim estimate)", 0.0196),
              list("approx. REML 95% upper limit", 0.061))               # = G2 scenarios

tost <- function(b, se, df, delta, p_nhst) {
  dfx <- if (is.null(df) || is.na(df)) Inf else df
  p_low <- pt((b + delta) / se, dfx, lower.tail = FALSE)
  p_up  <- pt((b - delta) / se, dfx, lower.tail = TRUE)
  p_t <- max(p_low, p_up); sig <- p_nhst < .05; eqv <- p_t < .05
  list(estimate = b, se = se, df = if (is.infinite(dfx)) "Inf (z)" else df, sesoi = delta, p_nhst = p_nhst,
       ci90 = b + c(-1, 1) * qt(.95, dfx) * se, p_lower = p_low, p_upper = p_up, p_tost = p_t,
       smallest_bound_reachable_with_zero_estimate = qt(.95, dfx) * se,
       conclusion = if (sig && eqv) "statistically significant but smaller than the SESOI (trivial)" else
                    if (sig) "statistically significant, not equivalent" else
                    if (eqv) "equivalent (effects as large as the SESOI rejected)" else
                    "undetermined (neither significant nor equivalent)")
}
pct <- function(x) 100 * (exp(x) - 1)
out <- list(meta = list(source = normalizePath(IN), source_generated = R$meta$generated, script = "analysis/run_equivalence_main_effects_v3.R",
                        generated = format(Sys.time(), "%Y-%m-%d %H:%M %Z"),
                        note = "TOST for the lip-sync main effect l, from verified v3.2 estimates; SESOIs post hoc (descriptive, not confirmatory)."))

# DRT log RT (probe level, Satterthwaite; RT models non-singular)
t <- R$models$rt_log_probe$terms$l
x <- tost(t$b, t$se, t$df, SESOI$rt_log, t$p)
x$percent <- pct(t$b); x$percent_ci90 <- pct(x$ci90); x$sesoi_label <- "+/-5% RT ratio (log 0.0488)"
x$also <- lapply(c(0.06, 0.07), function(d) { y <- tost(t$b, t$se, t$df, log(1 + d), t$p); list(sesoi_percent = 100 * d, p_tost = y$p_tost, conclusion = y$conclusion) })
out$rt_log_probe <- x

# DRT mean RT (clip level; Kenward-Roger shown as check)
t <- R$models$rt_mean_clip$terms$l
out$rt_mean_clip <- c(tost(t$b, t$se, t$df, SESOI$rt_ms, t$p), list(sesoi_label = "+/-25 ms"))

# NASA-TLX: Kenward-Roger primary + clip-variance scenarios
t <- R$models$tlx$terms$l; k <- t$kenward_roger
out$tlx <- c(tost(t$b, k$se, k$df, SESOI$tlx, k$p), list(sesoi_label = "+/-0.5 TLX points", df_method = "Kenward-Roger (primary)"))
out$tlx_satterthwaite_sensitivity <- tost(t$b, t$se, t$df, SESOI$tlx, t$p)
out$tlx_clip_variance_scenarios <- lapply(SCEN, function(s) {
  v <- s[[2]]; se <- sqrt(k$se^2 + v / 2); df <- if (v == 0) k$df else 4
  p <- 2 * pt(abs(t$b / se), df, lower.tail = FALSE)
  c(list(label = s[[1]], var_clip = v, formula = "SE = sqrt(SE_KR^2 + var_clip/2); df = KR df (v = 0) or 4 (design df)"), tost(t$b, se, df, SESOI$tlx, p))
})

# Comprehension (all items): Wald z; NHST p for classification = parametric bootstrap p (primary)
t <- R$comprehension$all_items$terms$l
out$comprehension_all_items <- c(tost(t$b, t$se, NA, SESOI$comp, R$comprehension$all_items$bootstrap$l$p_boot),
                                 list(sesoi_label = "+/-0.5 log-odds (about +/-10 points only near 70% correct)"))

write_json(out, file.path(OUT, "equivalence_main_effects_v3.json"), auto_unbox = TRUE, pretty = TRUE, digits = NA)

f <- function(p) if (p < .001) "< .001" else sprintf("= %.3f", p)
row <- function(lab, x, extra = "") sprintf("| %s | %.4f | %.4f | %s | [%.4f, %.4f] | %s | %s | %s |%s", lab, x$estimate, x$se,
  if (is.character(x$df)) x$df else sprintf("%.2f", x$df), x$ci90[1], x$ci90[2], f(x$p_nhst), f(x$p_tost), x$conclusion, extra)
md <- c("# Equivalence tests for the lip-sync main effect (N = 28, v3.2)", "",
  sprintf("Generated %s by `analysis/run_equivalence_main_effects_v3.R` from `%s` (generated %s). Post-processing of verified estimates; no model refitted.", out$meta$generated, IN, R$meta$generated), "",
  "TOST at alpha = .05 (90% CI inside +/-SESOI), same rule as `run_analysis_v3.R` (Lakens 2017). SESOIs set after data collection: descriptive, not confirmatory; each to be justified by the researcher.", "",
  "| Outcome (term l) | estimate | SE | df | 90% CI | p (NHST) | p (TOST) | conclusion |", "|---|---|---|---|---|---|---|---|",
  row("DRT log RT (+/-5%)", out$rt_log_probe, sprintf(" 90%% CI = [%+.1f%%, %+.1f%%]", out$rt_log_probe$percent_ci90[1], out$rt_log_probe$percent_ci90[2])),
  row("DRT mean RT, ms (+/-25 ms)", out$rt_mean_clip),
  row("NASA-TLX, Kenward-Roger (+/-0.5)", out$tlx),
  row("NASA-TLX, Satterthwaite sensitivity", out$tlx_satterthwaite_sensitivity),
  row("Comprehension, all items (+/-0.5 log-odds; NHST p = bootstrap)", out$comprehension_all_items), "",
  sprintf("DRT log RT at wider SESOIs: %s.", paste(vapply(out$rt_log_probe$also, function(a) sprintf("+/-%.0f%%: TOST p %s, %s", a$sesoi_percent, f(a$p_tost), a$conclusion), ""), collapse = "; ")), "",
  "NASA-TLX l under clip-variance scenarios (SE = sqrt(SE_KR^2 + var_clip/2); df 4 when var_clip > 0):", "",
  "| Scenario | var_clip | SE | 90% CI | p (TOST) | conclusion |", "|---|---|---|---|---|---|",
  vapply(out$tlx_clip_variance_scenarios, function(s) sprintf("| %s | %.4f | %.4f | [%.4f, %.4f] | %s | %s |", s$label, s$var_clip, s$se, s$ci90[1], s$ci90[2], f(s$p_tost), s$conclusion), ""))
writeLines(md, file.path(OUT, "equivalence_main_effects_v3.md"))
cat(md, sep = "\n")
