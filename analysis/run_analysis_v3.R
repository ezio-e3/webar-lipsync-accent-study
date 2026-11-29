#!/usr/bin/env Rscript
# =============================================================================
# run_analysis_v2.R  --  corrected analysis of the WebAR accent x lip-sync study
# =============================================================================
#
# WHAT IT DOES
#   Re-runs the whole thesis analysis from the raw database export, with the
#   corrections C1-C8 of analysis/review/CORRECTIONS.md:
#     C1  bug fixes: headphone first-attempt scores taken from detail.attempt==1;
#         every mixed model fitted with REML and checked with allFit(); the fit
#         with the best criterion is reported, with all warnings stored.
#     C2  LMMs (lme4 + lmerTest): Satterthwaite df (primary), Kenward-Roger
#         check for a, l, a:l; maximal-justified random effects, zero-variance
#         slope terms dropped and reported; probe-level log RT (+ participant x
#         clip intercept), clip-level mean and median RT (ms), NASA-TLX;
#         covariate models with a by-participant position slope; sensitivity
#         models; % conversions; emmeans simple effects.
#     C3  comprehension: binomial GLMM (Laplace, glmer) with slopes, clip/item;
#         Wald z, likelihood-ratio tests, parametric bootstrap; all items =
#         primary, three item screens = sensitivity; item accuracies with exact
#         binomial CIs and answer distributions (chi-square vs uniform).
#     C4  equivalence tests (TOST) against researcher-set SESOIs, BIC Bayes factors.
#     C5  simulation-based sensitivity (power) from the fitted models; analytic
#         paired-t table kept only as "best case: clips treated as fixed".
#     C6  manipulation checks: exact (midrank) Wilcoxon permutation p, rank-biserial r.
#     C7  reporting details (ISO-style hit rate, exclusion by cell, notes).
#     C8  writes analysis/output_v2/{results_v3.json, results_v3.md, models_v3.txt,
#         CHANGES_v1_to_v2.md, figures/*.png} and analysed-data CSVs.
#
# HOW TO RUN
#   PATH="<renv>/bin:$PATH" Rscript analysis/run_analysis_v2.R [export_json_dir] [output_dir] [v1_results_json] [v2.0_results_json]
#   defaults:
#     export_json_dir = <data-export-dir>/export_2026-11-23/json
#     output_dir      = <this script's folder>/output_v2
#     v1_results_json = <this script's folder>/output/results.json  (only used for CHANGES_v1_to_v2.md)
#     v2.0_results_json = <output_dir>/archive_v2.0/results_v3.json  (only used for CHANGES_v2_to_v2_1.md)
#
# VERSION v2.1: FIXES_v2_1.md F1-F9 applied (change-log variance lookup; bootstrap as the
#   primary comprehension test; N = 18 sensitivity curve, Type I checks, size-adjusted
#   comprehension LRT; t-based clip floors; BIC BF ranges over n; four-way TOST wording;
#   Matuschek sensitivity; wording/labels). Writes CHANGES_v2_to_v2_1.md in addition.
#   The R environment used for the thesis run is
#     <R library with the packages listed>
#   (R 4.5.3, lme4 2.0.6, lmerTest 3.2.1, pbkrtest 0.5.5, emmeans 2.0.4, jsonlite, car).
#   simr is not needed: the simulation is a manual simulate/refit loop.
#
# NEWER EXPORT
#   Point the first argument at the new export's json/ folder (one JSON array
#   per table, as produced by the backup script) and choose a new output dir, e.g.
#     Rscript analysis/run_analysis_v2.R <data-export-dir>/export_YYYY-MM-DD/json analysis/output_v3
#   Everything (usable set, exclusions, items, models, figures) is rebuilt from
#   the raw tables. Hard-coded study decisions are collected in the
#   "Fixed analysis decisions" block below (researcher = enrolment 1, PXX1 as
#   the borderline-engagement participant, the named item screens, SESOIs).
#   If the data change, check those, and read the CHANGES file critically:
#   it compares against the v1 results.json, which describes the 2026-11-23 export.
#   Run time on the 2026-11-23 export: see results_v3.json -> meta$runtime_min.
#
# DETERMINISM
#   set.seed() at the top; every simulation replicate uses its own seed
#   (base seed + replicate index), so results do not depend on how the
#   parallel workers are scheduled.
# =============================================================================

t_start <- Sys.time()
suppressPackageStartupMessages({
  library(jsonlite)
  library(lme4)
  library(lmerTest)
  library(pbkrtest)
  library(emmeans)
  library(parallel)
})
set.seed(20261123)
RNGkind("L'Ecuyer-CMRG")
set.seed(20261123)

args <- commandArgs(trailingOnly = TRUE)
script_dir <- tryCatch({
  a <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", a[grep("^--file=", a)])
  if (length(f)) dirname(normalizePath(f)) else getwd()
}, error = function(e) getwd())
SRC <- if (length(args) >= 1) args[1] else "<data-export-dir>/export_2026-11-25/json"
OUT <- if (length(args) >= 2) args[2] else file.path(script_dir, "output_v3")
V1  <- if (length(args) >= 3) args[3] else file.path(script_dir, "output", "results.json")
V20 <- if (length(args) >= 4) args[4] else file.path(OUT, "archive_v2.0", "results_v3.json")   # v2.0 results, for CHANGES_v2_to_v2_1.md
FIG <- file.path(OUT, "figures")
dir.create(FIG, recursive = TRUE, showWarnings = FALSE)
V1_CSV_DIR <- dirname(V1)

# Fixed analysis decisions ----------------------------------------------------
RESEARCHER_SEQ         <- 1      # enrolment 1 = researcher's own session (kept; sensitivity without)
MAX_EXCLUDED_CLIPS     <- 2      # participant rule, frozen criteria 2026-10-14-v1
QUESTION_INDEX_MAX     <- 1      # score question_index 0 and 1 for everyone
BELOW_CHANCE           <- 0.25   # item screen (proposed, not approved): drop items < 25%
SHORT_VERSION_FROM_SEQ <- 12     # 2-question version from enrolment 12
# Participant labels are masked in this public copy (PXX#); the original label is withheld.
BORDERLINE_ENGAGEMENT  <- c("PXX1")            # agent 02: lowest hit rate, most false alarms
ALT_SCREEN_F3          <- c("f3-Q1", "f3-Q2")  # agent 05 alternative screen
FLAGGED_ITEM_N18       <- "g5_degraded-Q2"         # below chance at N = 18 (agent 05); fixed so 'drop_all_three' keeps its v2 meaning (agent 23)
EXPOSURE_LEVELS <- c("Never", "Less than once a month", "About monthly", "About weekly", "Daily or almost daily")
# SESOIs: researcher-set, TO BE CONFIRMED by the researcher (C4)
SESOI <- list(
  rt_log = log(1.05),   # +/-5% change in RT ratio (log scale 0.0488)
  rt_ms  = 25,          # +/-25 ms (about 5% of a 500 ms RT) for the additive clip-level checks
  tlx    = 0.5,         # +/-0.5 TLX points (1-7 scale)
  comp   = 0.5          # +/-0.5 log-odds (about +/-10 percentage points near 70% correct)
)
N_CORES     <- max(1L, min(8L, parallel::detectCores() - 1L))
N_BOOT      <- 1000L     # parametric bootstrap replicates (comprehension LRT)
N_SIM       <- 200L      # simulation replicates per power point
POWER_N     <- c(18L, 24L, 32L, 40L, 48L)
POWER_MULT  <- c(1, 1.5, 2)
TOL_SING    <- 1e-4
QUICK <- nzchar(Sys.getenv("V2_QUICK"))   # V2_QUICK=1: tiny simulation counts, for testing the script only
if (QUICK) { N_BOOT <- 20L; N_SIM <- 6L }
# TOL_SING: theta below this = zero variance (same tolerance as lme4::isSingular)
emm_options(lmerTest.limit = 1e6, pbkrtest.limit = 1e4)

LOG <- character(0)
logmsg <- function(...) {
  m <- paste0(format(Sys.time(), "%H:%M:%S"), "  ", paste0(...))
  LOG <<- c(LOG, m)
  message(m)
}
logmsg("source: ", SRC)
logmsg("output: ", OUT, "  cores: ", N_CORES)

# Helpers ----------------------------------------------------------------------
# Evaluate an expression and record (not silence) all warnings and messages.
capture <- function(expr) {
  w <- character(0); m <- character(0)
  val <- withCallingHandlers(
    tryCatch(expr, error = function(e) structure(list(msg = conditionMessage(e)), class = "fit_error")),
    warning = function(cond) { w <<- c(w, conditionMessage(cond)); invokeRestart("muffleWarning") },
    message = function(cond) { m <<- c(m, trimws(conditionMessage(cond))); invokeRestart("muffleMessage") }
  )
  list(value = val, warnings = unique(w), messages = unique(m))
}
fmt_p <- function(p, digits = 3) {
  if (is.null(p) || length(p) == 0 || is.na(p)) return("NA")
  if (p < 0.001) return("< .001")
  s <- formatC(p, format = "f", digits = digits)
  paste("=", sub("^0", "", s))
}
f2 <- function(x, d = 3) ifelse(is.na(x), "NA", formatC(x, format = "f", digits = d))
pct <- function(b) 100 * (exp(b) - 1)
read_flat <- function(name) fromJSON(file.path(SRC, paste0(name, ".json")), simplifyVector = TRUE)
read_list <- function(name) read_json(file.path(SRC, paste0(name, ".json")), simplifyVector = FALSE)
nz <- function(x, default = NA) if (is.null(x)) default else x
parse_ts <- function(x) {
  x <- sub("([+-]\\d{2}):?(\\d{2})$", "", x)  # all stamps in the export are +00:00
  as.POSIXct(x, format = "%Y-%m-%dT%H:%M:%OS", tz = "UTC")
}
counts <- function(x) { t <- table(x, useNA = "no"); as.list(setNames(as.integer(t), names(t))) }

# =============================================================================
# 1. Load raw tables
# =============================================================================
participants <- read_flat("participants")
sessions_l   <- read_list("sessions")
trials       <- read_flat("trials")
summaries    <- read_flat("trial_summaries")
tlx_raw      <- read_flat("nasa_tlx_scores")
quiz         <- read_flat("comprehension_responses")
drt          <- read_flat("dual_task_logs")
post_l       <- read_list("post_experiment_responses")
selfrep      <- read_flat("trial_self_reports")
events_l     <- read_list("session_events")

sess <- data.frame(
  id = vapply(sessions_l, `[[`, "", "id"),
  participant_id = vapply(sessions_l, `[[`, "", "participant_id"),
  order_index = vapply(sessions_l, function(s) as.integer(nz(s$condition_order_index, NA)), 1L),
  started_at = vapply(sessions_l, function(s) nz(s$started_at, NA_character_), ""),
  ended_at = vapply(sessions_l, function(s) nz(s$ended_at, NA_character_), ""),
  ua = vapply(sessions_l, function(s) nz(s$device_info$userAgent, ""), ""),
  hp_setup = vapply(sessions_l, function(s) nz(s$audio_setup$headphone_type, NA_character_), ""),
  stringsAsFactors = FALSE
)
sess$seq <- participants$enrollment_sequence[match(sess$participant_id, participants$id)]
sess$label <- paste0("P", sess$seq)
sess$device <- ifelse(grepl("iPhone", sess$ua), "iPhone", ifelse(grepl("Android", sess$ua), "Android", "Tablet"))

ev <- data.frame(
  session_id = vapply(events_l, function(e) nz(e$session_id, NA_character_), ""),
  type = vapply(events_l, `[[`, "", "event_type"),
  t = vapply(events_l, function(e) as.numeric(nz(e$unix_time_ms, NA)), 0),
  stringsAsFactors = FALSE
)
ev$detail <- lapply(events_l, function(e) e$detail)

# headphone type: audio_setup, else the (earliest) headphone_type_selected event
hp_ev <- ev[ev$type == "headphone_type_selected", ]
hp_ev <- hp_ev[order(hp_ev$session_id, hp_ev$t), ]
hp_from_event <- tapply(seq_len(nrow(hp_ev)), hp_ev$session_id, function(i) nz(hp_ev$detail[[i[1]]]$headphone_type, NA_character_))
sess$headphones <- ifelse(!is.na(sess$hp_setup) & sess$hp_setup != "", sess$hp_setup,
                          unname(hp_from_event[sess$id]))

# headphone screen attempts (C1.1: order by detail.attempt, not export order)
att <- ev[ev$type == "headphone_screen_attempt", ]
att$attempt <- vapply(att$detail, function(d) as.numeric(nz(d$attempt, NA)), 0)
att$score <- vapply(att$detail, function(d) as.numeric(nz(d$score, NA)), 0)
att$passed <- vapply(att$detail, function(d) isTRUE(d$passed), TRUE)
att <- att[order(att$session_id, att$attempt, att$t), ]

post <- data.frame(session_id = vapply(post_l, `[[`, "", "session_id"), stringsAsFactors = FALSE)

# =============================================================================
# 2. Funnel, exclusions, sample (C1.1, C7)
# =============================================================================
trials$excluded <- summaries$excluded[match(trials$id, summaries$trial_id)]
trials$excluded[is.na(trials$excluded)] <- FALSE
excl_count <- tapply(trials$excluded, trials$session_id, sum)
sess$n_excluded <- as.integer(nz(excl_count[sess$id], 0)); sess$n_excluded[is.na(sess$n_excluded)] <- 0L
sess$completed <- sess$id %in% post$session_id
sess$usable <- sess$completed & sess$n_excluded <= MAX_EXCLUDED_CLIPS
usable <- sess[sess$usable, ]

hp_tested_ids <- unique(att$session_id)
hp_passed_ids <- unique(att$session_id[att$passed])
funnel <- list(
  list("Opened the study (registration)", nrow(participants)),
  list("Started a session", nrow(sess)),
  list("Finished the setup checklist (operational: selected a headphone type)", length(unique(hp_ev$session_id))),
  list("Took the headphone screen", length(hp_tested_ids)),
  list("Passed the headphone screen", length(hp_passed_ids)),
  list("Reached the videos", length(unique(trials$session_id))),
  list("Completed", sum(sess$completed)),
  list("Usable (exclusion rules)", sum(sess$usable))
)
hp_failed_ids <- setdiff(hp_tested_ids, hp_passed_ids)
first_score <- vapply(hp_failed_ids, function(id) {
  a <- att[att$session_id == id, ]
  if (any(a$attempt == 1, na.rm = TRUE)) a$score[which(a$attempt == 1)[1]] else a$score[order(a$t)][1]
}, 0)
first_score <- sort(unname(first_score))
headphone <- list(
  tested = length(hp_tested_ids), failed = length(hp_failed_ids),
  fail_rate = length(hp_failed_ids) / length(hp_tested_ids),
  failed_first_scores = first_score,
  failed_first_score_distribution = as.list(setNames(as.integer(table(factor(first_score, levels = 0:6))), paste0("score_", 0:6))),
  `failed_at_or_below_chance(<=2)` = sum(first_score <= 2),
  rule = "first attempt = session_events headphone_screen_attempt with detail.attempt == 1 (C1.1)"
)
logmsg("headphone first scores: ", paste(table(factor(first_score, levels = 0:4)), collapse = "/"))

participants_excluded <- lapply(which(sess$completed & !sess$usable), function(i)
  list(participant = sess$label[i], excluded_clips = sess$n_excluded[i]))

completed_ids <- sess$id[sess$completed]
usable_ids <- usable$id
clips_completed <- trials[trials$session_id %in% completed_ids, ]
clips_usable <- trials[trials$session_id %in% usable_ids, ]
reason_list <- summaries$exclusion_reasons[match(clips_usable$id[clips_usable$excluded], summaries$trial_id)]
excl_usable <- clips_usable[clips_usable$excluded, ]
excl_usable$label <- sess$label[match(excl_usable$session_id, sess$id)]
excl_usable$lip_label <- ifelse(excl_usable$lip_sync_condition == "Degraded", "Degraded", "Synchronised")
pbk <- tryCatch(read_flat("playback_events"), error = function(e) NULL)
no_drt_ids <- excl_usable$id[!(excl_usable$id %in% drt$trial_id[drt$block == "trial"])]
clips_info <- list(
  excluded_usable_no_drt_rows = lapply(no_drt_ids, function(id) list(participant = excl_usable$label[excl_usable$id == id], clip = excl_usable$video_id[excl_usable$id == id],
    stuck_recovery_events = if (is.null(pbk)) NA else sum(pbk$trial_id == id & pbk$event_type == "stuck_recovery"))),
  completed_sessions_clips = nrow(clips_completed),
  completed_sessions_excluded = sum(clips_completed$excluded),
  usable_participants_clips = nrow(clips_usable),
  usable_participants_excluded = sum(clips_usable$excluded),
  exclusion_reasons_usable = counts(unlist(reason_list)),
  excluded_usable_by_accent = counts(excl_usable$accent_condition),
  excluded_usable_by_cell = counts(paste(excl_usable$accent_condition, excl_usable$lip_label, sep = "|")),
  excluded_usable_all_unfamiliar = nrow(excl_usable) > 0 && all(excl_usable$accent_condition == "Unfamiliar"),
  excluded_usable_list = lapply(seq_len(nrow(excl_usable)), function(i) list(
    participant = excl_usable$label[i], clip = excl_usable$video_id[i],
    reasons = unlist(reason_list[i])))
)
# C7: blur counter on kept clips is not an interruption
su_u <- summaries[match(clips_usable$id, summaries$trial_id), ]
clips_info$kept_clips_with_window_blur_count_gt0 <- sum(!clips_usable$excluded & su_u$window_blur_count > 0, na.rm = TRUE)
clips_info$note_window_blur <- paste(
  "trial_summaries.window_blur_count counts blur events from trial start; for kept clips these blurs",
  "occurred before the first play (agent 02: 2-14 s before playback), so they are not interruptions during playback.")

dur_min <- as.numeric(difftime(parse_ts(usable$ended_at), parse_ts(usable$started_at), units = "mins"))
pu <- participants[match(usable$participant_id, participants$id), ]
short_v <- usable$seq >= SHORT_VERSION_FROM_SEQ
sample_desc <- list(
  n_usable = nrow(usable),
  age_min = min(pu$age), age_max = max(pu$age), age_median = median(pu$age),
  age_mean = mean(pu$age), age_sd = sd(pu$age),
  gender = counts(ifelse(is.na(pu$gender), "Not given", pu$gender)),
  english_l1 = sum(pu$english_first_language %in% TRUE),
  english_level_l2 = counts(pu$english_proficiency_cefr[!(pu$english_first_language %in% TRUE)]),
  status = counts(pu$current_status), qualification = counts(pu$highest_qualification),
  ar_vr = counts(pu$ar_vr_experience), device = counts(usable$device),
  headphones = counts(usable$headphones),
  orders = vapply(0:7, function(i) sum(usable$order_index == i), 1L),
  duration_all_median = median(dur_min),
  duration_short_version_median = median(dur_min[short_v]),
  duration_short_version_range = round(range(dur_min[short_v])),
  long_version_n = sum(!short_v),
  researcher_included = any(usable$seq == RESEARCHER_SEQ),
  tablet_participants = sort(usable$label[usable$device == "Tablet"])
)
kept_usable <- clips_usable[!clips_usable$excluded, ]
sr <- selfrep[match(kept_usable$id, selfrep$trial_id), ]
self_report <- list(interrupted = counts(sr$interrupted), volume_changed = sum(sr$volume_changed %in% TRUE))

# =============================================================================
# 3. Analysis data sets (clip, probe, item level)
# =============================================================================
drt_trial <- drt[drt$block == "trial" & !is.na(drt$trial_id), ]
drt_base_hits <- drt[drt$block == "baseline" & drt$response_type == "Hit", ]
tlx_raw$mean6 <- rowMeans(tlx_raw[, c("mental_demand", "physical_demand", "temporal_demand", "performance", "effort", "frustration")])
quiz$item <- paste0(trials$video_id[match(quiz$trial_id, trials$id)], "-Q", quiz$question_index + 1)

clip_rows <- list(); probe_rows <- list(); item_rows <- list()
kept_usable <- kept_usable[kept_usable$id %in% tlx_raw$trial_id, ]
for (k in seq_len(nrow(kept_usable))) {
  t <- kept_usable[k, ]
  s <- sess[sess$id == t$session_id, ]
  base <- data.frame(
    participant = s$label, clip = t$video_id, position = t$trial_index + 1,
    accent = ifelse(t$accent_condition == "Unfamiliar", "Unfamiliar", "Familiar"),
    lipsync = ifelse(t$lip_sync_condition == "Degraded", "Degraded", "Synchronised"),
    headphones = s$headphones, device = s$device, researcher = as.integer(s$seq == RESEARCHER_SEQ),
    tablet = as.integer(s$device == "Tablet"), stringsAsFactors = FALSE)
  r <- drt_trial[drt_trial$trial_id == t$id, ]
  hits <- r$reaction_time_ms[r$response_type == "Hit"]
  n_hit <- sum(r$response_type == "Hit"); n_miss <- sum(r$response_type == "Miss"); n_pre <- sum(r$response_type == "Premature")
  bl <- drt_base_hits$reaction_time_ms[drt_base_hits$session_id %in% s$id]
  q <- quiz[quiz$trial_id == t$id & quiz$question_index <= QUESTION_INDEX_MAX, ]
  tx <- tlx_raw[tlx_raw$trial_id == t$id, ][1, ]
  clip_rows[[k]] <- cbind(base, data.frame(
    rt_median = if (length(hits)) median(hits) else NA_real_,
    rt_mean = if (length(hits)) mean(hits) else NA_real_,
    hit_rate = if (n_hit + n_miss + n_pre > 0) n_hit / (n_hit + n_miss + n_pre) else NA_real_,
    hit_rate_iso = if (n_hit + n_miss > 0) n_hit / (n_hit + n_miss) else NA_real_,
    n_premature = n_pre,
    false_alarms = sum(r$response_type == "FalseAlarm"),
    baseline_rt = if (length(bl)) median(bl) else NA_real_,
    tlx = tx$average_score, tlx_mean6 = tx$mean6,
    comp = if (nrow(q)) mean(q$is_correct) else NA_real_))
  if (length(hits)) probe_rows[[k]] <- cbind(base[rep(1, length(hits)), ], rt = hits)
  if (nrow(q)) item_rows[[k]] <- cbind(base[rep(1, nrow(q)), ], item = q$item, correct = as.integer(q$is_correct),
                                       selected = q$selected_answer, key = q$correct_answer)
}
clips  <- do.call(rbind, clip_rows)
probes <- do.call(rbind, probe_rows)
items  <- do.call(rbind, item_rows)
add_codes <- function(d) {
  d$a <- ifelse(d$accent == "Unfamiliar", 0.5, -0.5)
  d$l <- ifelse(d$lipsync == "Degraded", 0.5, -0.5)
  d$al <- d$a * d$l
  d$pos_c <- d$position - 4.5
  d$bt <- ifelse(d$headphones == "Bluetooth", 0.5, -0.5)
  d$participant <- factor(d$participant); d$clip <- factor(d$clip)
  d
}
clips <- add_codes(clips); probes <- add_codes(probes); items <- add_codes(items)
probes$log_rt <- log(probes$rt)
items$item <- factor(items$item)
rownames(clips) <- rownames(probes) <- rownames(items) <- NULL
analysed <- list(participants = nlevels(droplevels(clips$participant)), clips = nrow(clips),
                 probe_hits = nrow(probes), items = nrow(items))
logmsg("analysed: ", paste(names(analysed), unlist(analysed), collapse = ", "))

# Check against the v1 analysed CSVs (verified row-for-row by agents 02-05)
csv_check <- list()
if (file.exists(file.path(V1_CSV_DIR, "clip_level.csv"))) {
  c1 <- read.csv(file.path(V1_CSV_DIR, "clip_level.csv"), stringsAsFactors = FALSE)
  p1 <- read.csv(file.path(V1_CSV_DIR, "probe_level.csv"), stringsAsFactors = FALSE)
  i1 <- read.csv(file.path(V1_CSV_DIR, "item_level.csv"), stringsAsFactors = FALSE)
  key_c <- function(d) paste(d$participant, d$clip)
  m <- match(key_c(c1), key_c(clips))
  csv_check <- list(
    clip_rows_v1 = nrow(c1), clip_rows_v2 = nrow(clips), clip_keys_identical = setequal(key_c(c1), key_c(clips)),
    clip_max_abs_diff = if (!anyNA(m)) max(abs(c(c1$tlx - clips$tlx[m], c1$rt_median - clips$rt_median[m],
                                                  c1$hit_rate - clips$hit_rate[m], c1$comp - clips$comp[m],
                                                  c1$position - clips$position[m])), na.rm = TRUE) else NA,
    probe_rows_v1 = nrow(p1), probe_rows_v2 = nrow(probes),
    probe_multiset_identical = identical(sort(paste(p1$participant, p1$clip, p1$rt)), sort(paste(probes$participant, probes$clip, probes$rt))),
    item_rows_v1 = nrow(i1), item_rows_v2 = nrow(items),
    item_multiset_identical = identical(sort(paste(i1$participant, i1$item, i1$correct)), sort(paste(items$participant, items$item, items$correct))))
  logmsg("CSV check vs v1: ", paste(names(csv_check), unlist(csv_check), collapse = "; "))
}
write.csv(clips, file.path(OUT, "clip_level_v3.csv"), row.names = FALSE)
write.csv(probes, file.path(OUT, "probe_level_v3.csv"), row.names = FALSE)
write.csv(items[, setdiff(names(items), c("selected", "key"))], file.path(OUT, "item_level_v3.csv"), row.names = FALSE)

tlx_round <- list(
  max_abs_diff_average_score_vs_mean_of_subscales = max(abs(tlx_raw$average_score - tlx_raw$mean6)),
  note = "nasa_tlx_scores.average_score is stored rounded to 2 dp; the analysis uses average_score.")

# =============================================================================
# 4. Item analysis (C3 item evidence)
# =============================================================================
item_tab <- do.call(rbind, lapply(split(items, items$item), function(d) {
  k <- sum(d$correct); n <- nrow(d)
  bt <- binom.test(k, n, p = 0.25)
  data.frame(item = as.character(d$item[1]), clip = as.character(d$clip[1]), accent = d$accent[1], lipsync = d$lipsync[1],
             correct = k, n = n, accuracy = k / n, ci_low = bt$conf.int[1], ci_high = bt$conf.int[2],
             p_vs_chance = bt$p.value, stringsAsFactors = FALSE)
}))
item_tab <- item_tab[order(item_tab$accuracy, item_tab$item), ]
lowest_item <- item_tab$item[1]
below_chance <- item_tab$item[item_tab$accuracy < BELOW_CHANCE]
answer_dist <- function(item_name, d) {
  d <- d[d$item_full == item_name, ]
  if (!nrow(d)) return(NULL)
  opts <- unique(unlist(d$presented_options))
  key <- d$correct_answer[1]
  cnt <- vapply(opts, function(o) sum(d$selected_answer == o), 1L)
  ord <- order(opts != key, -cnt)
  cnt <- cnt[ord]; opts <- opts[ord]
  ch <- suppressWarnings(chisq.test(cnt, p = rep(1 / length(cnt), length(cnt))))
  list(n = nrow(d), key = key, counts = lapply(seq_along(opts), function(i) list(option = opts[i], is_key = opts[i] == key, n = unname(cnt[i]))),
       chisq_vs_uniform = unname(ch$statistic), df = unname(ch$parameter), p = ch$p.value,
       note = "chi-square vs uniform over the 4 options; expected counts < 5, so p is approximate")
}
quiz$item_full <- quiz$item
quiz_analysed <- quiz[quiz$trial_id %in% kept_usable$id & quiz$question_index <= QUESTION_INDEX_MAX, ]
quiz_completed <- quiz[quiz$trial_id %in% clips_completed$id & quiz$question_index <= QUESTION_INDEX_MAX, ]
focus_items <- unique(c(lowest_item, FLAGGED_ITEM_N18, ALT_SCREEN_F3))
item_answer_distributions <- lapply(setNames(focus_items, focus_items), function(it) list(
  analysed_sample = answer_dist(it, quiz_analysed),
  all_completed_sessions = answer_dist(it, quiz_completed)))
item_answer_distributions_all_items <- lapply(setNames(item_tab$item, item_tab$item), function(it) answer_dist(it, quiz_analysed))
lowest_item_wording <- sprintf("the lowest-accuracy item (%s, %.0f%% correct, 95%% CI %.0f-%.0f%%, not significantly different from chance, binomial p %s)",
                               lowest_item, 100 * item_tab$accuracy[1], 100 * item_tab$ci_low[1], 100 * item_tab$ci_high[1], fmt_p(item_tab$p_vs_chance[1]))

# =============================================================================
# 5. Descriptives (means of participant means)
# =============================================================================
cell_means <- function(df, col) {
  per <- aggregate(df[[col]], by = list(participant = df$participant, accent = df$accent, lipsync = df$lipsync), FUN = mean, na.rm = TRUE)
  out <- list()
  for (cl in c("Familiar|Degraded", "Familiar|Synchronised", "Unfamiliar|Degraded", "Unfamiliar|Synchronised")) {
    p <- strsplit(cl, "\\|")[[1]]
    x <- per$x[per$accent == p[1] & per$lipsync == p[2]]
    out[[cl]] <- list(mean = mean(x), sd = sd(x), se = sd(x) / sqrt(length(x)), n = length(x))
  }
  out
}
items_screened <- items[!(items$item %in% below_chance), ]
clip_comp <- function(d) aggregate(correct ~ participant + clip + accent + lipsync, data = d, FUN = mean)
clips_screened <- clip_comp(items_screened); names(clips_screened)[5] <- "comp"
descriptives <- list(
  note = "mean of participant means per cell; SE = SD of participant means / sqrt(n)",
  rt_median_ms = cell_means(clips, "rt_median"), rt_mean_ms = cell_means(clips, "rt_mean"),
  hit_rate = cell_means(clips, "hit_rate"), hit_rate_iso = cell_means(clips, "hit_rate_iso"),
  tlx = cell_means(clips, "tlx"), comprehension = cell_means(clips, "comp"),
  comprehension_screened = cell_means(clips_screened, "comp"))
overall <- list(
  hit_rate = mean(clips$hit_rate), hit_rate_iso = mean(clips$hit_rate_iso),
  hit_rate_participant_mean = mean(tapply(clips$hit_rate, clips$participant, mean), na.rm = TRUE),
  hit_rate_iso_participant_mean = mean(tapply(clips$hit_rate_iso, clips$participant, mean), na.rm = TRUE),
  hit_rate_note = "hit_rate / hit_rate_iso = mean of clip hit rates (hit_rate_participant_mean = mean of participant means); hit_rate = Hit/(Hit+Miss+Premature) (project rule, Premature scored as miss: a deviation from ISO 17488); hit_rate_iso = Hit/(Hit+Miss) (ISO 17488 excludes premature responses from the denominator)",
  premature_total = sum(clips$n_premature),
  false_alarms_per_clip = mean(clips$false_alarms),
  baseline_rt_median = median(tapply(clips$baseline_rt, clips$participant, function(x) x[1])))
# ISO-rule check on exclusion decisions (decisions themselves stay frozen)
cc_drt <- drt_trial[drt_trial$trial_id %in% clips_completed$id, ]
hr_by_trial <- tapply(seq_len(nrow(cc_drt)), cc_drt$trial_id, function(i) {
  r <- cc_drt$response_type[i]
  c(proj = sum(r == "Hit") / max(1, sum(r %in% c("Hit", "Miss", "Premature"))), iso = sum(r == "Hit") / max(1, sum(r %in% c("Hit", "Miss"))))
})
hr_mat <- do.call(rbind, hr_by_trial)
overall$iso_check_completed_clips <- list(
  n_clips = nrow(hr_mat), n_clips_note = "completed-session clips with at least one DRT row (clips with no DRT rows are excluded under the frozen rule regardless)", n_completed_clips_without_drt_rows = sum(!(clips_completed$id %in% cc_drt$trial_id)), below_0.5_project_rule = sum(hr_mat[, "proj"] < 0.5), below_0.5_iso_rule = sum(hr_mat[, "iso"] < 0.5),
  decisions_changed = sum((hr_mat[, "proj"] < 0.5) != (hr_mat[, "iso"] < 0.5)))

# =============================================================================
# 6. Mixed-model machinery (C1.2, C2, C3)
# =============================================================================
# Random-effect terms are written out one per variance component so that
# zero-variance terms can be dropped individually:
#   (1 + a + l + a:l || participant)  ==  (1|participant) + (0+a|participant) + (0+l|participant) + (0+al|participant)
# with al = a*l (numeric), identical to lme4's double-bar expansion.
RE_PART_MAX <- c("(1|participant)", "(0+a|participant)", "(0+l|participant)", "(0+al|participant)")
MODEL_TEXT <- character(0)
FITS <- list()

term_strings <- function(fit) {
  cn <- getME(fit, "cnms")
  mapply(function(g, v) if (v[1] == "(Intercept)") sprintf("(1|%s)", g) else sprintf("(0+%s|%s)", v[1], g),
         names(cn), cn, USE.NAMES = FALSE)
}

fit_mixed <- function(name, data, dv, fixed, re_terms, keep = c("(1|participant)", "(1|clip)"),
                      glmm = FALSE, REML = TRUE, drop_zero = TRUE, kr = FALSE, store = TRUE, label = NULL) {
  dname <- paste0(".dat_", gsub("[^A-Za-z0-9_]", "_", name))
  assign(dname, data, envir = globalenv())
  dropped <- list(); all_warn <- character(0); iter_log <- list(); start_terms <- re_terms
  repeat {
    ftxt <- paste(dv, "~", fixed, "+", paste(re_terms, collapse = " + "))
    call_txt <- if (glmm) {
      sprintf("lme4::glmer(%s, data = %s, family = binomial, control = glmerControl(optimizer = 'bobyqa', optCtrl = list(maxfun = 1e5)))", ftxt, dname)
    } else {
      sprintf("lmerTest::lmer(%s, data = %s, REML = %s, control = lmerControl(optimizer = 'bobyqa', optCtrl = list(maxfun = 1e5)))", ftxt, dname, REML)
    }
    init <- capture(eval(parse(text = call_txt), envir = globalenv()))
    if (inherits(init$value, "fit_error")) stop(sprintf("[%s] initial fit failed: %s", name, init$value$msg))
    af <- capture(allFit(init$value, parallel = "multicore", ncpus = N_CORES, verbose = FALSE))
    afl <- af$value
    ok <- !vapply(afl, function(f) inherits(f, "error"), TRUE)
    msgs <- tryCatch(summary(afl)$msgs, error = function(e) NULL)
    ll <- vapply(names(afl), function(o) if (ok[[o]]) as.numeric(logLik(afl[[o]])) else NA_real_, 0)
    opt_tab <- data.frame(optimizer = names(afl), ok = unname(ok), logLik = unname(ll),
                          criterion = -2 * unname(ll),
                          messages = vapply(names(afl), function(o) {
                            m <- if (!is.null(msgs)) msgs[[o]] else NULL
                            if (!ok[[o]]) paste("ERROR:", conditionMessage(afl[[o]])) else if (is.null(m) || !length(m)) "" else paste(unique(m), collapse = " | ")
                          }, ""), stringsAsFactors = FALSE)
    best_opt <- names(afl)[which.max(ll)]
    best <- afl[[best_opt]]
    th <- getME(best, "theta"); ts <- term_strings(best)
    zero <- ts[th < TOL_SING]
    iter_log[[length(iter_log) + 1]] <- list(formula = ftxt, best_optimizer = best_opt, criterion = -2 * max(ll, na.rm = TRUE),
                                             zero_variance_terms = zero, optimizers = opt_tab)
    all_warn <- c(all_warn, init$warnings, af$warnings)
    droppable <- setdiff(zero, keep)
    if (drop_zero && length(droppable)) {
      for (z in droppable) dropped[[length(dropped) + 1]] <- list(term = z, reason = sprintf(
        "variance estimated at exactly 0 (theta < %g, boundary/singular) at the best allFit optimum (%s, %s %.3f); removed in one step with any other zero-variance terms. Rule: start from the maximal structure justified by the design (Barr et al. 2013) and remove only terms estimated at zero variance, which leaves all estimates unchanged (GLMM FAQ; lme4 ?isSingular)",
        TOL_SING, best_opt, if (glmm) "-2 logLik" else if (REML) "REML criterion" else "-2 logLik", -2 * max(ll, na.rm = TRUE)))
      re_terms <- setdiff(re_terms, droppable)
      next
    }
    break
  }
  # everything below is wrapped so that warnings (e.g. non-PD Hessian -> vcov from RX) are stored, not lost
  post_w <- character(0)
  wh <- function(cond) { post_w <<- c(post_w, conditionMessage(cond)); invokeRestart("muffleWarning") }
  withCallingHandlers({
  crit_spread <- diff(range(opt_tab$criterion, na.rm = TRUE))
  conv_msgs <- c(unlist(best@optinfo$conv$lme4$messages), unlist(best@optinfo$warnings))
  sing <- isSingular(best, tol = TOL_SING)
  vc <- as.data.frame(VarCorr(best))
  variances <- lapply(seq_len(nrow(vc)), function(i) list(group = vc$grp[i], term = ifelse(is.na(vc$var1[i]), "residual", vc$var1[i]),
                                                          variance = vc$vcov[i], sd = vc$sdcor[i]))
  terms <- list()
  if (glmm) {
    co <- coef(summary(best))
    for (r in rownames(co)) {
      b <- co[r, 1]; se <- co[r, 2]
      terms[[r]] <- list(b = b, se = se, z = co[r, 3], p = co[r, 4], ci = c(b - qnorm(.975) * se, b + qnorm(.975) * se),
                         odds_ratio = exp(b), or_ci = exp(c(b - qnorm(.975) * se, b + qnorm(.975) * se)), test = "Wald z")
    }
  } else {
    co <- coef(summary(best, ddf = "Satterthwaite"))
    for (r in rownames(co)) {
      b <- co[r, "Estimate"]; se <- co[r, "Std. Error"]; df <- co[r, "df"]
      terms[[r]] <- list(b = b, se = se, df = df, t = co[r, "t value"], p = co[r, "Pr(>|t|)"],
                         ci = c(b - qt(.975, df) * se, b + qt(.975, df) * se), test = "t, Satterthwaite df")
    }
    if (kr) {
      krs <- capture(coef(summary(best, ddf = "Kenward-Roger")))
      if (!inherits(krs$value, "fit_error")) {
        for (r in intersect(rownames(krs$value), c("a", "l", "a:l", "a:l:bt"))) {
          k <- krs$value[r, ]
          terms[[r]]$kenward_roger <- list(se = unname(k["Std. Error"]), df = unname(k["df"]), t = unname(k["t value"]), p = unname(k["Pr(>|t|)"]),
                                           ci = unname(k["Estimate"] + c(-1, 1) * qt(.975, k["df"]) * k["Std. Error"]))
        }
        all_warn <- c(all_warn, krs$warnings)
      } else all_warn <- c(all_warn, paste("Kenward-Roger failed:", krs$value$msg))
    }
    if (grepl("log_rt", dv)) for (r in names(terms)) if (r != "(Intercept)") {
      terms[[r]]$percent <- pct(terms[[r]]$b); terms[[r]]$percent_ci <- pct(terms[[r]]$ci)
    }
  }
  }, warning = wh)
  all_warn <- c(all_warn, post_w)
  final_formula <- paste(dv, "~", fixed, "+", paste(re_terms, collapse = " + "))
  res <- list(
    label = label, formula_final = final_formula, formula_start = paste(dv, "~", fixed, "+", paste(start_terms, collapse = " + ")),
    random_terms_final = re_terms, random_terms_dropped = dropped,
    random_terms_zero_but_kept = setdiff(term_strings(best)[getME(best, "theta") < TOL_SING], character(0)),
    family = if (glmm) "binomial (logit), Laplace ML (glmer)" else "gaussian, lmer",
    estimation = if (glmm) "ML (Laplace)" else if (REML) "REML" else "ML",
    optimizer = best_opt, criterion_name = if (glmm) "-2 logLik (Laplace)" else if (REML) "REML criterion" else "-2 logLik",
    criterion = if (REML && !glmm) REMLcrit(best) else -2 * as.numeric(logLik(best)),
    lme4_deviance_glmm = if (glmm) deviance(best) else NULL,
    logLik = as.numeric(logLik(best)), AIC = AIC(best), BIC = BIC(best),
    criterion_spread_across_optimizers = crit_spread,
    df_method = if (glmm) "Wald z (asymptotic)" else paste0("Satterthwaite (lmerTest)", if (kr) "; Kenward-Roger check for a, l, a:l" else ""),
    n_obs = nobs(best), n_groups = as.list(getME(best, "l_i")),
    terms = terms, variances = variances,
    singular = sing, convergence_messages = unique(conv_msgs), warnings_and_messages = unique(all_warn),
    allfit_iterations = iter_log)
  res$primary_df_method <- if (glmm) "Wald z" else "Satterthwaite"
  if (!glmm && kr && !is.null(terms[["a:l"]]$kenward_roger) && "(1|clip)" %in% res$random_terms_zero_but_kept) {
    res$primary_df_method <- "Kenward-Roger"
    res$primary_df_reason <- "by-clip variance estimated at exactly 0: Satterthwaite df revert to the residual df although a, l and a:l vary only between 8 clips; Kenward-Roger keeps df near the design df (8 clips - 4 cells = 4) and is primary (review agents 22, 24, 25; GLMM FAQ; Halekoh & Hojsgaard 2014). Satterthwaite is shown as a sensitivity result."
  }
  if (store) withCallingHandlers({
    FITS[[name]] <<- best
    MODEL_TEXT <<- c(MODEL_TEXT, "", strrep("=", 78), paste0("MODEL: ", name, if (!is.null(label)) paste0("  --  ", label) else ""),
                     strrep("=", 78), paste("Start formula:", res$formula_start), paste("Final formula:", final_formula),
                     paste("Dropped terms:", if (length(dropped)) paste(vapply(dropped, `[[`, "", "term"), collapse = ", ") else "none"),
                     paste("Optimizer chosen by allFit (best criterion):", best_opt, "  ", res$criterion_name, "=", format(res$criterion, digits = 10)),
                     paste("Criterion spread across converged optimizers:", format(crit_spread, digits = 4)),
                     paste("Singular:", sing, "  Convergence messages:", if (length(conv_msgs)) paste(conv_msgs, collapse = " | ") else "none"),
                     paste("Warnings/messages captured:", if (length(all_warn)) paste(unique(all_warn), collapse = " | ") else "none"),
                     "allFit table (final structure):", capture.output(print(iter_log[[length(iter_log)]]$optimizers[, 1:4], row.names = FALSE)),
                     "", capture.output(if (glmm) print(summary(best)) else print(summary(best, ddf = "Satterthwaite"))))
    if (kr && !glmm) MODEL_TEXT <<- c(MODEL_TEXT, "", "Kenward-Roger:", capture.output(tryCatch(print(coef(summary(best, ddf = "Kenward-Roger"))), error = function(e) cat("failed\n"))))
  }, warning = function(cond) invokeRestart("muffleWarning"))  # same warnings already stored above
  logmsg(sprintf("fitted %-34s opt=%-30s crit=%.3f dropped=%s singular=%s", name, best_opt, res$criterion,
                 if (length(dropped)) paste(vapply(dropped, `[[`, "", "term"), collapse = ",") else "-", sing))
  attr(res, "fit") <- best
  res
}

simple_effects <- function(fit, glmm = FALSE, kr = FALSE) {
  r <- capture({
    emm <- if (glmm) emmeans(fit, ~ l | a, at = list(a = c(-0.5, 0.5), l = c(-0.5, 0.5)))
           else emmeans(fit, ~ l | a, at = list(a = c(-0.5, 0.5), l = c(-0.5, 0.5)), lmer.df = if (kr) "kenward-roger" else "satterthwaite")
    s <- as.data.frame(summary(contrast(emm, method = list(lip_cost_degraded_minus_sync = c(-1, 1)), by = "a"), infer = c(TRUE, TRUE)))
    s
  })
  if (inherits(r$value, "fit_error")) return(list(error = r$value$msg))
  s <- r$value
  out <- list()
  for (i in seq_len(nrow(s))) {
    nm <- if (s$a[i] < 0) "lip_cost_familiar" else "lip_cost_unfamiliar"
    lo <- if ("lower.CL" %in% names(s)) s$lower.CL[i] else s$asymp.LCL[i]
    hi <- if ("upper.CL" %in% names(s)) s$upper.CL[i] else s$asymp.UCL[i]
    out[[nm]] <- list(estimate = s$estimate[i], se = s$SE[i], df = s$df[i],
                      stat = if ("t.ratio" %in% names(s)) s$t.ratio[i] else s$z.ratio[i], p = s$p.value[i], ci = c(lo, hi),
                      method = if (glmm) "emmeans, Wald z (log-odds)" else if (kr) "emmeans, Kenward-Roger df (primary for this model)" else "emmeans, Satterthwaite df")
  }
  out$warnings <- r$warnings
  out
}

tost <- function(b, se, df, delta, label, p_nhst, rationale = "to be justified by the researcher") {
  dfx <- if (is.null(df) || is.na(df)) Inf else df
  p_low <- pt((b + delta) / se, dfx, lower.tail = FALSE)  # H0: effect <= -delta
  p_up  <- pt((b - delta) / se, dfx, lower.tail = TRUE)   # H0: effect >= +delta
  ci90 <- b + c(-1, 1) * qt(0.95, dfx) * se
  p_t <- max(p_low, p_up); sig <- p_nhst < 0.05; eqv <- p_t < 0.05
  # F6: four-way classification (Lakens 2017) using BOTH the NHST p and the TOST p
  concl <- if (sig && eqv) "statistically significant but smaller than the SESOI (trivial)" else
           if (sig && !eqv) "statistically significant, not equivalent" else
           if (!sig && eqv) "equivalent (effects as large as the SESOI rejected)" else
           "undetermined (neither significant nor equivalent)"
  list(sesoi = delta, sesoi_label = label, sesoi_rationale = rationale, estimate = b, se = se,
       df = if (is.infinite(dfx)) "Inf (z)" else df, p_nhst = p_nhst,
       p_lower = p_low, p_upper = p_up, p_tost = p_t, ci90 = ci90, equivalent_at_.05 = eqv,
       smallest_bound_reachable_with_zero_estimate = qt(0.95, dfx) * se,
       conclusion = concl,
       note = "SESOI set after data collection: TOST is descriptive, not confirmatory. 'Undetermined' does not mean 'no effect'.")
}

bic_bf <- function(name, data, dv, re_terms, n_list, glmm = FALSE) {
  full <- fit_mixed(paste0(name, "_ML_full"), data, dv, "a + l + al", re_terms, glmm = glmm, REML = FALSE, drop_zero = FALSE, store = FALSE)
  red <- fit_mixed(paste0(name, "_ML_noint"), data, dv, "a + l", re_terms, glmm = glmm, REML = FALSE, drop_zero = FALSE, store = FALSE)
  chi <- max(0, 2 * (full$logLik - red$logLik))
  bf <- vapply(n_list, function(n) sqrt(n) * exp(-chi / 2), 0)
  list(lrt_chisq = chi, lrt_p = pchisq(chi, 1, lower.tail = FALSE),
       BF01_by_n = as.list(bf), n_used = as.list(n_list), BF01_range = range(bf),
       BF01_lme4_default_n_obs = exp((full$BIC - red$BIC) / 2),
       optimizers = c(full = full$optimizer, reduced = red$optimizer),
       formula = "BF01 = sqrt(n) * exp(-chi2/2) for one parameter (BIC approximation; Wagenmakers 2007)",
       note = "Approximate and secondary to the TOST and CIs. Shown as a range because the result depends on which n is used (observations = lme4 default, clips/items, participants). The unit-information prior is often too wide, which makes the null appear more plausible than it is (Wagenmakers 2007). No evidence labels are attached.")
}

# =============================================================================
# 7. LMMs: DRT reaction time and NASA-TLX (C2)
# =============================================================================
RE_PROBE <- c(RE_PART_MAX, "(1|clip)", "(1|participant:clip)")
RE_CLIP  <- c(RE_PART_MAX, "(1|clip)")
KEEP_PROBE <- c("(1|participant)", "(1|clip)", "(1|participant:clip)")
models <- list()
logmsg("--- LMMs ---")
models$rt_log_probe <- fit_mixed("rt_log_probe", probes, "log_rt", "a * l", RE_PROBE, keep = KEEP_PROBE,
  label = "PRIMARY RT: probe-level log RT of hits; tests a multiplicative (ratio) effect (Lo & Andrews 2015)")
models$rt_log_probe_intercepts_only <- fit_mixed("rt_log_probe_intercepts_only", probes, "log_rt", "a * l",
  c("(1|participant)", "(1|clip)", "(1|participant:clip)"), keep = KEEP_PROBE, label = "random intercepts only (reference)")
models$rt_mean_clip <- fit_mixed("rt_mean_clip", clips, "rt_mean", "a * l", RE_CLIP, kr = TRUE,
  label = "clip-level MEAN RT of hits (ms; mean RT of hits is the usual DRT summary), additive-scale check")
models$rt_median_clip <- fit_mixed("rt_median_clip", clips, "rt_median", "a * l", RE_CLIP, kr = TRUE,
  label = "clip-level median RT of hits (ms), additive-scale check")
models$tlx <- fit_mixed("tlx", clips, "tlx", "a * l", RE_CLIP, kr = TRUE, label = "PRIMARY workload: Raw NASA-TLX (1-7), clip level")
models$tlx_intercepts_only <- fit_mixed("tlx_intercepts_only", clips, "tlx", "a * l", c("(1|participant)", "(1|clip)"), kr = TRUE,
  label = "random intercepts only (reference)")

# Covariate models: centred position WITH a by-participant position slope + Bluetooth
models$rt_log_probe_cov <- fit_mixed("rt_log_probe_cov", probes, "log_rt", "a * l + pos_c + bt",
  c(RE_PROBE, "(0+pos_c|participant)"), keep = KEEP_PROBE, label = "covariates: centred position (with by-participant slope) + Bluetooth (+/-0.5)")
models$tlx_cov <- fit_mixed("tlx_cov", clips, "tlx", "a * l + pos_c + bt", c(RE_CLIP, "(0+pos_c|participant)"), kr = TRUE,
  label = "covariates: centred position (with by-participant slope) + Bluetooth (+/-0.5)")

# Sensitivity models (same corrected structure, re-simplified if singular)
mismatch_post <- lapply(post_l, function(p) list(session_id = p$session_id,
  gh = nz(p$accent_exposure$ghanaian, NA_character_), fr = nz(p$accent_exposure$french, NA_character_)))
mm <- do.call(rbind, lapply(mismatch_post, as.data.frame, stringsAsFactors = FALSE))
mm$label <- sess$label[match(mm$session_id, sess$id)]
mm <- mm[mm$session_id %in% usable_ids, ]
EXPOSURE_MISMATCH <- sort(mm$label[match(mm$gh, EXPOSURE_LEVELS) < match("About monthly", EXPOSURE_LEVELS) |
                                   mm$fr == "Daily or almost daily"])
TABLETS <- sort(usable$label[usable$device == "Tablet"])
logmsg("exposure-mismatch participants: ", paste(EXPOSURE_MISMATCH, collapse = ", "), "; tablets: ", paste(TABLETS, collapse = ", "))
sens_sets <- list(
  no_researcher = list(f = function(d) d[d$researcher == 0, ], what = sprintf("without participant %d (researcher)", RESEARCHER_SEQ)),
  no_tablets = list(f = function(d) d[!(d$participant %in% TABLETS), ], what = paste("without tablets", paste(TABLETS, collapse = ", "))),
  no_P150 = list(f = function(d) d[!(d$participant %in% BORDERLINE_ENGAGEMENT), ], what = paste("without", paste(BORDERLINE_ENGAGEMENT, collapse = ", "), "(borderline engagement, agent 02)")),
  no_exposure_mismatch = list(f = function(d) d[!(d$participant %in% EXPOSURE_MISMATCH), ], what = paste("without", paste(EXPOSURE_MISMATCH, collapse = ", "), "(exposure does not fit the familiar/unfamiliar labels, agent 07)")))
for (s in names(sens_sets)) {
  dp <- droplevels(sens_sets[[s]]$f(probes)); dc <- droplevels(sens_sets[[s]]$f(clips))
  models[[paste0("rt_log_probe_", s)]] <- fit_mixed(paste0("rt_log_probe_", s), dp, "log_rt", "a * l", RE_PROBE, keep = KEEP_PROBE, label = paste("sensitivity:", sens_sets[[s]]$what))
  models[[paste0("tlx_", s)]] <- fit_mixed(paste0("tlx_", s), dc, "tlx", "a * l", RE_CLIP, kr = TRUE, label = paste("sensitivity:", sens_sets[[s]]$what))
}
models$rt_log_probe_bt_moderation <- fit_mixed("rt_log_probe_bt_moderation", probes, "log_rt", "a * l * bt", RE_PROBE, keep = KEEP_PROBE,
  label = "exploratory: Bluetooth moderation (a*l*bt)")
models$tlx_bt_moderation <- fit_mixed("tlx_bt_moderation", clips, "tlx", "a * l * bt", RE_CLIP, kr = TRUE,
  label = "exploratory: Bluetooth moderation (a*l*bt)")

simple <- list(
  rt_log_probe = simple_effects(FITS$rt_log_probe), rt_mean_clip = simple_effects(FITS$rt_mean_clip),
  rt_median_clip = simple_effects(FITS$rt_median_clip), tlx = simple_effects(FITS$tlx, kr = identical(models$tlx$primary_df_method, "Kenward-Roger")))
if (identical(models$tlx$primary_df_method, "Kenward-Roger")) simple$tlx_satterthwaite_sensitivity <- simple_effects(FITS$tlx)
for (k in c("lip_cost_familiar", "lip_cost_unfamiliar")) if (!is.null(simple$rt_log_probe[[k]])) {
  simple$rt_log_probe[[k]]$percent <- pct(simple$rt_log_probe[[k]]$estimate)
  simple$rt_log_probe[[k]]$percent_ci <- pct(simple$rt_log_probe[[k]]$ci)
}

# F7 sensitivity: Matuschek et al. (2017)-style backward selection of random slopes (REML LRT, chi-square 1 df, alpha = .20),
# starting from the v2 final structure (identical fit to the maximal one, because the removed terms had zero variance).
matuschek <- function(name, data, dv, fixed, terms, keep, alpha = 0.20) {
  cur <- fit_mixed(paste0(name, "_mat_start"), data, dv, fixed, terms, keep = keep, drop_zero = FALSE, store = FALSE)
  steps <- list(); k <- 0
  repeat {
    cand <- setdiff(cur$random_terms_final, keep)
    if (!length(cand)) break
    k <- k + 1
    tests <- lapply(cand, function(tm) {
      red <- fit_mixed(paste0(name, "_mat_", k, "_", gsub("[^A-Za-z0-9]", "", tm)), data, dv, fixed, setdiff(cur$random_terms_final, tm),
                       keep = keep, drop_zero = FALSE, store = FALSE)
      chi <- max(0, red$criterion - cur$criterion)
      list(term = tm, chisq = chi, p = pchisq(chi, 1, lower.tail = FALSE), res = red)
    })
    pv <- vapply(tests, `[[`, 0, "p"); b <- which.max(pv)
    steps[[k]] <- list(candidates = lapply(tests, function(t) list(term = t$term, chisq = t$chisq, p = t$p)),
                       removed = if (pv[b] > alpha) tests[[b]]$term else "none (all p <= alpha)")
    if (pv[b] > alpha) cur <- tests[[b]]$res else break
  }
  keep_terms <- intersect(names(cur$terms), c("a", "l", "a:l", "pos_c", "bt"))
  list(final_formula = cur$formula_final, steps = steps, terms = cur$terms[keep_terms], optimizer = cur$optimizer,
       rule = "backward selection of random slopes: drop the slope with the largest REML LRT p while p > .20 (Matuschek et al. 2017)")
}
logmsg("--- Matuschek-style backward selection (sensitivity, F7) ---")
matuschek_sens <- list(
  rt_log_probe = matuschek("rt_log_probe", probes, "log_rt", "a * l", models$rt_log_probe$random_terms_final, KEEP_PROBE),
  rt_mean_clip = matuschek("rt_mean_clip", clips, "rt_mean", "a * l", models$rt_mean_clip$random_terms_final, c("(1|participant)", "(1|clip)")),
  rt_median_clip = matuschek("rt_median_clip", clips, "rt_median", "a * l", models$rt_median_clip$random_terms_final, c("(1|participant)", "(1|clip)")),
  tlx = matuschek("tlx", clips, "tlx", "a * l", models$tlx$random_terms_final, c("(1|participant)", "(1|clip)")),
  rt_log_probe_cov = matuschek("rt_log_probe_cov", probes, "log_rt", "a * l + pos_c + bt", models$rt_log_probe_cov$random_terms_final, KEEP_PROBE),
  tlx_cov = matuschek("tlx_cov", clips, "tlx", "a * l + pos_c + bt", models$tlx_cov$random_terms_final, c("(1|participant)", "(1|clip)")))

# =============================================================================
# 8. Comprehension GLMM (C3)
# =============================================================================
logmsg("--- comprehension GLMMs ---")
RE_COMP <- c(RE_PART_MAX, "(1|clip)", "(1|item)")   # items have unique labels, so (1|clip)+(1|item) == (1|clip/item)
KEEP_COMP <- c("(1|participant)", "(1|item)")
comp_sets <- list(
  all_items = list(d = items, what = "PRIMARY: all items (question_index 0 and 1)"),
  screened = list(d = items[!(items$item %in% below_chance), ],
                  what = if (length(below_chance)) sprintf("sensitivity: drop items < %.0f%% correct (%s; rule proposed, not approved)", 100 * BELOW_CHANCE, paste(below_chance, collapse = ", "))
                         else sprintf("sensitivity: drop items < %.0f%% correct (rule proposed, not approved): no item is below %.0f%%, so this set is IDENTICAL to all items", 100 * BELOW_CHANCE, 100 * BELOW_CHANCE)),
  drop_f3 = list(d = items[!(items$item %in% ALT_SCREEN_F3), ], what = paste("sensitivity: drop", paste(ALT_SCREEN_F3, collapse = ", "))),
  drop_all_three = list(d = items[!(items$item %in% c(FLAGGED_ITEM_N18, ALT_SCREEN_F3)), ],
                        what = paste("sensitivity: drop", paste(c(FLAGGED_ITEM_N18, ALT_SCREEN_F3), collapse = ", "), "(the f3 items plus the item flagged below chance at N = 18)")))
comp <- list()
boot_lrt <- function(m0, m1, nsim, seed) {
  obs <- 2 * (as.numeric(logLik(m1)) - as.numeric(logLik(m0)))
  ysim <- simulate(m0, nsim = nsim, seed = seed)
  res <- mclapply(seq_len(nsim), function(j) {
    w <- character(0)
    r <- withCallingHandlers(tryCatch({
      f0 <- refit(m0, newresp = ysim[[j]]); f1 <- refit(m1, newresp = ysim[[j]])
      c(stat = 2 * (as.numeric(logLik(f1)) - as.numeric(logLik(f0))), sing = isSingular(f1) + 0, sing0 = isSingular(f0) + 0)
    }, error = function(e) c(stat = NA, sing = NA, sing0 = NA)),
    warning = function(cw) { w <<- c(w, conditionMessage(cw)); invokeRestart("muffleWarning") },
    message = function(cm) invokeRestart("muffleMessage"))
    c(r, nwarn = length(w))
  }, mc.cores = N_CORES)
  M <- do.call(rbind, res)
  st <- pmax(M[, "stat"], 0)
  okk <- !is.na(st)
  list(observed_lrt = obs, nsim = nsim, n_ok = sum(okk), n_failed = sum(!okk),
       n_with_warnings = sum(M[, "nwarn"] > 0, na.rm = TRUE), n_singular_alt = sum(M[, "sing"], na.rm = TRUE),
       n_singular_null = sum(M[, "sing0"], na.rm = TRUE),
       null_share_above_chisq_3.84 = mean(st[okk] > qchisq(.95, 1)), null_mean_lrt = mean(st[okk]),
       p_boot = (1 + sum(st[okk] >= obs)) / (1 + sum(okk)),
       method = "parametric bootstrap of the LRT: responses simulated from the fitted null model, both models refitted (lme4::refit, same optimizer); p = (1 + #{LRT* >= LRT_obs}) / (1 + n_ok)")
}
for (cs in names(comp_sets)) {
  d <- droplevels(comp_sets[[cs]]$d)
  m <- fit_mixed(paste0("comp_", cs), d, "correct", "a * l", RE_COMP, keep = KEEP_COMP, glmm = TRUE, label = comp_sets[[cs]]$what)
  vz <- function(g) { v <- Filter(function(x) x$group == g, m$variances); if (length(v)) v[[1]]$variance else NA }
  m$clip_term <- paste0(
    if ("(1|clip)" %in% m$random_terms_final) sprintf("clip intercept retained (variance %.3f)", vz("clip")) else "(1|clip) variance estimated at 0 and dropped",
    "; ", if (!is.na(vz("item")) && vz("item") < 1e-8) "item variance estimated at 0 (singular); (1|item) kept as design-required" else sprintf("item intercept retained (variance %.3f)", vz("item")))
  # likelihood-ratio tests for a, l, a:l (same final random structure, allFit-best fits)
  full <- fit_mixed(paste0("comp_", cs, "_lrt_full"), d, "correct", "a + l + al", m$random_terms_final, keep = KEEP_COMP, glmm = TRUE, drop_zero = FALSE, store = FALSE)
  m$lrt <- list()
  red_fits <- list()
  for (term in c("a", "l", "al")) {
    fx <- paste(setdiff(c("a", "l", "al"), term), collapse = " + ")
    red <- fit_mixed(paste0("comp_", cs, "_lrt_no_", term), d, "correct", fx, m$random_terms_final, keep = KEEP_COMP, glmm = TRUE, drop_zero = FALSE, store = FALSE)
    chi <- 2 * (full$logLik - red$logLik)
    nm <- if (term == "al") "a:l" else term
    m$lrt[[nm]] <- list(chisq = chi, df = 1, p = pchisq(max(chi, 0), 1, lower.tail = FALSE),
                        optimizer_full = full$optimizer, optimizer_reduced = red$optimizer)
    red_fits[[nm]] <- attr(red, "fit")
  }
  # F2: the parametric bootstrap is the PRIMARY test for every comprehension fixed effect (GLMM FAQ: Wald < LRT < bootstrap)
  logmsg("parametric bootstrap (", N_BOOT, " sims) for ", cs)
  m$bootstrap <- list()
  for (nm in c("a:l", "a", "l")) m$bootstrap[[nm]] <- boot_lrt(red_fits[[nm]], attr(full, "fit"), N_BOOT, seed = 9000 + match(nm, c("a:l", "a", "l")) + 10 * match(cs, names(comp_sets)))
  m$primary_test <- "parametric bootstrap LRT (primary); chi-square LRT and Wald z secondary"
  m$simple_effects <- simple_effects(attr(m, "fit"), glmm = TRUE)
  attr(m, "fit") <- NULL
  comp[[cs]] <- m
}

comp_sign <- vapply(comp, function(x) x$terms$`a:l`$b, 0)
comp_notes <- list(
  primary_test = "parametric bootstrap LRT (1,000 simulations) is the primary test for comprehension fixed effects (GLMM FAQ: Wald < LRT < bootstrap; Bolker et al. 2009; lme4 ?pvalues: bootstrap important when groups < 50). Chi-square LRT and Wald z are secondary.",
  significance = {
    pb <- unlist(lapply(comp, function(x) vapply(x$bootstrap, `[[`, 0, "p_boot")))
    pl <- unlist(lapply(comp, function(x) vapply(x$lrt, `[[`, 0, "p"))); pw <- unlist(lapply(comp, function(x) vapply(x$terms[c("a", "l", "a:l")], `[[`, 0, "p")))
    sprintf("Smallest p across all item sets and terms: bootstrap %s (primary), LRT %s, Wald %s. %s The screened analysis is a post hoc sensitivity analysis.",
            fmt_p(min(pb)), fmt_p(min(pl)), fmt_p(min(pw)),
            if (min(pb) >= .05 && min(pl) >= .05 && min(pw) >= .05) "No comprehension effect is significant on any test in any item set." else
            if (min(pb) >= .05) "No comprehension effect is significant under the primary test; any effect significant only on the LRT or Wald test is not robust (suggestive at most)." else "At least one effect is significant under the primary test: see the table.")
  },
  interaction_sign = sprintf("The a:l estimate changes sign across item sets (%s), so its direction is not interpretable: with 2 clips per cell the interaction cannot be separated from clip/item difficulty.",
                             paste(sprintf("%s %+.2f", names(comp_sign), comp_sign), collapse = ", ")),
  a_l_by_item_set = as.list(comp_sign))

# by-participant paired t-tests: DESCRIPTIVE ONLY (items treated as fixed)
paired_contrasts <- function(df, col, sign = 1) {
  per <- aggregate(df[[col]], by = list(participant = df$participant, accent = df$accent, lipsync = df$lipsync), FUN = mean)
  key <- function(a, l) per$x[per$accent == a & per$lipsync == l][match(levels(factor(per$participant)), per$participant[per$accent == a & per$lipsync == l])]
  P <- levels(factor(per$participant))
  UD <- key("Unfamiliar", "Degraded"); US <- key("Unfamiliar", "Synchronised"); FD <- key("Familiar", "Degraded"); FS <- key("Familiar", "Synchronised")
  okk <- !is.na(UD + US + FD + FS)
  fu <- (UD - US)[okk]; fa <- (FD - FS)[okk]
  acc <- ((UD + US - FD - FS) / 2)[okk]; lip <- (fu + fa) / 2; inter <- sign * (fu - fa)
  tt <- function(x) { t <- t.test(x); list(mean = mean(x), sd = sd(x), t = unname(t$statistic), df = unname(t$parameter), p = t$p.value,
                                          dz = mean(x) / sd(x), ci = as.numeric(t$conf.int)) }
  list(accent = tt(acc), lipsync = tt(lip), interaction_signed = tt(inter), lipcost_unfamiliar = tt(fu), lipcost_familiar = tt(fa),
       n_supporting_interaction = sum(inter > 0), n_tied = sum(inter == 0), n_opposing = sum(inter < 0), n = length(inter),
       per_participant_interaction = as.list(setNames(inter, P[okk])))
}
contrasts <- list(
  note = "by-participant paired t-tests on participant cell means: DESCRIPTIVE check only, clips/items treated as fixed (not a test that generalises over clips or items). interaction_signed: RT, TLX = lip cost(Unfamiliar) - lip cost(Familiar); comprehension sign -1, so positive = hypothesis direction.",
  rt_ms = paired_contrasts(clips, "rt_median", 1), rt_mean_ms = paired_contrasts(clips, "rt_mean", 1),
  tlx = paired_contrasts(clips, "tlx", 1),
  comprehension = paired_contrasts(clips, "comp", -1), comprehension_screened = paired_contrasts(clips_screened, "comp", -1))
contrasts_by_headphones <- lapply(setNames(c("Wired", "Bluetooth"), c("Wired", "Bluetooth")), function(hp) {
  d <- clips[clips$headphones == hp, ]
  list(n = length(unique(d$participant)), rt_ms = paired_contrasts(d, "rt_median", 1), tlx = paired_contrasts(d, "tlx", 1))
})

# =============================================================================
# 9. Null results: equivalence tests and BIC Bayes factors (C4)
# =============================================================================
logmsg("--- equivalence / Bayes factors ---")
gt <- function(m, term = "a:l") {
  t <- m$terms[[term]]
  if (!is.null(t) && identical(m$primary_df_method, "Kenward-Roger") && !is.null(t$kenward_roger)) {
    k <- t$kenward_roger; t$satterthwaite <- list(se = t$se, df = t$df, t = t$t, p = t$p, ci = t$ci)
    t$se <- k$se; t$df <- k$df; t$t <- k$t; t$p <- k$p; t$ci <- k$ci; t$test <- "t, Kenward-Roger df (primary)"
  }
  t
}
pn <- function(m, term = "a:l") gt(m, term)$p
equivalence <- list(
  rt_log_probe = tost(gt(models$rt_log_probe)$b, gt(models$rt_log_probe)$se, gt(models$rt_log_probe)$df, SESOI$rt_log, "+/-5% RT ratio (log 0.0488)", pn(models$rt_log_probe)),
  rt_mean_clip = tost(gt(models$rt_mean_clip)$b, gt(models$rt_mean_clip)$se, gt(models$rt_mean_clip)$df, SESOI$rt_ms, "+/-25 ms", pn(models$rt_mean_clip)),
  tlx = tost(gt(models$tlx)$b, gt(models$tlx)$se, gt(models$tlx)$df, SESOI$tlx, "+/-0.5 TLX points", pn(models$tlx)),
  comprehension_all_items = tost(gt(comp$all_items)$b, gt(comp$all_items)$se, NA, SESOI$comp, "+/-0.5 log-odds (about +/-10 percentage points only near 70% correct)", comp$all_items$bootstrap$`a:l`$p_boot),
  comprehension_screened = tost(gt(comp$screened)$b, gt(comp$screened)$se, NA, SESOI$comp, "+/-0.5 log-odds (about +/-10 percentage points only near 70% correct)", comp$screened$bootstrap$`a:l`$p_boot))
equivalence$rt_log_probe$percent_ci90 <- pct(equivalence$rt_log_probe$ci90)
equivalence$rt_log_probe$smallest_bound_reachable_percent <- pct(equivalence$rt_log_probe$smallest_bound_reachable_with_zero_estimate)
equivalence$note <- paste(
  "TOST on the a:l model estimate: two one-sided tests at alpha = .05 (equivalently, the 90% CI inside +/-SESOI). LMMs use the model's primary df (Satterthwaite; Kenward-Roger where the clip variance is estimated at 0); comprehension uses Wald z (NHST p for the classification = parametric bootstrap p).",
  "The SESOIs were set after data collection, so the TOST is descriptive, not confirmatory; each SESOI's rationale is to be justified by the researcher.",
  "Conclusions use both the NHST p and the TOST p (Lakens 2017); 'undetermined' means neither significant nor equivalent, never 'no effect'.",
  "With design df of about 4 for a:l (8 clips, 2 per cell), equivalence may be unreachable even with a point estimate of exactly 0: 'smallest_bound_reachable_with_zero_estimate' = t(.95, df) x SE; wherever it exceeds the SESOI, equivalence cannot be shown at this sample.",
  "+/-0.5 log-odds corresponds to about +/-10 percentage points only near 70% accuracy.")
n_items_all <- nlevels(droplevels(comp_sets$all_items$d$item)); n_items_scr <- nlevels(droplevels(comp_sets$screened$d$item))
bayes_factors <- list(
  rt_log_probe = bic_bf("rt_log_probe", probes, "log_rt", models$rt_log_probe$random_terms_final,
                        c(observations = nrow(probes), participant_x_clip = nrow(clips), participants = analysed$participants, clips = nlevels(probes$clip))),
  tlx = bic_bf("tlx", clips, "tlx", models$tlx$random_terms_final,
               c(observations = nrow(clips), participants = analysed$participants, clips = nlevels(clips$clip))),
  comprehension_all_items = bic_bf("comp_all_items", droplevels(comp_sets$all_items$d), "correct", comp$all_items$random_terms_final,
               c(observations = nrow(comp_sets$all_items$d), items = n_items_all, participants = analysed$participants, clips = nlevels(droplevels(comp_sets$all_items$d$clip))), glmm = TRUE),
  comprehension_screened = bic_bf("comp_screened", droplevels(comp_sets$screened$d), "correct", comp$screened$random_terms_final,
               c(observations = nrow(comp_sets$screened$d), items = n_items_scr, participants = analysed$participants, clips = nlevels(droplevels(comp_sets$screened$d$clip))), glmm = TRUE))
bayes_factors$note <- paste("BF01 can differ several-fold depending on which n is used, and can disagree with the TOST; this dependence on n is why the range is shown.",
                            "Approximate, secondary to the TOST and CIs; no evidence labels.")

# =============================================================================
# 10. Simulation-based sensitivity (power) analysis (C5)
# =============================================================================
# Generating model: each fitted final model (fixed effects as estimated, a:l
# set to SESOI x {1, 1.5, 2}; all variance components as estimated). Each
# replicate draws NEW random effects for every term, including new clip
# effects (generalisation to new clips). N > 18: the observed participants'
# design rows (clips seen, probes per clip, items) are recycled under new IDs
# (as simr::extend does). Test: LMM Satterthwaite t for a:l (lmerTest);
# GLMM likelihood-ratio test for a:l. One optimizer (bobyqa) per replicate.
build_design <- function(d, N) {
  P <- levels(droplevels(d$participant))
  reps <- lapply(seq_len(N), function(k) {
    src <- P[(k - 1) %% length(P) + 1]
    x <- d[d$participant == src, , drop = FALSE]
    x$participant <- paste0(src, "_s", k)
    x
  })
  out <- do.call(rbind, reps)
  out$participant <- factor(out$participant); out$clip <- factor(as.character(out$clip))
  if ("item" %in% names(out)) out$item <- factor(as.character(out$item))
  out$pc <- interaction(out$participant, out$clip, drop = TRUE)
  out
}
sim_response <- function(fit, design, beta, glmm) {
  X <- model.matrix(as.formula(paste("~", paste(attr(terms(fit), "term.labels"), collapse = " + "))), design)
  eta <- as.vector(X %*% beta[colnames(X)])
  cn <- getME(fit, "cnms"); th <- getME(fit, "theta")
  sig <- if (glmm) 1 else sigma(fit)
  for (i in seq_along(cn)) {
    g <- names(cn)[i]; v <- cn[[i]][1]; s <- th[i] * sig
    if (s <= 0) next
    gf <- if (g == "participant:clip") design$pc else design[[g]]
    u <- rnorm(nlevels(gf), 0, s)[as.integer(gf)]
    eta <- eta + if (v == "(Intercept)") u else u * design[[v]]
  }
  if (glmm) rbinom(length(eta), 1, plogis(eta)) else eta + rnorm(length(eta), 0, sig)
}
power_point <- function(fit, data, dv, re_terms, glmm, N, effect, seed_base, nsim = N_SIM, crit = NULL, ddf = "Satterthwaite") {
  design <- build_design(data, N)
  beta <- fixef(fit); beta["a:l"] <- effect
  ftxt <- paste(dv, "~ a * l +", paste(re_terms, collapse = " + "))
  ftxt0 <- paste(dv, "~ a + l +", paste(re_terms, collapse = " + "))
  res <- mclapply(seq_len(nsim), function(i) {
    set.seed(seed_base + i)
    design[[dv]] <- sim_response(fit, design, beta, glmm)
    nw <- 0
    r <- withCallingHandlers(tryCatch({
      if (glmm) {
        f1 <- glmer(as.formula(ftxt), design, family = binomial, control = glmerControl(optimizer = "bobyqa", calc.derivs = FALSE))
        f0 <- glmer(as.formula(ftxt0), design, family = binomial, control = glmerControl(optimizer = "bobyqa", calc.derivs = FALSE))
        chi <- max(0, 2 * (as.numeric(logLik(f1)) - as.numeric(logLik(f0))))
        c(p = pchisq(chi, 1, lower.tail = FALSE), stat = chi, est = unname(fixef(f1)["a:l"]), sing = isSingular(f1) + 0)
      } else {
        f1 <- lmerTest::lmer(as.formula(ftxt), design, REML = TRUE, control = lmerControl(optimizer = "bobyqa", calc.derivs = FALSE))
        co <- coef(summary(f1, ddf = ddf))
        c(p = co["a:l", "Pr(>|t|)"], stat = abs(co["a:l", "t value"]), est = co["a:l", "Estimate"], sing = isSingular(f1) + 0)
      }
    }, error = function(e) c(p = NA, stat = NA, est = NA, sing = NA)),
    warning = function(w) { nw <<- nw + 1; invokeRestart("muffleWarning") },
    message = function(m) invokeRestart("muffleMessage"))
    c(r, nwarn = nw)
  }, mc.cores = N_CORES)
  M <- do.call(rbind, res)
  okk <- !is.na(M[, "p"])
  k <- sum(M[okk, "p"] < 0.05); n <- sum(okk)
  out <- list(N = N, effect = effect, power = k / n, mc_ci95 = as.numeric(binom.test(k, n)$conf.int), n_sims = nsim, n_ok = n, n_failed = sum(!okk),
              n_singular = sum(M[okk, "sing"]), n_with_warnings = sum(M[, "nwarn"] > 0), mean_estimate = mean(M[okk, "est"]))
  if (!is.null(crit)) {
    ka <- sum(M[okk, "stat"] > crit)
    out$power_size_adjusted <- ka / n; out$mc_ci95_size_adjusted <- as.numeric(binom.test(ka, n)$conf.int); out$critical_value <- crit
  }
  attr(out, "stats") <- M[okk, "stat"]
  out
}
N_ACH <- length(unique(clips$participant))
POWER_N <- sort(unique(c(N_ACH, POWER_N[POWER_N > N_ACH])))
N_SIM18 <- if (QUICK) 6L else 500L               # F3: N = 18 sensitivity curve
MULT18  <- c(0, 0.5, 1, 1.5, 2, 3, 4)
logmsg("--- simulation-based sensitivity analysis (N = ", N_ACH, " curve: ", N_SIM18, " sims per point; projection N = ", paste(POWER_N[-1], collapse = "/"), ": ", N_SIM, ") ---")
power_specs <- list(
  rt_log_probe = list(model = "rt_log_probe", data = probes, dv = "log_rt", glmm = FALSE, sesoi = SESOI$rt_log, unit = "log RT (ratio)"),
  tlx = list(model = "tlx", data = clips, dv = "tlx", glmm = FALSE, sesoi = SESOI$tlx, unit = "TLX points", ddf = if (identical(models$tlx$primary_df_method, "Kenward-Roger")) "Kenward-Roger" else "Satterthwaite"),
  comprehension_all_items = list(model = "comp_all_items", data = droplevels(comp_sets$all_items$d), dv = "correct", glmm = TRUE, sesoi = SESOI$comp, unit = "log-odds"))
seed_v2 <- function(ps, N, mult) 1e6 * match(ps, names(power_specs)) + 1e4 * N + round(100 * mult) * 1000   # v2 seeds (kept)
seed_new <- function(ps, N, mult) 5e7 + seed_v2(ps, N, mult)                                               # v2.1 additions
mde_interp <- function(eff, pw, target = 0.8) {
  k <- which(pw >= target)[1]
  if (is.na(k)) return(NA_real_)
  if (k == 1) return(eff[1])
  eff[k - 1] + (target - pw[k - 1]) * (eff[k] - eff[k - 1]) / (pw[k] - pw[k - 1])
}
log_pp <- function(ps, pp, mult, t0) logmsg(sprintf("power %-24s N=%2d x%.1f effect=%.4f power=%.3f [%.3f, %.3f]%s sing=%d (%.0fs)", ps, pp$N, mult, pp$effect, pp$power,
  pp$mc_ci95[1], pp$mc_ci95[2], if (!is.null(pp$power_size_adjusted)) sprintf(" size-adj=%.3f", pp$power_size_adjusted) else "", pp$n_singular,
  as.numeric(difftime(Sys.time(), t0, units = "secs"))))
power_sim <- list()
for (ps in names(power_specs)) {
  sp <- power_specs[[ps]]
  fit <- FITS[[sp$model]]
  re_final <- if (sp$glmm) comp$all_items$random_terms_final else models[[sp$model]]$random_terms_final
  run_pt <- function(N, mult, nsim, seed, crit = NULL) {
    t0 <- Sys.time()
    pp <- power_point(fit, sp$data, sp$dv, re_final, sp$glmm, N, mult * sp$sesoi, seed_base = seed, nsim = nsim, crit = crit, ddf = sp$ddf %||% "Satterthwaite")
    pp$sesoi_multiple <- mult; log_pp(ps, pp, mult, t0); pp
  }
  # N = 18 curve; the null point (a:l = 0) gives the Type I error and, for comprehension, the size-adjusted critical value
  null18 <- run_pt(N_ACH, 0, N_SIM18, seed_new(ps, N_ACH, 0))
  crit18 <- if (sp$glmm) unname(quantile(attr(null18, "stats"), 0.95, type = 6)) else NULL
  if (sp$glmm) { null18$critical_value <- crit18; null18$power_size_adjusted <- mean(attr(null18, "stats") > crit18) }
  curve18 <- list(null18)
  for (mult in setdiff(MULT18, 0)) curve18[[length(curve18) + 1]] <- run_pt(N_ACH, mult, N_SIM18,
      if (mult %in% POWER_MULT) seed_v2(ps, N_ACH, mult) else seed_new(ps, N_ACH, mult), crit18)
  pw18 <- vapply(curve18, function(p) if (sp$glmm) p$power_size_adjusted else p$power, 0)
  eff18 <- vapply(curve18, `[[`, 0, "effect")
  mde80 <- mde_interp(eff18, pw18)
  # projection N = 24-48 (planning a future study only)
  proj <- list(); nulls <- list()
  for (N in setdiff(POWER_N, N_ACH)) {
    critN <- NULL
    if (sp$glmm) {
      nl <- run_pt(N, 0, N_SIM, seed_new(ps, N, 0))
      critN <- unname(quantile(attr(nl, "stats"), 0.95, type = 6)); nl$critical_value <- critN
      nl$power_size_adjusted <- mean(attr(nl, "stats") > critN); attr(nl, "stats") <- NULL
      nulls[[length(nulls) + 1]] <- nl
    }
    for (mult in POWER_MULT) { pp <- run_pt(N, mult, N_SIM, seed_v2(ps, N, mult), critN); attr(pp, "stats") <- NULL; proj[[length(proj) + 1]] <- pp }
  }
  curve18 <- lapply(curve18, function(p) { attr(p, "stats") <- NULL; p })
  vc <- as.data.frame(VarCorr(fit))
  vclip <- vc$vcov[vc$grp == "clip"]; vclip <- if (length(vclip)) vclip else 0
  vitem <- vc$vcov[vc$grp == "item"]; vitem <- if (length(vitem)) vitem else 0
  floor_se <- if (sp$glmm) sqrt(2 * vclip + vitem) else sqrt(2 * vclip)
  df_lim <- 4  # 8 clips - 4 cell means
  power_sim[[ps]] <- list(
    generating_model = if (sp$glmm) comp$all_items$formula_final else models[[sp$model]]$formula_final,
    test = if (sp$glmm) "likelihood-ratio test of a:l (glmer Laplace); SIZE-ADJUSTED: the critical value is the 95th percentile of the LRT under a:l = 0 simulated at the same N (the nominal chi-square(1) test is anticonservative with 8 clips)" else sprintf("%s t-test of a:l (lmerTest), REML, alpha .05%s", sp$ddf %||% "Satterthwaite", if (identical(sp$ddf, "Kenward-Roger")) " (the model's primary df method: clip variance estimated at 0)" else ""),
    sesoi = sp$sesoi, unit = sp$unit,
    n18_curve = list(N = N_ACH, n_sims = N_SIM18, points = curve18, power_used = pw18, mde80 = mde80,
                     mde80_sesoi_multiple = mde80 / sp$sesoi,
                     mde80_note = if (is.na(mde80)) sprintf("80%% power not reached at <= %.0f x SESOI", max(MULT18)) else "linear interpolation between simulated effect sizes",
                     type1_nominal = null18$power, type1_nominal_ci = null18$mc_ci95),
    projection_future_study = list(label = sprintf("projection for planning a future study (N = %s), not a property of this study", paste(POWER_N[-1], collapse = ", ")), n_sims = N_SIM, points = proj, null_points = nulls),
    caveats = c(paste(sprintf("Participants for N > %d", N_ACH), "recycle the observed participants' design rows under new IDs; exact counterbalancing is not preserved (order is not modelled, so this does not affect the simulated test)."),
                paste0(sprintf("Power is conditional on the variance estimates of the simplified N = %d models", N_ACH), " (slopes dropped for zero variance are set to 0) and may therefore be optimistic."),
                "Singular fits inside the simulation are kept and counted (n_singular per point)."),
    clip_floor = list(
      se_floor = floor_se, limiting_df = df_lim,
      mde80_floor_t = (qt(.975, df_lim) + qt(.8, df_lim)) * floor_se,
      mde80_floor_normal = (qnorm(.975) + qnorm(.8)) * floor_se,
      formula = if (sp$glmm) "Var(a:l) >= 2*var_clip + var_item (2 clips and 4 items per cell; latent logit scale)" else "Var(a:l) >= 2*var_clip (2 clips per cell, each cell mean carries var_clip/2)",
      note = "With 2 clips per cell, the clip (and item) variance sets a floor on the SE of a:l that adding participants cannot remove. Primary: t multiplier at the limiting df of about 4 (8 clips - 4 cells), t(.975, 4) + t(.80, 4); the normal version is a lower bound. var_clip from 8 clips is itself very uncertain."))
}
power_sim$rt_log_probe$clip_floor$mde80_floor_t_percent <- pct(power_sim$rt_log_probe$clip_floor$mde80_floor_t)
power_sim$rt_log_probe$clip_floor$mde80_floor_normal_percent <- pct(power_sim$rt_log_probe$clip_floor$mde80_floor_normal)
if (!is.na(power_sim$rt_log_probe$n18_curve$mde80)) power_sim$rt_log_probe$n18_curve$mde80_percent <- pct(power_sim$rt_log_probe$n18_curve$mde80)

# G2 (v3.1): TLX results that assume clip variance = 0 overstate precision when the
# clip variance is estimated at the boundary. Scenarios: 0 (as estimated), 0.0196
# (N = 18 estimate) and 0.061 (approximate REML-profile 95% upper limit at N = 28,
# review agent 22). Analytic SE = sqrt(SE0^2 + 2 * var_clip) (2 clips per cell;
# agent 24 confirmed against an lme4 fit with the clip variance fixed: 0.2767 vs
# 0.2772); df = 4 (design). Power: simulation, KR test, at the achieved N.
tlx_clip_scenarios <- NULL
if (isTRUE(models$tlx$singular) && "(1|clip)" %in% models$tlx$random_terms_zero_but_kept) {
  t0 <- models$tlx$terms$`a:l`; se0 <- t0$se; b0 <- t0$b
  fit_t <- FITS$tlx; vp <- as.data.frame(VarCorr(fit_t)); sd_part <- sqrt(vp$vcov[vp$grp == "participant" & vp$var1 == "(Intercept)"][1]); sig_t <- sigma(fit_t)
  N_SCEN <- if (QUICK) 6L else 200L
  scen_power <- function(vclip, mult, seed) {
    des <- clips[, c("participant", "clip", "a", "l")]; des$participant <- factor(des$participant); des$clip <- factor(des$clip)
    beta <- fixef(fit_t); beta["a:l"] <- mult * SESOI$tlx
    r <- mclapply(seq_len(N_SCEN), function(i) {
      set.seed(seed + i)
      up <- rnorm(nlevels(des$participant), 0, sd_part)[as.integer(des$participant)]
      uc <- rnorm(nlevels(des$clip), 0, sqrt(vclip))[as.integer(des$clip)]
      y <- beta["(Intercept)"] + beta["a"] * des$a + beta["l"] * des$l + beta["a:l"] * des$a * des$l + up + uc + rnorm(nrow(des), 0, sig_t)
      d2 <- des; d2$y <- y
      tryCatch(suppressMessages(suppressWarnings({
        f <- lmerTest::lmer(y ~ a * l + (1|participant) + (1|clip), d2, REML = TRUE, control = lmerControl(optimizer = "bobyqa", calc.derivs = FALSE))
        c(kr = coef(summary(f, ddf = "Kenward-Roger"))["a:l", "Pr(>|t|)"], satt = coef(summary(f, ddf = "Satterthwaite"))["a:l", "Pr(>|t|)"], sing = isSingular(f) + 0)
      })), error = function(e) c(kr = NA, satt = NA, sing = NA))
    }, mc.cores = N_CORES)
    M <- do.call(rbind, r); ok <- !is.na(M[, "kr"]); k <- sum(M[ok, "kr"] < .05); ks <- sum(M[ok, "satt"] < .05)
    list(sesoi_multiple = mult, effect = mult * SESOI$tlx, n_sims = N_SCEN, n_ok = sum(ok), power_kr = k / sum(ok), mc_ci95_kr = as.numeric(binom.test(k, sum(ok))$conf.int),
         power_satterthwaite = ks / sum(ok), n_singular = sum(M[ok, "sing"]))
  }
  tlx_clip_scenarios <- list(note = "TLX a:l under alternative clip variances (the estimate of 0 is at the boundary; with 8 clips the data are consistent with clip variances up to about 0.06). Analytic: SE = sqrt(SE0^2 + 2 var_clip), df = 4 (design df); floor MDE80 = (t(.975,4) + t(.80,4)) sqrt(2 var_clip). Power: simulated at the achieved N with participant SD and residual SD as estimated, Kenward-Roger test (Satterthwaite shown for comparison).",
                             scenarios = list())
  for (sc in list(list("estimated (0)", 0), list("N = 18 estimate", 0.0196), list("approx. REML 95% upper limit (agent 22)", 0.061))) {
    v <- sc[[2]]; se <- sqrt(se0^2 + 2 * v)
    tt <- tost(b0, se, 4, SESOI$tlx, "+/-0.5 TLX points", 2 * pt(abs(b0 / se), 4, lower.tail = FALSE))
    pw <- lapply(c(0, 1, 2, 3), function(m) scen_power(v, m, 7e7 + round(v * 1e4) * 1e3 + m * 1e5))
    for (pp in pw) logmsg(sprintf("TLX scenario var_clip=%.4f x%.0f: power KR %.3f (Satterthwaite %.3f), sing %d", v, pp$sesoi_multiple, pp$power_kr, pp$power_satterthwaite, pp$n_singular))
    tlx_clip_scenarios$scenarios[[length(tlx_clip_scenarios$scenarios) + 1]] <- list(
      label = sc[[1]], var_clip = v, se_al = se, df = 4, p_al = 2 * pt(abs(b0 / se), 4, lower.tail = FALSE),
      ci95 = b0 + c(-1, 1) * qt(.975, 4) * se, tost = tt[c("ci90", "p_tost", "conclusion")],
      floor_se = sqrt(2 * v), floor_mde80_t = (qt(.975, 4) + qt(.8, 4)) * sqrt(2 * v), power = pw)
  }
}

# Analytic paired-t table, kept only as the best case (clips treated as fixed)
analytic_power <- list(note = "BEST CASE: clips treated as fixed (by-participant paired t on the interaction contrast, two-sided alpha .05, power .80). Ignores clip variance, so it overstates sensitivity; the simulation above describes the analysis actually run. 'N for 80% power at the observed effect' (post-hoc power) is deliberately not reported (Lakens 2022; Kumle et al. 2021).")
for (key in c("rt_ms", "tlx", "comprehension")) {
  sdv <- contrasts[[key]]$interaction_signed$sd
  analytic_power[[key]] <- list(observed_sd = sdv, sensitivity = lapply(setNames(POWER_N, POWER_N), function(n) {
    dz <- power.t.test(n = n, sd = 1, sig.level = 0.05, power = 0.8, type = "one.sample", alternative = "two.sided", tol = 1e-12)$delta
    list(min_detectable_dz = dz, min_detectable_raw = dz * sdv)
  }))
}

# =============================================================================
# 11. Manipulation checks (C6)
# =============================================================================
wilcoxon_exact <- function(x, y, label_pos, label_neg) {
  d <- x - y
  nz_d <- d[d != 0]; n <- length(nz_d)
  r <- rank(abs(nz_d))                       # midranks for ties
  wp <- sum(r[nz_d > 0]); wm <- sum(r[nz_d < 0]); E <- sum(r) / 2
  if (n <= 22) {
    signs <- as.matrix(expand.grid(rep(list(c(0, 1)), n)))
    wdist <- as.vector(signs %*% r)
    p_exact <- mean(abs(wdist - E) >= abs(wp - E) - 1e-9); exact_method <- sprintf("exact: all 2^%d sign flips on midranks", n)
  } else {
    set.seed(4242); wdist <- replicate(2e5, sum(r[runif(n) < 0.5]))
    p_exact <- max(mean(abs(wdist - E) >= abs(wp - E) - 1e-9), 1 / (2e5 + 1)); exact_method <- "Monte Carlo (200,000 random sign flips) on midranks; if no flip was as extreme, p is reported as the bound 1/200,001"
  }
  tt <- table(abs(nz_d))
  v <- n * (n + 1) * (2 * n + 1) / 24 - sum(tt^3 - tt) / 48
  z <- (min(wp, wm) - n * (n + 1) / 4) / sqrt(v)
  st <- binom.test(sum(nz_d > 0), n)
  list(n_pairs = length(d), n_nonzero = n, n_zero_dropped = sum(d == 0),
       counts = setNames(list(sum(d > 0), sum(d == 0), sum(d < 0)), c(label_pos, "equal", label_neg)),
       W_plus = wp, W_minus = wm, statistic_min = min(wp, wm),
       p_exact = p_exact, p_exact_method = exact_method,
       rank_biserial_r = (wp - wm) / (wp + wm),
       p_normal_approx = 2 * pnorm(-abs(z)), z_approx = z,
       p_normal_approx_label = "approximate: normal approximation, tie-corrected variance, no continuity correction (scipy default here)",
       sign_test = list(k = sum(nz_d > 0), n = n, p = st$p.value),
       zero_method = "zero differences dropped (Wilcoxon's method)")
}
po <- post_l[match(usable_ids, vapply(post_l, `[[`, "", "session_id"))]
gh <- vapply(po, function(p) nz(p$accent_exposure$ghanaian, NA_character_), "")
fr <- vapply(po, function(p) nz(p$accent_exposure$french, NA_character_), "")
cg <- vapply(po, function(p) as.numeric(p$accent_ratings$Familiar$comprehensibility), 0)
cf <- vapply(po, function(p) as.numeric(p$accent_ratings$Unfamiliar$comprehensibility), 0)
ag <- vapply(po, function(p) as.numeric(p$accent_ratings$Familiar$accentedness), 0)
af_ <- vapply(po, function(p) as.numeric(p$accent_ratings$Unfamiliar$accentedness), 0)
gh_rank <- match(gh, EXPOSURE_LEVELS) - 1; fr_rank <- match(fr, EXPOSURE_LEVELS) - 1
awareness <- vapply(po, function(p) gsub("\\s+", " ", trimws(nz(p$awareness_probe, ""))), "")
descr <- function(x) list(mean = mean(x), sd = sd(x), median = median(x), iqr = unname(quantile(x, c(.25, .75))))
manipulation <- list(
  primary_checks = c("comprehensibility", "exposure"), secondary_checks = c("accentedness"),
  scale_direction = "ratings 1-9: higher = harder to understand / more strongly accented",
  exposure_ghanaian = counts(gh), exposure_french = counts(fr),
  exposure_test = wilcoxon_exact(gh_rank, fr_rank, "ghanaian_more_exposure", "french_more_exposure"),
  comprehensibility = c(list(ghanaian = descr(cg), french = descr(cf)),
                        list(test = wilcoxon_exact(cf, cg, "french_harder", "ghanaian_harder"))),
  accentedness = c(list(ghanaian = descr(ag), french = descr(af_)),
                   list(test = wilcoxon_exact(af_, ag, "french_more_accented", "ghanaian_more_accented"))),
  exposure_mismatch_participants = EXPOSURE_MISMATCH,
  lipsync_noticed = counts(vapply(po, function(p) nz(p$lip_sync_noticed, NA_character_), "")),
  awareness_mentions_lipsync = sum(grepl("lip|sync|mouth", tolower(awareness))),
  awareness_mentions_accent = sum(grepl("accent", tolower(awareness))),
  awareness_answers = awareness)

# =============================================================================
# 12. Figures (C7 labels)
# =============================================================================
logmsg("--- figures ---")
COL <- c(Familiar = "#7a7a7a", Unfamiliar = "#1f5fa8")
NAME <- c(Familiar = "Ghanaian (familiar)", Unfamiliar = "French (unfamiliar)")
interaction_panel <- function(desc, ylab, title, scale = 1) {
  ys <- sapply(c("Familiar", "Unfamiliar"), function(a) sapply(c("Synchronised", "Degraded"), function(l) desc[[paste(a, l, sep = "|")]]$mean * scale))
  es <- sapply(c("Familiar", "Unfamiliar"), function(a) sapply(c("Synchronised", "Degraded"), function(l) desc[[paste(a, l, sep = "|")]]$se * scale))
  yl <- range(c(ys - es, ys + es)); yl <- yl + c(-0.08, 0.08) * diff(yl)
  plot(NA, xlim = c(-0.4, 1.4), ylim = yl, xaxt = "n", xlab = "Lip-sync", ylab = ylab, bty = "l", las = 1)
  axis(1, at = 0:1, labels = c("Synchronised", "Degraded"))
  for (j in 1:2) {
    a <- c("Familiar", "Unfamiliar")[j]; off <- c(-0.04, 0.04)[j]
    lines(0:1 + off, ys[, a], col = COL[a], lwd = 2, type = "b", pch = 19)
    arrows(0:1 + off, ys[, a] - es[, a], 0:1 + off, ys[, a] + es[, a], angle = 90, code = 3, length = 0.04, col = COL[a])
  }
  title(title, adj = 0, cex.main = 1)
}
png(file.path(FIG, "fig_condition_means.png"), width = 14, height = 4.4, units = "in", res = 200)
par(mfrow = c(1, 4), mar = c(4.2, 4.6, 2.6, 1), oma = c(2.2, 0, 0, 0))
interaction_panel(descriptives$rt_mean_ms, "Mean RT of DRT hits (ms)", "A. Detection-response task")
legend("topleft", legend = NAME, col = COL, lwd = 2, pch = 19, bty = "n", cex = 0.9)
interaction_panel(descriptives$tlx, "Raw NASA-TLX (1-7)", "B. Subjective workload")
interaction_panel(descriptives$comprehension, "% correct", "C. Comprehension: all items (primary)", 100)
interaction_panel(descriptives$comprehension_screened, "% correct", if (length(below_chance)) "D. Comprehension: screened (sensitivity)" else "D. Screened = all items (no item < 25%)", 100)
mtext(sprintf("Points: mean of participant means per cell. Error bars: +/-1 SE across participants (N = %d). D %s. Inference: mixed models in results_v3.md.", analysed$participants, if (length(below_chance)) paste("drops", paste(below_chance, collapse = ", ")) else "drops nothing: no item is below 25%"), side = 1, outer = TRUE, line = 0.8, cex = 0.8)
invisible(dev.off())

png(file.path(FIG, "fig_interaction_per_participant.png"), width = 13, height = 3.6, units = "in", res = 200)
par(mfrow = c(1, 3), mar = c(5.2, 1, 2.6, 1), oma = c(1.6, 0, 0, 0))
set.seed(1)
for (spec in list(list("rt_ms", "ms", 1, "A. Reaction time (median, ms)"), list("tlx", "TLX points", 1, "B. Workload"),
                  list("comprehension", "percentage points", 100, "C. Comprehension: all items"))) {
  v <- unlist(contrasts[[spec[[1]]]]$per_participant_interaction) * spec[[3]]
  tk <- pretty(c(-max(abs(v)), max(abs(v)))); lim <- max(abs(tk))
  plot(v, runif(length(v), -0.15, 0.15), xlim = c(-lim, lim), ylim = c(-0.3, 0.3), yaxt = "n", xaxt = "n", bty = "n", pch = 19, col = adjustcolor("#1f5fa8", 0.8),
       xlab = paste0("Interaction contrast (", spec[[2]], ")\nright = hypothesised direction"), ylab = "")
  axis(1, at = seq(-lim, lim, by = diff(tk)[1]))
  abline(v = 0, lty = 2, col = "#999999"); abline(v = mean(v), lwd = 2)
  title(spec[[4]], adj = 0, cex.main = 1)
}
mtext("One point per participant (vertical jitter only). Black line: mean. Descriptive: clips/items treated as fixed.", side = 1, outer = TRUE, line = 0.3, cex = 0.75)
invisible(dev.off())

png(file.path(FIG, "fig_item_accuracy.png"), width = 7.5, height = 4.6, units = "in", res = 200)
par(mar = c(4.5, 9, 1.5, 1))
it <- item_tab[order(item_tab$accuracy), ]
yy <- seq_len(nrow(it))
cols <- ifelse(it$item %in% c(lowest_item, FLAGGED_ITEM_N18, ALT_SCREEN_F3), "#b26b00", "#1f5fa8")
plot(100 * it$accuracy, yy, xlim = c(0, 100), ylim = c(0.5, nrow(it) + 0.5), pch = 19, col = cols, yaxt = "n", ylab = "", xlab = "% correct (95% exact binomial CI)", bty = "l")
segments(100 * it$ci_low, yy, 100 * it$ci_high, yy, col = cols)
axis(2, at = yy, labels = sprintf("%s (n=%d)", it$item, it$n), las = 1, cex.axis = 0.75)
abline(v = 25, lty = 2, col = "#999999"); text(26, nrow(it) / 2, "chance (25%)", adj = 0, cex = 0.7, col = "#666666")
legend("topleft", inset = c(0.01, 0), legend = c("items examined in the screening sensitivity analyses", "other items"), col = c("#b26b00", "#1f5fa8"), pch = 19, bty = "n", cex = 0.7)
invisible(dev.off())

png(file.path(FIG, "fig_participant_flow.png"), width = 8, height = 4, units = "in", res = 200)
par(mar = c(5.5, 15, 1, 3))
lab <- vapply(funnel, function(f) f[[1]], ""); val <- vapply(funnel, function(f) f[[2]], 0)
drops <- c(0, -diff(val)); worst <- which.max(drops)
bp <- barplot(rev(val), horiz = TRUE, names.arg = rev(sub(" \\(operational.*", "*", lab)), las = 1, col = rev(ifelse(seq_along(val) == worst, "#b23b3b", "#1f5fa8")),
              xlab = "", cex.names = 0.8, xlim = c(0, max(val) * 1.12), border = NA)
text(rev(val) + 0.6, bp, rev(val), adj = 0, cex = 0.8)
mtext("Sessions", side = 1, line = 2.4, cex = 0.9)
legend("bottomright", inset = c(0, 0.02), legend = "largest drop between consecutive stages", fill = "#b23b3b", border = NA, bty = "n", cex = 0.7)
mtext("* operational definition: selected a headphone type", side = 1, line = 4.2, adj = 1, cex = 0.65)
invisible(dev.off())

png(file.path(FIG, "fig_power_simulation.png"), width = 13, height = 8, units = "in", res = 200)
par(mfrow = c(2, 3), mar = c(4.5, 4.5, 2.6, 1), oma = c(3.6, 1, 0, 1))
pcol <- c("#9ecae1", "#3182bd", "#08519c")
ttl <- c(rt_log_probe = "DRT log RT (probe level)", tlx = "NASA-TLX (KR test; clip var. 0 = best case)", comprehension_all_items = "Comprehension: all items (size-adjusted LRT)")
for (ps in names(power_sim)) {
  cv <- power_sim[[ps]]$n18_curve; sp <- power_specs[[ps]]
  x <- vapply(cv$points, `[[`, 0, "sesoi_multiple"); y <- cv$power_used
  lo <- vapply(cv$points, function(p) if (sp$glmm) p$mc_ci95_size_adjusted[1] %||% NA else p$mc_ci95[1], 0)
  hi <- vapply(cv$points, function(p) if (sp$glmm) p$mc_ci95_size_adjusted[2] %||% NA else p$mc_ci95[2], 0)
  plot(x, y, type = "b", pch = 19, lwd = 2, col = "#08519c", ylim = c(0, 1), xlab = sprintf("a:l effect (multiples of SESOI = %s %s)", formatC(sp$sesoi, format = "g", digits = 3), sp$unit),
       ylab = "Power (alpha = .05)", bty = "l", las = 1)
  ok <- !is.na(lo); arrows(x[ok], lo[ok], x[ok], hi[ok], angle = 90, code = 3, length = 0.03, col = "#08519c")
  abline(h = c(0.05, 0.8), lty = c(3, 2), col = "#999999")
  title(paste0(LETTERS[match(ps, names(power_sim))], ". ", ttl[ps], ": N = ", N_ACH), adj = 0, cex.main = 1)
}
for (ps in names(power_sim)) {
  pts <- power_sim[[ps]]$projection_future_study$points; sp <- power_specs[[ps]]
  n18 <- Filter(function(p) p$sesoi_multiple %in% POWER_MULT, power_sim[[ps]]$n18_curve$points)
  plot(NA, xlim = range(POWER_N), ylim = c(0, 1), xlab = "Participants (N)", ylab = "Power for a:l", bty = "l", las = 1, xaxt = "n")
  axis(1, at = POWER_N); abline(h = 0.8, lty = 2, col = "#999999")
  for (j in seq_along(POWER_MULT)) {
    sel <- c(Filter(function(p) p$sesoi_multiple == POWER_MULT[j], n18), Filter(function(p) p$sesoi_multiple == POWER_MULT[j], pts))
    xx <- vapply(sel, `[[`, 0, "N"); yy <- vapply(sel, function(p) if (sp$glmm) p$power_size_adjusted else p$power, 0)
    lines(xx, yy, type = "b", pch = 19, col = pcol[j], lwd = 2)
  }
  legend("bottomright", legend = sprintf("%.1f x SESOI", POWER_MULT), col = pcol, lwd = 2, pch = 19, bty = "n", cex = 0.8, bg = "white")
  title(paste0(LETTERS[3 + match(ps, names(power_sim))], ". Projection for planning a future study"), adj = 0, cex.main = 1)
}
pw_cap <- strwrap(sprintf("Simulated from the fitted N = %d models (top: %d simulations per point, bars = 95%% Monte Carlo CI; bottom: %d per point for N > %d). New random effects each simulation for terms with non-zero variance (TLX: clip variance estimated 0, best case). Dotted line: alpha; dashed: 80%%. SESOIs set after data collection.", N_ACH, N_SIM18, N_SIM, N_ACH), width = 170)
mtext(pw_cap, side = 1, outer = TRUE, line = seq_along(pw_cap) - 0.2, cex = 0.72)
invisible(dev.off())
# =============================================================================
# 13. Assemble results_v3.json
# =============================================================================
runtime_min <- as.numeric(difftime(Sys.time(), t_start, units = "mins"))
pkg_v <- function(p) as.character(packageVersion(p))
R2 <- list(
  meta = list(
    generated = format(Sys.time(), "%Y-%m-%d %H:%M %Z"), source = SRC, script = "analysis/run_analysis_v3.R",
    corrections_spec = "analysis/review/CORRECTIONS.md (C1-C8)",
    R = R.version.string, packages = list(lme4 = pkg_v("lme4"), lmerTest = pkg_v("lmerTest"), pbkrtest = pkg_v("pbkrtest"), emmeans = pkg_v("emmeans"), jsonlite = pkg_v("jsonlite")),
    seed = 20261123, rng = "L'Ecuyer-CMRG", cores = N_CORES, quick_test_mode = QUICK,
    version = "v2.1 (FIXES_v2_1.md F1-F9 applied)",
    n_bootstrap = N_BOOT, n_sim_per_power_point_projection = N_SIM, n_sim_per_power_point_n18 = N_SIM18,
    allfit_optimizers_available = names(FITS$rt_log_probe@optinfo) %||% NA,
    singular_tolerance = TOL_SING, runtime_min = NA_real_),
  funnel = funnel, headphone_screen = headphone, participants_excluded = participants_excluded,
  clips = clips_info, sample = sample_desc, self_report = self_report, analysed = analysed,
  data_check_vs_v1_csv = csv_check, tlx_rounding = tlx_round,
  item_analysis = lapply(seq_len(nrow(item_tab)), function(i) as.list(item_tab[i, ])),
  items_below_chance = below_chance, lowest_accuracy_item = lowest_item, lowest_item_wording = lowest_item_wording,
  item_answer_distributions = item_answer_distributions, item_answer_distributions_all_items = item_answer_distributions_all_items,
  descriptives = descriptives, overall = overall,
  models = models, simple_effects = simple, comprehension = comp,
  contrasts = contrasts, contrasts_by_headphones = contrasts_by_headphones,
  comprehension_notes = comp_notes, random_effects_sensitivity_matuschek = matuschek_sens, tlx_clip_variance_scenarios = tlx_clip_scenarios,
  equivalence = equivalence, bayes_factors_bic = bayes_factors,
  power = list(simulation = power_sim, analytic_best_case_clips_fixed = analytic_power,
               dropped = "N for 80% power at the observed effect (post-hoc power) is not reported (C5)."),
  manipulation = manipulation,
  sesoi = c(SESOI, list(note = "set after data collection by the analyst; each value to be justified by the researcher; TOST and power anchored on them are descriptive")),
  log = LOG)
R2$meta$allfit_optimizers_available <- unique(unlist(lapply(models$rt_log_probe$allfit_iterations, function(x) x$optimizers$optimizer)))
strip_attr <- function(x) { if (is.list(x)) { a <- attributes(x); x <- lapply(x, strip_attr); if (!is.null(a$names)) names(x) <- a$names }; x }
R2 <- strip_attr(R2)
write_results <- function() {
  R2$meta$runtime_min <<- as.numeric(difftime(Sys.time(), t_start, units = "mins"))
  write_json(R2, file.path(OUT, "results_v3.json"), auto_unbox = TRUE, pretty = TRUE, digits = NA, na = "null", null = "null")
}
write_results()

# =============================================================================
# 14. results_v3.md
# =============================================================================
num <- function(x) {
  if (is.null(x) || length(x) == 0) return("NA")
  vapply(x, function(v) if (is.na(v)) "NA" else { d <- if (abs(v) < 1) 4 else if (abs(v) < 100) 3 else 2; formatC(v, format = "f", digits = d) }, "")
}
term_line <- function(nm, t) {
  if (!is.null(t$df)) {
    s <- sprintf("b = %s, SE = %s, t(%.2f) = %.2f, p %s, 95%% CI [%s, %s]", num(t$b), num(t$se), t$df, t$t, fmt_p(t$p), num(t$ci[1]), num(t$ci[2]))
    if (!is.null(t$percent)) s <- paste0(s, sprintf("; = %+.2f%% [%+.2f%%, %+.2f%%]", t$percent, t$percent_ci[1], t$percent_ci[2]))
    if (!is.null(t$kenward_roger)) { k <- t$kenward_roger; s <- paste0(s, sprintf("; Kenward-Roger: SE = %s, t(%.2f) = %.2f, p %s, CI [%s, %s]", num(k$se), k$df, k$t, fmt_p(k$p), num(k$ci[1]), num(k$ci[2]))) }
  } else {
    s <- sprintf("b = %s, SE = %s, z = %.2f, p %s, 95%% CI [%s, %s], OR = %.2f [%.2f, %.2f]", num(t$b), num(t$se), t$z, fmt_p(t$p), num(t$ci[1]), num(t$ci[2]), t$odds_ratio, t$or_ci[1], t$or_ci[2])
  }
  sprintf("- **%s**: %s", nm, s)
}
model_block <- function(key, m) {
  L <- c(sprintf("#### %s", key), if (!is.null(m$label)) sprintf("*%s*", m$label), "",
         sprintf("- Final formula: `%s`  (n = %d; groups: %s)", m$formula_final, m$n_obs, paste(names(m$n_groups), unlist(m$n_groups), sep = " = ", collapse = ", ")),
         sprintf("- Start formula: `%s`", m$formula_start),
         sprintf("- Random terms dropped: %s", if (length(m$random_terms_dropped)) paste(vapply(m$random_terms_dropped, function(d) paste0("`", d$term, "`"), ""), collapse = ", ") else "none"),
         if (length(m$random_terms_dropped)) sprintf("  - reason: %s", m$random_terms_dropped[[1]]$reason),
         sprintf("- Estimation: %s, %s; optimizer (best of allFit): %s; %s = %.3f (spread across converged optimizers %.2g)", m$family, m$estimation, m$optimizer, m$criterion_name, m$criterion, m$criterion_spread_across_optimizers),
         if (!is.null(m$lme4_deviance_glmm)) sprintf("- lme4 deviance() (conditional deviance, not -2 logLik): %.3f", m$lme4_deviance_glmm),
         sprintf("- Inference: %s", m$df_method),
         if (!is.null(m$primary_df_method) && m$primary_df_method == "Kenward-Roger") sprintf("- **Primary df method: Kenward-Roger** (%s)", m$primary_df_reason),
         sprintf("- Singular: %s%s", m$singular, if (length(m$random_terms_zero_but_kept)) paste0(" (zero-variance term kept because design-required: ", paste(m$random_terms_zero_but_kept, collapse = ", "), ")") else ""),
         sprintf("- Convergence messages: %s", if (length(m$convergence_messages)) paste(m$convergence_messages, collapse = " | ") else "none"),
         sprintf("- Warnings/messages captured: %s", if (length(m$warnings_and_messages)) paste(unique(gsub("\n", " ", m$warnings_and_messages)), collapse = " | ") else "none"))
  for (nm in names(m$terms)) L <- c(L, term_line(nm, m$terms[[nm]]))
  L <- c(L, paste0("- Variances: ", paste(vapply(m$variances, function(v) sprintf("%s %s = %s", v$group, v$term, num(v$variance)), ""), collapse = "; ")), "")
  L
}
se_line <- function(nm, s, pctx = FALSE) {
  if (is.null(s) || !is.null(s$error)) return(sprintf("- %s: not available", nm))
  sprintf("- %s: %s, SE = %s, %s = %.2f%s, p %s, 95%% CI [%s, %s]%s", nm, num(s$estimate), num(s$se),
          if (is.finite(s$df)) "t" else "z", s$stat, if (is.finite(s$df)) sprintf(" (df = %.2f)", s$df) else "", fmt_p(s$p), num(s$ci[1]), num(s$ci[2]),
          if (pctx && !is.null(s$percent)) sprintf(" (= %+.2f%% [%+.2f%%, %+.2f%%])", s$percent, s$percent_ci[1], s$percent_ci[2]) else "")
}
ct_line <- function(nm, x) sprintf("- %s: mean %s (SD %s), t(%d) = %.2f, p %s, dz = %.2f, 95%% CI [%s, %s]", nm, num(x$mean), num(x$sd), as.integer(x$df), x$t, fmt_p(x$p), x$dz, num(x$ci[1]), num(x$ci[2]))
desc_table <- function() {
  L <- c("| Outcome | Familiar+Sync | Familiar+Degraded | Unfamiliar+Sync | Unfamiliar+Degraded |", "|---|---|---|---|---|")
  for (k in c("rt_mean_ms", "rt_median_ms", "hit_rate", "hit_rate_iso", "tlx", "comprehension", "comprehension_screened")) {
    d <- descriptives[[k]]
    L <- c(L, sprintf("| %s | %s | %s | %s | %s |", k,
                      sprintf("%s (%s)", num(d[["Familiar|Synchronised"]]$mean), num(d[["Familiar|Synchronised"]]$se)),
                      sprintf("%s (%s)", num(d[["Familiar|Degraded"]]$mean), num(d[["Familiar|Degraded"]]$se)),
                      sprintf("%s (%s)", num(d[["Unfamiliar|Synchronised"]]$mean), num(d[["Unfamiliar|Synchronised"]]$se)),
                      sprintf("%s (%s)", num(d[["Unfamiliar|Degraded"]]$mean), num(d[["Unfamiliar|Degraded"]]$se))))
  }
  L
}
headline_row <- function(lab, m, term, pctx = FALSE) {
  t <- gt(m, term)
  if (is.null(t)) return(NULL)
  if (identical(m$primary_df_method, "Kenward-Roger")) lab <- paste0(lab, " [Kenward-Roger]")
  if (!is.null(t$df)) sprintf("| %s | %s | %s | %s | t(%.1f) = %.2f | %s | [%s, %s]%s |", lab, term, num(t$b), num(t$se), t$df, t$t, fmt_p(t$p), num(t$ci[1]), num(t$ci[2]),
                             if (pctx) sprintf(" = %+.1f%% [%+.1f, %+.1f]", t$percent, t$percent_ci[1], t$percent_ci[2]) else "")
  else sprintf("| %s | %s | %s | %s | z = %.2f | %s | [%s, %s] (OR %.2f) |", lab, term, num(t$b), num(t$se), t$z, fmt_p(t$p), num(t$ci[1]), num(t$ci[2]), t$odds_ratio)
}

md <- c("# Analysis results (v3.2: v2.1 methods on the larger sample, N set from the data, plus review fixes G1-G4 in analysis/review/v3/FIXES_v3_1.md)", "",
  sprintf("Generated %s from `%s` by `analysis/run_analysis_v3.R` (%s; lme4 %s, lmerTest %s, pbkrtest %s, emmeans %s). Seed %d. Corrections: `analysis/review/CORRECTIONS.md` C1-C8 and `analysis/review/FIXES_v2_1.md` F1-F9.",
          R2$meta$generated, SRC, R.version.string, pkg_v("lme4"), pkg_v("lmerTest"), pkg_v("pbkrtest"), pkg_v("emmeans"), 20261123),
  if (QUICK) "\n**QUICK TEST MODE: simulation counts reduced; do not use these numbers.**\n" else "",
  "Conventions: a = accent (+0.5 Unfamiliar/French, -0.5 Familiar/Ghanaian); l = lip-sync (+0.5 Degraded, -0.5 Synchronised); a:l = lip-sync cost(Unfamiliar) - lip-sync cost(Familiar). LMM p-values and CIs use Satterthwaite df (lmerTest), with Kenward-Roger as a check for clip-level models; where the by-clip variance is estimated at exactly 0, Satterthwaite df revert to the residual df, so Kenward-Roger is primary for that model (marked '[Kenward-Roger]' and 'Primary df method'). Every mixed model was refitted with `allFit` using the 5 optimizers available here (bobyqa, Nelder_Mead, nlminbwrap, nloptwrap NLOPT_LN_NELDERMEAD, nloptwrap NLOPT_LN_BOBYQA; optimx and dfoptim were not installed, so optimx L-BFGS-B and nmkbw were not run) and the best criterion is reported. Random effects: start from the maximal structure justified by the design (Barr et al. 2013) and remove, in one step, only terms whose variance is estimated at exactly zero, which leaves all estimates unchanged (GLMM FAQ; lme4 ?isSingular); this removed by-participant slopes and, where its variance was 0, (1|clip) in the comprehension models. Removed terms are listed per model; a Matuschek et al. (2017) backward selection is reported as a sensitivity analysis. p < .001 is printed instead of 0. Descriptive means are means of participant means.", "",
  "## Headline estimates", "",
  "| Outcome | Term | b | SE | test | p | 95% CI |", "|---|---|---|---|---|---|---|")
for (term in c("a", "l", "a:l")) md <- c(md, headline_row("DRT log RT (probe, primary)", models$rt_log_probe, term, TRUE))
for (term in c("a", "l", "a:l")) md <- c(md, headline_row("DRT mean RT, ms (clip)", models$rt_mean_clip, term))
for (term in c("a", "l", "a:l")) md <- c(md, headline_row("NASA-TLX (clip)", models$tlx, term))
md <- c(md, "", "Comprehension (binomial GLMM, Laplace). PRIMARY test = parametric bootstrap LRT (1,000 simulations); chi-square LRT and Wald z are secondary (GLMM FAQ: Wald < LRT < bootstrap; Bolker et al. 2009; lme4 ?pvalues).", "",
  "| Item set | Term | b (log-odds) | 95% Wald CI | p bootstrap (primary) | p LRT | p Wald z | singular bootstrap refits |", "|---|---|---|---|---|---|---|---|")
comp_lab <- c(all_items = "all items (PRIMARY)", screened = "screened (post hoc sensitivity)", drop_f3 = "without f3 items (sensitivity)", drop_all_three = "without all three (sensitivity)")
for (cs in names(comp)) for (term in c("a", "l", "a:l")) {
  x <- comp[[cs]]; t <- x$terms[[term]]; b <- x$bootstrap[[term]]
  md <- c(md, sprintf("| %s | %s | %s | [%s, %s] | %s | %s | %s | %d/%d |", comp_lab[cs], term, num(t$b), num(t$ci[1]), num(t$ci[2]), fmt_p(b$p_boot),
                      fmt_p(x$lrt[[term]]$p), fmt_p(t$p), b$n_singular_alt, b$n_ok))
}
md <- c(md, "", paste("-", comp_notes$significance), paste("-", comp_notes$interaction_sign))

md <- c(md, "", "## Participants and exclusions", "",
  paste0("- ", vapply(funnel, function(f) sprintf("%s: %d", f[[1]], f[[2]]), "")),
  sprintf("- Headphone screen: failed %d/%d (%.0f%%); %d scored <= 2/6 on the first attempt. First-attempt scores of those who failed (attempt == 1): %s.",
          headphone$failed, headphone$tested, 100 * headphone$fail_rate, headphone$`failed_at_or_below_chance(<=2)`,
          paste(sprintf("%s x%d", 0:6, unlist(headphone$failed_first_score_distribution))[unlist(headphone$failed_first_score_distribution) > 0], collapse = ", ")),
  sprintf("- Participants excluded (> %d excluded clips): %s", MAX_EXCLUDED_CLIPS, paste(vapply(participants_excluded, function(p) sprintf("%s (%d clips)", p$participant, p$excluded_clips), ""), collapse = ", ")),
  sprintf("- Clips: completed sessions %d (%d excluded); usable participants %d (%d excluded). Reasons among usable: %s.", clips_info$completed_sessions_clips, clips_info$completed_sessions_excluded,
          clips_info$usable_participants_clips, clips_info$usable_participants_excluded, paste(names(clips_info$exclusion_reasons_usable), unlist(clips_info$exclusion_reasons_usable), collapse = ", ")),
  if (length(clips_info$excluded_usable_no_drt_rows)) sprintf("- Technical: %d excluded clip(s) among usable participants have NO DRT rows at all (excluded by the frozen 'no resolved probes' rule); the video stalled repeatedly (stuck_recovery events): %s. Describe these as technical (playback) exclusions, not behavioural ones (review agent 21).",
    length(clips_info$excluded_usable_no_drt_rows), paste(vapply(clips_info$excluded_usable_no_drt_rows, function(e) sprintf("%s %s (%s)", e$participant, e$clip, e$stuck_recovery_events), ""), collapse = "; ")) else NULL,
  sprintf("- All %d clip exclusions among usable participants by cell%s: %s (%s).", clips_info$usable_participants_excluded, if (isTRUE(clips_info$excluded_usable_all_unfamiliar)) " (all were Unfamiliar-accent clips)" else "",
          paste(names(clips_info$excluded_usable_by_cell), unlist(clips_info$excluded_usable_by_cell), collapse = ", "),
          paste(vapply(clips_info$excluded_usable_list, function(e) sprintf("%s %s: %s", e$participant, e$clip, paste(e$reasons, collapse = "+")), ""), collapse = "; ")),
  sprintf("- Analysed: %d participants, %d clips, %d DRT hits, %d comprehension items.", analysed$participants, analysed$clips, analysed$probe_hits, analysed$items),
  sprintf("- Data check against the v1 (N = 18 snapshot) CSVs; FALSE is expected for a newer snapshot (clip keys %s, probe multiset %s, item multiset %s).", csv_check$clip_keys_identical, csv_check$probe_multiset_identical, csv_check$item_multiset_identical),
  sprintf("- Note (C7): %d kept clips of usable participants have `window_blur_count` > 0; %s", clips_info$kept_clips_with_window_blur_count_gt0, clips_info$note_window_blur),
  sprintf("- Note (C7): TLX `average_score` is stored rounded to 2 dp (max difference from the mean of the six subscales %.4f).", tlx_round$max_abs_diff_average_score_vs_mean_of_subscales),
  "", "## Sample", "", "```", toJSON(sample_desc, auto_unbox = TRUE, pretty = TRUE), "```",
  sprintf("Self-report (analysed clips): interrupted %s; volume changed %d.", paste(names(self_report$interrupted), unlist(self_report$interrupted), collapse = ", "), self_report$volume_changed),
  "", "## Descriptives (mean of participant means, SE across participants)", "", desc_table(), "",
  sprintf("Overall (mean of clip rates; mean of participant means: %.4f, ISO-style %.4f): hit rate (project rule, Premature = miss) %.4f; ISO 17488-style hit rate (Premature excluded from the denominator) %.4f; %d premature responses in analysed clips; false alarms per clip %.3f; median baseline RT %.1f ms. Scoring Premature as a miss is a deviation from ISO 17488 (more conservative). Under the ISO rule, %d of %d completed-session clips with DRT rows would fall below 0.50 vs %d under the project rule (%d decisions would differ; the frozen decisions are kept).",
          overall$hit_rate_participant_mean, overall$hit_rate_iso_participant_mean, overall$hit_rate, overall$hit_rate_iso, overall$premature_total, overall$false_alarms_per_clip, overall$baseline_rt_median,
          overall$iso_check_completed_clips$below_0.5_iso_rule, overall$iso_check_completed_clips$n_clips, overall$iso_check_completed_clips$below_0.5_project_rule, overall$iso_check_completed_clips$decisions_changed),
  "", "## Linear mixed models (DRT RT, NASA-TLX)", "",
  paste0("Probe-level log RT tests a multiplicative (ratio) effect (Lo & Andrews 2015); % = 100(exp(b) - 1), CI endpoints converted the same way. Clip-level mean and median RT (ms) are additive-scale checks. Kenward-Roger was not computed for the probe-level models (n = ", format(nrow(probes), big.mark = ","), ": pbkrtest needs dense n x n matrices; a test run at n = 5,238 did not finish in 10 min); it is reported for every clip-level model."), "")
for (k in names(models)) md <- c(md, model_block(k, models[[k]]))
md <- c(md, "### Simple effects (lip-sync cost within each accent; emmeans; Satterthwaite df, Kenward-Roger for models whose primary df method is Kenward-Roger)", "")
for (k in names(simple)) md <- c(md, sprintf("**%s**", k), se_line("lip cost, Familiar (Ghanaian)", simple[[k]]$lip_cost_familiar, TRUE), se_line("lip cost, Unfamiliar (French)", simple[[k]]$lip_cost_unfamiliar, TRUE), "")
md <- c(md, "Position effects are reported from the covariate models only (with a by-participant position slope):",
  sprintf("- RT: %s", term_line("pos_c", models$rt_log_probe_cov$terms$pos_c)),
  sprintf("- TLX: %s", term_line("pos_c", models$tlx_cov$terms$pos_c)), "",
  "### Random-effects sensitivity: Matuschek et al. (2017) backward selection (REML LRT, alpha = .20)", "")
for (k in names(matuschek_sens)) { x <- matuschek_sens[[k]]
  md <- c(md, sprintf("- %s: final `%s`; removed in order: %s. %s", k, x$final_formula,
                      paste(vapply(x$steps, function(st) { r <- st$removed; pr <- Filter(function(c) c$term == r, st$candidates); if (length(pr)) sprintf("%s (p = %.3f)", r, pr[[1]]$p) else r }, ""), collapse = ", "),
                      paste(vapply(names(x$terms), function(nm) sprintf("%s b = %s, p %s", nm, num(x$terms[[nm]]$b), fmt_p(x$terms[[nm]]$p)), ""), collapse = "; "))) }
md <- c(md, "")

md <- c(md, "## Comprehension", "", "### Item evidence", "",
  sprintf("Wording: %s. Do not call it faulty.", lowest_item_wording), "",
  "| Item | Cell | Correct / n | Accuracy | 95% exact CI | Binomial p vs .25 (two-sided) |", "|---|---|---|---|---|---|",
  sprintf("| %s | %s+%s | %d/%d | %.1f%% | [%.1f, %.1f] | %s |", item_tab$item, item_tab$accent, item_tab$lipsync, item_tab$correct, item_tab$n, 100 * item_tab$accuracy,
          100 * item_tab$ci_low, 100 * item_tab$ci_high, vapply(item_tab$p_vs_chance, fmt_p, "")), "",
  "Answer distributions (key first; chi-square vs uniform, approximate because expected counts < 5):", "")
for (it in names(item_answer_distributions)) for (pop in c("analysed_sample", "all_completed_sessions")) {
  x <- item_answer_distributions[[it]][[pop]]
  if (is.null(x)) next
  md <- c(md, sprintf("- %s, %s (n = %d): %s; chi2(%d) = %.2f, p %s", it, pop, x$n,
                      paste(vapply(x$counts, function(o) sprintf("%s%d", if (o$is_key) "KEY " else "", o$n), ""), collapse = " / "), as.integer(x$df), x$chisq_vs_uniform, fmt_p(x$p)))
}
md <- c(md, "", "### GLMMs (binomial, Laplace ML via glmer)", "",
  "All items = primary analysis. Item screens = labelled sensitivity analyses; the interaction depends on which clips/items are included (items are nested in clips, clips in cells).", "")
for (cs in names(comp)) {
  x <- comp[[cs]]
  md <- c(md, model_block(paste0("comp_", cs), x), sprintf("- Clip/item: %s", x$clip_term),
          sprintf("- LRT: a chi2(1) = %.2f, p %s; l chi2(1) = %.2f, p %s; a:l chi2(1) = %.2f, p %s", x$lrt$a$chisq, fmt_p(x$lrt$a$p), x$lrt$l$chisq, fmt_p(x$lrt$l$p), x$lrt$`a:l`$chisq, fmt_p(x$lrt$`a:l`$p)))
  if (!is.null(x$bootstrap)) for (nm in names(x$bootstrap)) {
    b <- x$bootstrap[[nm]]
    md <- c(md, sprintf("- Parametric bootstrap LRT for %s (PRIMARY): observed %.2f, p_boot %s (%d/%d sims OK, %d with warnings; singular refits: alternative %d, null %d; %.1f%% of the null LRT distribution above 3.84, mean %.2f)", nm, b$observed_lrt, fmt_p(b$p_boot), b$n_ok, b$nsim, b$n_with_warnings, b$n_singular_alt, b$n_singular_null, 100 * b$null_share_above_chisq_3.84, b$null_mean_lrt))
  }
  md <- c(md, se_line("simple effect, lip cost Familiar (log-odds)", x$simple_effects$lip_cost_familiar), se_line("simple effect, lip cost Unfamiliar (log-odds)", x$simple_effects$lip_cost_unfamiliar), "")
}
md <- c(md, "### By-participant paired t-tests (DESCRIPTIVE ONLY: items treated as fixed)", "", contrasts$note, "")
for (k in setdiff(names(contrasts), "note")) {
  x <- contrasts[[k]]
  md <- c(md, sprintf("**%s**", k), ct_line("accent", x$accent), ct_line("lip-sync", x$lipsync), ct_line("lip cost unfamiliar", x$lipcost_unfamiliar),
          ct_line("lip cost familiar", x$lipcost_familiar), ct_line("interaction (signed)", x$interaction_signed),
          sprintf("- supporting / tied / opposing the hypothesised interaction: %d / %d / %d of %d", x$n_supporting_interaction, x$n_tied, x$n_opposing, x$n), "")
}
md <- c(md, "Exploratory, by headphone type (interaction contrast, descriptive):")
for (hp in names(contrasts_by_headphones)) for (k in c("rt_ms", "tlx")) {
  x <- contrasts_by_headphones[[hp]][[k]]
  md <- c(md, sprintf("- %s (n = %d), %s: %s", hp, contrasts_by_headphones[[hp]]$n, k, sub("^- interaction: ", "", ct_line("interaction", x$interaction_signed))))
}

md <- c(md, "", "## Evidence for absence: equivalence tests and Bayes factors (C4)", "", equivalence$note, "",
  "| Outcome | SESOI (rationale: to be justified by the researcher) | estimate | 90% CI | p (NHST) | p (TOST) | smallest bound reachable with estimate 0 | conclusion |", "|---|---|---|---|---|---|---|---|")
for (k in setdiff(names(equivalence), "note")) {
  e <- equivalence[[k]]
  md <- c(md, sprintf("| %s | %s | %s | [%s, %s]%s | %s | %s | %s%s | %s |", k, e$sesoi_label, num(e$estimate), num(e$ci90[1]), num(e$ci90[2]),
                      if (!is.null(e$percent_ci90)) sprintf(" = [%+.1f%%, %+.1f%%]", e$percent_ci90[1], e$percent_ci90[2]) else "", fmt_p(e$p_nhst), fmt_p(e$p_tost),
                      num(e$smallest_bound_reachable_with_zero_estimate), if (!is.null(e$smallest_bound_reachable_percent)) sprintf(" (%.1f%%)", e$smallest_bound_reachable_percent) else "", e$conclusion))
}
md <- c(md, "", "Approximate BIC Bayes factors for a:l (secondary to the TOST and CIs). BF01 = sqrt(n) x exp(-chi2/2) for one parameter, chi2 = ML likelihood-ratio statistic; BF01 > 1 favours no interaction. The value depends on which n is used, so a range is given (observations = lme4 default; clips/items; participants). The unit-information prior is often too wide and makes the null look more plausible than it is (Wagenmakers 2007). No evidence labels are attached.", "")
for (k in setdiff(names(bayes_factors), "note")) { b <- bayes_factors[[k]]
  md <- c(md, sprintf("- %s: ML LRT chi2(1) = %.2f, p %s; BF01 %.2f to %.2f (%s)", k, b$lrt_chisq, fmt_p(b$lrt_p), b$BF01_range[1], b$BF01_range[2],
                      paste(sprintf("n = %s (%d): %.2f", names(b$n_used), as.integer(unlist(b$n_used)), unlist(b$BF01_by_n)), collapse = "; "))) }
md <- c(md, paste("-", bayes_factors$note))

md <- c(md, "", "## Sensitivity (power) analysis (C5)", "",
  sprintf("Simulation-based, from the fitted final N = %d models: fixed effects as estimated with a:l set to multiples of the SESOI; all variance components as estimated (slopes removed for zero variance stay at 0, so power may be optimistic); new random effects drawn in every simulation (see below). Tests: LMMs t-test with each model's primary df (Satterthwaite; Kenward-Roger for NASA-TLX, whose clip variance is estimated at 0) (lmerTest, REML, bobyqa); comprehension LRT, SIZE-ADJUSTED (critical value = 95th percentile of the LRT simulated under a:l = 0 at the same N), because the nominal chi-square test rejects too often with 8 clips. 95%% Monte Carlo (exact binomial) CIs; singular fits kept and counted. Post-hoc power at the observed effect is not reported. New random effects are drawn for every term with non-zero estimated variance; terms estimated at 0 (e.g. the TLX clip intercept, the dropped comprehension clip intercept) contribute nothing, so those curves are best cases (see the TLX clip-variance scenarios).", N_ACH), "",
  sprintf("### Sensitivity at the achieved N = %d (%d simulations per point)", N_ACH, N_SIM18), "",
  "| Outcome | a:l = 0 (Type I, nominal test) | 0.5x | 1x | 1.5x | 2x | 3x | 4x SESOI | effect with 80% power |", "|---|---|---|---|---|---|---|---|---|")
for (ps in names(power_sim)) {
  cv <- power_sim[[ps]]$n18_curve; sp <- power_specs[[ps]]
  cells <- vapply(cv$points, function(p) {
    if (sp$glmm && p$sesoi_multiple > 0) sprintf("%.2f [%.2f, %.2f] (nominal %.2f; sing %d)", p$power_size_adjusted, p$mc_ci95_size_adjusted[1], p$mc_ci95_size_adjusted[2], p$power, p$n_singular)
    else sprintf("%.3f [%.3f, %.3f] (sing %d)", p$power, p$mc_ci95[1], p$mc_ci95[2], p$n_singular) }, "")
  mde <- if (is.na(cv$mde80)) cv$mde80_note else sprintf("%s (%.2f x SESOI%s)", num(cv$mde80), cv$mde80_sesoi_multiple, if (!is.null(cv$mde80_percent)) sprintf("; %.1f%% RT", cv$mde80_percent) else "")
  md <- c(md, sprintf("| %s | %s | %s |", ps, paste(cells, collapse = " | "), mde))
}
md <- c(md, "", "### Projection for planning a future study (not a property of this study)", "",
  sprintf("N = %d column from the curve above; N > %d: %d simulations per point. Comprehension: size-adjusted power.", N_ACH, N_ACH, N_SIM), "",
  paste("| Outcome | effect |", paste(sprintf("N = %d", POWER_N), collapse = " | "), "|"), paste0("|---|---|", strrep("---|", length(POWER_N))))
for (ps in names(power_sim)) for (mult in POWER_MULT) {
  sp <- power_specs[[ps]]
  sel <- c(Filter(function(p) p$sesoi_multiple == mult, power_sim[[ps]]$n18_curve$points), Filter(function(p) p$sesoi_multiple == mult, power_sim[[ps]]$projection_future_study$points))
  md <- c(md, sprintf("| %s | %.1f x SESOI = %s | %s |", ps, mult, formatC(mult * sp$sesoi, format = "g", digits = 3),
                      paste(vapply(sel, function(p) if (sp$glmm) sprintf("%.2f [%.2f, %.2f]", p$power_size_adjusted, p$mc_ci95_size_adjusted[1], p$mc_ci95_size_adjusted[2]) else sprintf("%.2f [%.2f, %.2f]", p$power, p$mc_ci95[1], p$mc_ci95[2]), ""), collapse = " | ")))
}
nl <- power_sim$comprehension_all_items$projection_future_study$null_points
md <- c(md, "", paste0("Comprehension size-adjusted power carries extra Monte Carlo error from the null-simulated critical value (" , N_SIM18, " null simulations at N = ", N_ACH, ", ", N_SIM, " at larger N), so small non-monotonicities between neighbouring effect sizes are noise."))
md <- c(md, "", sprintf("Nominal chi-square LRT Type I error for comprehension (a:l = 0): N = %d %.3f [%.3f, %.3f]; %s.", N_ACH,
                        power_sim$comprehension_all_items$n18_curve$type1_nominal, power_sim$comprehension_all_items$n18_curve$type1_nominal_ci[1], power_sim$comprehension_all_items$n18_curve$type1_nominal_ci[2],
                        paste(vapply(nl, function(p) sprintf("N = %d %.3f", p$N, p$power), ""), collapse = ", ")),
  paste("-", power_sim$rt_log_probe$caveats),
  "", paste0("Clip-variance floor: with 2 clips per cell the clip (and item) variance sets a floor on the SE of a:l that adding participants cannot remove. Primary: t multiplier at the limiting df of about 4 (8 clips - 4 cells), t(.975, 4) + t(.80, 4) = ", sprintf("%.3f", qt(.975, 4) + qt(.8, 4)), "; the normal multiplier (", sprintf("%.3f", qnorm(.975) + qnorm(.8)), ") is a lower bound. var_clip from 8 clips is itself very uncertain."))
for (ps in names(power_sim)) { f <- power_sim[[ps]]$clip_floor
  if (f$se_floor == 0) { md <- c(md, sprintf("- %s: not estimable here: clip variance estimated at 0 (boundary); see the TLX clip-variance scenarios for the floor at plausible clip variances.", ps)); next }
  if (power_specs[[ps]]$glmm && !("(1|clip)" %in% comp$all_items$random_terms_final)) md <- c(md, sprintf("- %s: clip variance estimated at 0 and dropped; the floor below uses the item variance only, so it is a lower bound.", ps))
  md <- c(md, sprintf("- %s: SE floor %s; 80%%-power MDE floor %s with t(4)%s; normal approximation %s%s (%s)", ps, num(f$se_floor), num(f$mde80_floor_t),
                      if (!is.null(f$mde80_floor_t_percent)) sprintf(" (= %.1f%% RT)", f$mde80_floor_t_percent) else "", num(f$mde80_floor_normal),
                      if (!is.null(f$mde80_floor_normal_percent)) sprintf(" (= %.1f%%)", f$mde80_floor_normal_percent) else "", f$formula)) }
if (!is.null(tlx_clip_scenarios)) {
  md <- c(md, "", "### NASA-TLX: results under alternative clip variances (v3.1, G2)", "", tlx_clip_scenarios$note, "",
    "| Scenario | var_clip | SE a:l | p a:l (df 4) | 90% CI | TOST p | conclusion | floor MDE80 (t) | power KR at 0 / 1x / 2x / 3x SESOI |", "|---|---|---|---|---|---|---|---|---|")
  for (sc in tlx_clip_scenarios$scenarios) md <- c(md, sprintf("| %s | %.4f | %s | %s | [%s, %s] | %s | %s | %s | %s |", sc$label, sc$var_clip, num(sc$se_al), fmt_p(sc$p_al),
    num(sc$tost$ci90[1]), num(sc$tost$ci90[2]), fmt_p(sc$tost$p_tost), sc$tost$conclusion, if (sc$var_clip == 0) "not estimable" else num(sc$floor_mde80_t),
    paste(vapply(sc$power, function(p) sprintf("%.2f", p$power_kr), ""), collapse = " / ")))
  md <- c(md, "", "The TLX simulation-power curve, MDE80, projection and clip floor above assume the clip variance is exactly 0 (best case); report them together with this table.")
}
md <- c(md, "", "Best case only (clips treated as fixed; analytic paired t, two-sided alpha .05, power .80):", "",
  paste("| Outcome |", paste(sprintf("N = %d", POWER_N), collapse = " | "), "|"), paste0("|---|", strrep("---|", length(POWER_N))))
for (k in c("rt_ms", "tlx", "comprehension")) md <- c(md, sprintf("| %s (dz; raw) | %s |", if (k == "rt_ms") "rt_ms (median-RT contrast)" else k, paste(vapply(analytic_power[[k]]$sensitivity, function(s) sprintf("%.3f; %s", s$min_detectable_dz, num(s$min_detectable_raw)), ""), collapse = " | ")))

mc <- manipulation
wl <- function(nm, x) sprintf("- %s: %d pairs, %d non-zero (%d zeros dropped); counts %s; W+ = %.1f, W- = %.1f; permutation p (midranks; %s) %s; matched-pairs rank-biserial r = %.2f; sign test %d/%d, p %s; normal approximation p %s (approximate).",
  nm, x$n_pairs, x$n_nonzero, x$n_zero_dropped, paste(names(x$counts), unlist(x$counts), sep = " ", collapse = " / "), x$W_plus, x$W_minus, x$p_exact_method, fmt_p(x$p_exact), x$rank_biserial_r,
  x$sign_test$k, x$sign_test$n, fmt_p(x$sign_test$p), fmt_p(x$p_normal_approx))
md <- c(md, "", "## Manipulation checks (C6)", "", "Primary checks: comprehensibility and exposure. Secondary: accentedness. Scale: higher = harder / more accented.", "",
  sprintf("- Exposure, Ghanaian: %s; French: %s", paste(names(mc$exposure_ghanaian), unlist(mc$exposure_ghanaian), collapse = ", "), paste(names(mc$exposure_french), unlist(mc$exposure_french), collapse = ", ")),
  wl("Exposure (Ghanaian vs French rank)", mc$exposure_test),
  sprintf("- Comprehensibility: Ghanaian M = %.2f (SD %.2f, Mdn %.1f), French M = %.2f (SD %.2f, Mdn %.1f)", mc$comprehensibility$ghanaian$mean, mc$comprehensibility$ghanaian$sd, mc$comprehensibility$ghanaian$median, mc$comprehensibility$french$mean, mc$comprehensibility$french$sd, mc$comprehensibility$french$median),
  wl("Comprehensibility (French - Ghanaian)", mc$comprehensibility$test),
  sprintf("- Accentedness (secondary): Ghanaian M = %.2f (SD %.2f, Mdn %.1f), French M = %.2f (SD %.2f, Mdn %.1f)", mc$accentedness$ghanaian$mean, mc$accentedness$ghanaian$sd, mc$accentedness$ghanaian$median, mc$accentedness$french$mean, mc$accentedness$french$sd, mc$accentedness$french$median),
  wl("Accentedness (French - Ghanaian)", mc$accentedness$test),
  sprintf("- Participants whose exposure does not fit the labels: %s", paste(mc$exposure_mismatch_participants, collapse = ", ")),
  sprintf("- Lip-sync mismatch noticed: %s", paste(names(mc$lipsync_noticed), unlist(mc$lipsync_noticed), collapse = ", ")),
  sprintf("- Awareness answers mentioning lip/sync/mouth: %d; accent: %d", mc$awareness_mentions_lipsync, mc$awareness_mentions_accent),
  "", "## Reporting notes (C7)", "",
  "- Say \"exclusion criteria fixed and version-stamped (2026-10-14-v1) before data collection\", never \"pre-registered\" (no OSF registration exists).",
  "- Brysbaert & Stevens (2018) 1,600-observations rule applies only when stimuli appear in all conditions; it does not apply here (clips nested in cells).",
  "- Simonsohn's guidance is \"at least 4x\" and comes from a blog post (cite as such).",
  "- Woods et al. (2017): the 18% pass figure is for laptop speakers; desktop loudspeakers 5%.",
  "- Premature responses scored as misses is a deviation from ISO 17488, which excludes premature responses from the hit-rate denominator; the ISO-style hit rate is reported above as a check.",
  "- Figures: error bars are +/-1 SE across participants; comprehension panels are labelled all items vs screened.",
  sprintf("- Item %s: describe it as \"%s\"; do not call it faulty.", lowest_item, lowest_item_wording),
  "", "## Limitations to state", "",
  "- The condition effects a, l and a:l vary only between 8 clips (2 per cell), so the design df for them are about 4; Satterthwaite df are about 4 except where the clip variance is estimated at 0, where Satterthwaite reverts to the residual df and Kenward-Roger (df about 4) is primary. This bounds inference and generalisation to other speakers/clips, and no number of additional participants removes it (see the clip-variance floor).",
  paste0("- Kenward-Roger was checked on the clip-level models only (pbkrtest cannot handle the n = ", format(nrow(probes), big.mark = ","), " probe-level models). ", {
    kd <- Filter(Negate(is.null), lapply(names(models), function(k) { t <- models[[k]]$terms$`a:l`; if (is.null(t$kenward_roger)) NULL else c(k, t$df, t$kenward_roger$df) }))
    dis <- Filter(function(x) as.numeric(x[2]) > 2 * as.numeric(x[3]), kd)
    if (!length(dis)) "Satterthwaite and Kenward-Roger agree closely wherever both were computed." else
      paste0("They agree closely except where the clip variance is estimated at 0 (a:l Satterthwaite df vs KR df: ", paste(vapply(dis, function(x) sprintf("%s %.1f vs %.1f", x[1], as.numeric(x[2]), as.numeric(x[3])), ""), collapse = "; "), "); there Kenward-Roger is primary.") }),
  "- The SESOIs were set after data collection; the TOST and the power analysis anchored on them are descriptive.",
  "- The comprehension interaction changes sign across item sets and cannot be separated from clip/item difficulty.",
  "", "## Files", "", "- `results_v3.json` (every number), `models_v3.txt` (model summaries and allFit tables), `figures/*.png`, `clip_level_v3.csv`, `probe_level_v3.csv`, `item_level_v3.csv`.",
  "", "## Run log", "", "```", LOG, "```")

# =============================================================================
# 15. CHANGES_v1_to_v2.md: every number that changed (old, new, reason)
# =============================================================================
flat <- function(x, prefix = "") {
  if (is.list(x)) {
    if (!length(x)) return(character(0))
    nm <- names(x); if (is.null(nm)) nm <- as.character(seq_along(x)); nm[nm == ""] <- as.character(which(nm == ""))
    unlist(lapply(seq_along(x), function(i) flat(x[[i]], if (nzchar(prefix)) paste0(prefix, ".", nm[i]) else nm[i])), use.names = TRUE)
  } else if (length(x) > 1) {
    flat(as.list(x), prefix)
  } else {
    v <- if (is.null(x) || length(x) == 0) "null" else if (is.numeric(x)) format(x, digits = 15) else as.character(x)
    setNames(v, prefix)
  }
}
v1_term <- function(n) if (n == "Intercept") "(Intercept)" else n
re_var <- function(m, grp, term) {
  # lme4 names repeated grouping factors participant, participant.1, ... (F1: match by prefix, never participant:clip)
  for (v in m$variances) if ((v$group == grp || grepl(paste0("^", grp, "\\.[0-9]+$"), v$group)) && v$term == term) return(v$variance)
  0
}
compat_lmm <- function(m) {
  terms <- lapply(m$terms, function(t) list(b = t$b, se = t$se, z = t$t, p = t$p, ci = t$ci))
  names(terms) <- ifelse(names(terms) == "(Intercept)", "Intercept", names(terms))
  vars <- list(participant = re_var(m, "participant", "(Intercept)"), clip = re_var(m, "clip", "(Intercept)"),
               p_accent = re_var(m, "participant", "a"), p_lipsync = re_var(m, "participant", "l"), p_interaction = re_var(m, "participant", "al"))
  list(formula = m$formula_final, n_obs = m$n_obs, terms = terms, variances = vars,
       var_participant = vars$participant, var_clip = vars$clip, var_residual = re_var(m, "Residual", "residual"),
       converged = !length(m$convergence_messages))
}
compat_glmm <- function(m) {
  terms <- lapply(m$terms, function(t) list(b = t$b, sd = t$se, ci = t$ci, odds_ratio = t$odds_ratio, approx_p = t$p))
  names(terms) <- ifelse(names(terms) == "(Intercept)", "Intercept", names(terms))
  list(formula = m$formula_final, n_obs = m$n_obs, terms = terms,
       sd_participant = sqrt(re_var(m, "participant", "(Intercept)")), sd_item = sqrt(re_var(m, "item", "(Intercept)")))
}
compat <- list(
  funnel = lapply(funnel, function(f) list(f[[1]], f[[2]])),
  headphone_screen = list(tested = headphone$tested, failed = headphone$failed, fail_rate = headphone$fail_rate,
                          failed_first_scores = as.list(headphone$failed_first_scores), `failed_at_or_below_chance(<=2)` = headphone$`failed_at_or_below_chance(<=2)`),
  participants_excluded = participants_excluded, clips = clips_info[c("completed_sessions_clips", "completed_sessions_excluded", "usable_participants_clips", "usable_participants_excluded", "exclusion_reasons_usable", "excluded_usable_no_drt_rows")],
  sample = sample_desc[setdiff(names(sample_desc), "tablet_participants")], self_report = self_report, analysed = analysed,
  item_analysis = setNames(lapply(seq_len(nrow(item_tab)), function(i) list(accuracy = item_tab$accuracy[i], n = item_tab$n[i])), item_tab$item),
  items_below_chance = as.list(below_chance),
  descriptives = descriptives[c("rt_median_ms", "hit_rate", "tlx", "comprehension", "comprehension_screened")],
  overall = overall[c("hit_rate", "false_alarms_per_clip", "baseline_rt_median")],
  models = c(lapply(models[intersect(names(models), c("rt_log_probe", "rt_log_probe_intercepts_only", "rt_median_clip", "rt_log_probe_cov", "tlx", "tlx_intercepts_only", "tlx_cov",
                                                       "rt_log_probe_no_researcher", "tlx_no_researcher", "rt_log_probe_no_tablets", "tlx_no_tablets", "rt_log_probe_bt_moderation", "tlx_bt_moderation"))], compat_lmm),
             list(comp_all_items = compat_glmm(comp$all_items), comp_screened = compat_glmm(comp$screened))),
  contrasts = lapply(contrasts[c("rt_ms", "tlx", "comprehension", "comprehension_screened")], function(x) x[c("accent", "lipsync", "interaction_signed", "lipcost_unfamiliar", "lipcost_familiar", "n_supporting_interaction", "n", "per_participant_interaction")]),
  contrasts_by_headphones = lapply(contrasts_by_headphones, function(h) list(n = h$n,
    rt_ms = h$rt_ms[c("accent", "lipsync", "interaction_signed", "lipcost_unfamiliar", "lipcost_familiar", "n_supporting_interaction", "n", "per_participant_interaction")],
    tlx = h$tlx[c("accent", "lipsync", "interaction_signed", "lipcost_unfamiliar", "lipcost_familiar", "n_supporting_interaction", "n", "per_participant_interaction")])),
  power = lapply(setNames(c("rt_ms", "tlx", "comprehension"), c("rt_ms", "tlx", "comprehension")), function(k) list(
    observed_dz = contrasts[[k]]$interaction_signed$dz, observed_sd = contrasts[[k]]$interaction_signed$sd,
    n_for_80pct_power_at_observed = "REMOVED (post-hoc power)",
    sensitivity = analytic_power[[k]]$sensitivity)),
  manipulation = list(
    exposure_ghanaian = manipulation$exposure_ghanaian, exposure_french = manipulation$exposure_french,
    exposure_test = list(statistic = manipulation$exposure_test$statistic_min, p = manipulation$exposure_test$p_exact),
    difficulty = list(familiar_mean = manipulation$comprehensibility$ghanaian$mean, familiar_sd = manipulation$comprehensibility$ghanaian$sd,
                      unfamiliar_mean = manipulation$comprehensibility$french$mean, unfamiliar_sd = manipulation$comprehensibility$french$sd,
                      n_unfamiliar_harder = manipulation$comprehensibility$test$counts$french_harder, n_equal = manipulation$comprehensibility$test$counts$equal,
                      test = list(statistic = manipulation$comprehensibility$test$statistic_min, p = manipulation$comprehensibility$test$p_exact)),
    accentedness = list(familiar_mean = manipulation$accentedness$ghanaian$mean, familiar_sd = manipulation$accentedness$ghanaian$sd,
                        unfamiliar_mean = manipulation$accentedness$french$mean, unfamiliar_sd = manipulation$accentedness$french$sd,
                        test = list(statistic = manipulation$accentedness$test$statistic_min, p = manipulation$accentedness$test$p_exact)),
    lipsync_noticed = manipulation$lipsync_noticed, awareness_mentions_lipsync = manipulation$awareness_mentions_lipsync,
    awareness_mentions_accent = manipulation$awareness_mentions_accent, awareness_answers = as.list(manipulation$awareness_answers)))

model_reason <- function(path) {
  mname <- strsplit(path, ".", fixed = TRUE)[[1]][2]
  if (grepl("^comp_", mname)) {
    m <- if (mname == "comp_all_items") comp$all_items else comp$screened
    return(paste0("C3: Laplace ML glmer replaces variational Bayes; random structure ", paste(m$random_terms_final, collapse = " + "),
                  if (length(m$random_terms_dropped)) paste0(" (zero-variance terms dropped: ", paste(vapply(m$random_terms_dropped, `[[`, "", "term"), collapse = ", "), ")") else "",
                  "; 'sd' = Wald SE (was VB posterior SD, ~2x too small), 'approx_p' = Wald z p, CI = Wald 95% CI",
                  if (grepl("sd_participant|sd_item", path)) "; random-effect SD from ML (was exp(posterior mean log-SD))" else ""))
  }
  m <- models[[mname]]
  r <- "C1.2/C2: lme4 REML fit, best of allFit optimizers; 'z' is now a t statistic with Satterthwaite df (Wald z before), p and CI use t(df)"
  if (grepl("rt_log_probe", mname)) r <- paste0(r, "; + (1|participant:clip) random intercept (C2)")
  if (grepl("_cov$", mname)) r <- paste0(r, "; + by-participant random slope for position (C2)")
  if (length(m$random_terms_dropped)) r <- paste0(r, "; zero-variance random terms dropped: ", paste(vapply(m$random_terms_dropped, `[[`, "", "term"), collapse = ", "))
  if (mname %in% c("rt_log_probe_no_tablets", "tlx_no_tablets", "tlx_bt_moderation")) r <- paste0(r, "; v1 value came from a local optimum of the statsmodels fit (agent 04, C1.2)")
  if (grepl("variances|var_", path)) r <- paste0(r, "; variance components re-estimated under the new structure (dropped terms shown as 0)")
  if (grepl("formula", path)) r <- "C2: final random-effect structure after dropping zero-variance terms"
  if (grepl("converged", path)) r <- "C1.2: now TRUE only if the best fit has no lme4 convergence message (v1 printed statsmodels' flag with warnings suppressed)"
  r
}
reason_for <- function(path) {
  if (grepl("^headphone_screen\\.failed_first_scores", path)) return("C1.1: first attempt now taken from detail.attempt == 1 (v1 used export order)")
  if (grepl("^funnel\\.3\\.1", path)) return("C7: label states the operational definition")
  if (grepl("^models\\.", path)) return(model_reason(path))
  if (grepl("^power\\..*n_for_80pct", path)) return("C5: post-hoc power at the observed effect dropped (Lakens 2022; Kumle et al. 2021)")
  if (grepl("^manipulation\\..*test\\.p$", path)) return("C6: exact permutation p on midranks (zeros dropped) replaces scipy's normal approximation")
  if (grepl("^manipulation\\..*test\\.statistic$", path)) return("C6: statistic = min(W+, W-)")
  if (grepl("^manipulation\\.awareness_answers", path)) return("whitespace normalisation of free text / blank answers (no substantive change)")
  if (grepl("^item_analysis", path)) return("item order / representation only")
  if (grepl("^power\\..*sensitivity", path)) return("analytic paired-t (best case, clips fixed) recomputed with R power.t.test (tol 1e-12); differences < 1e-5 are root-finder precision in statsmodels, not substantive")
  "recomputed in R (unexpected change: check)"
}
v1 <- if (file.exists(V1)) read_json(V1, simplifyVector = FALSE) else NULL
changes <- NULL; n_same <- 0; n_compared <- 0
if (!is.null(v1)) {
  v1c <- v1
  v1c$item_analysis <- setNames(lapply(v1$item_analysis, function(r) list(accuracy = r$accuracy, n = r$n)), vapply(v1$item_analysis, function(r) r$item, ""))
  for (nm in names(v1c$models)) if (!is.null(v1c$models[[nm]]$variances)) {
    vv <- v1c$models[[nm]]$variances
    v1c$models[[nm]]$variances <- vv[intersect(c("participant", "clip", "p_accent", "p_lipsync", "p_interaction"), names(vv))]
  }
  f1 <- flat(v1c[setdiff(names(v1c), c("generated", "source"))])
  f2 <- flat(strip_attr(compat))
  rows <- list()
  for (p in names(f1)) {
    old <- f1[[p]]; new <- if (p %in% names(f2)) f2[[p]] else "REMOVED / not reported in v2"
    n_compared <- n_compared + 1
    on <- suppressWarnings(as.numeric(old)); nn <- suppressWarnings(as.numeric(new))
    same <- if (!is.na(on) && !is.na(nn)) abs(on - nn) <= 1e-8 * max(1, abs(on)) else identical(trimws(gsub("\\s+", " ", old)), trimws(gsub("\\s+", " ", new)))
    if (same) { n_same <- n_same + 1; next }
    rows[[length(rows) + 1]] <- data.frame(quantity = p, old = old, new = new, reason = reason_for(p), stringsAsFactors = FALSE)
  }
  changes <- do.call(rbind, rows)
}
fmtv <- function(x) { n <- suppressWarnings(as.numeric(x)); ifelse(is.na(n), x, formatC(n, format = "g", digits = 6)) }
ch <- c("# Changes from v1 (run_analysis.py, analysis/output/results.json) to v2 (run_analysis_v2.R)", "",
  sprintf("Generated %s. Every numeric or text value in the v1 results.json was compared with the corresponding v2 value (%d values compared; %d identical within 1e-8 relative; %d changed or removed, listed below). New v2 quantities that had no v1 counterpart (Kenward-Roger checks, simple effects, mean RT and ISO hit rate, LRTs, bootstrap, equivalence tests, Bayes factors, simulation power, item CIs and answer distributions, exact Wilcoxon details, sensitivity models without PXX1 and without the exposure-mismatch participants, comprehension screens dropping the f3 items) are in results_v3.md / results_v3.json and are not repeated here.",
          R2$meta$generated, n_compared, n_same, if (is.null(changes)) 0L else nrow(changes)), "",
  "Notes: in v2 the key `z` under `models.<lmm>.terms` holds the Satterthwaite t statistic; for comprehension models `sd` holds the Wald SE and `approx_p` the Wald z p (both compatibility names for the v1 keys). Random-effect variances of terms dropped for zero variance are shown as 0. `ci.1`/`ci.2` = lower/upper 95% limits. Paths follow the v1 JSON; list positions are 1-based.", "")
if (!is.null(changes) && nrow(changes)) {
  ch <- c(ch, "## Summary of reasons", "")
  rs <- sort(table(sub(";.*", "", changes$reason)), decreasing = TRUE)
  ch <- c(ch, sprintf("- %s: %d values", names(rs), as.integer(rs)), "", "## All changed values", "",
          "| v1 path | old | new | reason |", "|---|---|---|---|",
          sprintf("| `%s` | %s | %s | %s |", changes$quantity, gsub("\\|", "/", fmtv(changes$old)), gsub("\\|", "/", fmtv(changes$new)), gsub("\\|", "/", changes$reason)))
}
writeLines(ch, file.path(tempdir(), "CHANGES_v1_to_v2.md"))
logmsg("CHANGES: ", n_compared, " compared, ", n_same, " identical, ", if (is.null(changes)) 0 else nrow(changes), " changed")

# =============================================================================
# 15b. CHANGES_v2_to_v2_1.md (F9): every number or wording that changed in the v2.1 pass
# =============================================================================
reason_v21 <- function(path) {
  rules <- list(
    c("^comprehension\\.[a-z0-9_]+\\.bootstrap", "F2 (agents 12, 14, 15): parametric bootstrap is now the primary comprehension test; added for l and for all four item sets; null-model singular counts added"),
    c("^comprehension\\.[a-z0-9_]+\\.(criterion|criterion_name)", "F8 (agents 12, 13, 14): GLMM criterion is now -2 logLik (was lme4 conditional deviance labelled '-2 logLik')"),
    c("^comprehension\\.[a-z0-9_]+\\.clip_term", "F8 (agents 12, 14): clip/item wording now states the item variance where it is 0"),
    c("random_terms_dropped.*reason", "F7 (agents 11, 15): rule described as maximal-then-remove-zero-variance (Barr 2013; GLMM FAQ; ?isSingular), Matuschek citation removed"),
    c("^equivalence", "F6 (agents 13, 15): TOST classification uses both NHST and TOST p; post hoc SESOI labels; reachable-bound added"),
    c("^bayes_factors", "F5 (agents 13, 15): single BIC BF01 replaced by a range over n"),
    c("^power\\.simulation", "F3/F4 (agents 13, 15): N = 18 curve with 500 sims, Type I check, size-adjusted comprehension LRT, t-based floors, projection relabelled"),
    c("^clips\\.excluded_usable", "F8 (agent 14): 'HighFidelity' relabelled 'Synchronised'"),
    c("^models\\.rt_mean_clip\\.label", "F8 (agents 14, 15): 'ISO 17488 uses mean RT' replaced (ISO text not verified)"),
    c("^overall\\.hit_rate_note", "F8 (agent 14): states mean of clip rates vs participant means"),
    c("^sesoi\\.note", "F6 (agents 13, 15): SESOIs labelled as set after data collection"))
  for (r in rules) if (grepl(r[1], path)) return(r[2])
  "unexpected change: check"
}
ch21 <- c("# Changes from v2.0 to v2.1 (FIXES_v2_1.md F1-F9)", "")
if (file.exists(V20)) {
  old <- read_json(V20, simplifyVector = FALSE)
  newj <- read_json(file.path(OUT, "results_v3.json"), simplifyVector = FALSE)
  skip <- c("meta", "log")
  drop_paths <- function(f) f[!grepl("allfit_iterations|warnings_and_messages|convergence_messages", names(f))]
  fo <- drop_paths(flat(old[setdiff(names(old), skip)])); fn <- drop_paths(flat(newj[setdiff(names(newj), skip)]))
  common <- intersect(names(fo), names(fn))
  chg <- Filter(function(p) {
    a <- suppressWarnings(as.numeric(fo[[p]])); b <- suppressWarnings(as.numeric(fn[[p]]))
    if (!is.na(a) && !is.na(b)) abs(a - b) > 1e-8 * max(1, abs(a)) else !identical(fo[[p]], fn[[p]])
  }, common)
  removed <- setdiff(names(fo), names(fn)); added <- setdiff(names(fn), names(fo))
  pref <- function(x, k = 3) { if (!length(x)) return(character(0)); t <- sort(table(vapply(strsplit(x, ".", fixed = TRUE), function(z) paste(head(z, k), collapse = "."), "")), decreasing = TRUE); sprintf("- `%s`: %d values", names(t), as.integer(t)) }
  ch21 <- c(ch21, sprintf("Generated %s by comparing `%s` (v2.0) with the new `results_v3.json` (allFit tables and warning text excluded). %d common values compared: %d changed, %d identical. %d v2.0 values no longer present (restructured), %d new values.",
                          R2$meta$generated, V20, length(common), length(chg), length(common) - length(chg), length(removed), length(added)), "",
    "## What changed, by fix", "",
    "- **F1 (agent 14)**: `re_var()` in the v1-to-v2 change log now matches lme4's repeated group names (`participant.N`); the by-participant intercept variance/SD rows in `CHANGES_v1_to_v2.md` are corrected (e.g. rt_log_probe 0.0579, comp_all_items SD 0.907). No result in results_v2 changed.",
    "- **F2 (agents 12, 14, 15)**: parametric bootstrap (1,000 sims) is the primary comprehension test, now also for l and for all four item sets; headline table re-ordered (bootstrap, LRT, Wald); singular refit counts reported; screened accent effect described as not robust; sign change of a:l across item sets stated. Existing a and a:l bootstrap p-values for all items / screened are unchanged (same seeds).",
    "- **F3 (agents 13, 15)**: N = 18 sensitivity curve (0, 0.5, 1, 1.5, 2, 3, 4 x SESOI; 500 sims), Type I checks at N = 18, effect with 80% power (interpolated), comprehension LRT size-adjusted with null-simulated critical values at every N, N = 24-48 relabelled as a planning projection (200 sims; RT and TLX values unchanged, same seeds), caveats on recycling and simplified variance components.",
    "- **F4 (agent 13)**: clip-variance floor with a t(4) multiplier as primary; normal version kept as lower bound.",
    "- **F5 (agents 13, 15)**: BIC Bayes factors reported as a range over n with the formula and the Wagenmakers caveat; no evidence labels.",
    "- **F6 (agents 13, 15)**: TOST conclusion uses both the NHST p and the TOST p; wording 'undetermined (neither significant nor equivalent)'; SESOIs labelled as set after data collection; reachable-bound and +/-10 pp caveat added.",
    "- **F7 (agents 11, 15)**: random-effects rule re-described (Barr et al. 2013 maximal, remove exactly-zero terms; GLMM FAQ, ?isSingular); Matuschek-style backward selection added as a sensitivity analysis.",
    "- **F8 (agents 11-15)**: GLMM criterion = -2 logLik (lme4 deviance shown separately); allFit optimizers named; one-step removal and (1|clip) removal in two screens stated; overall hit rate defined (mean of clip rates, participant-mean version added); tautology and 'HighFidelity' label fixed; flow-figure legend; ISO wording; limitations section; screened item-variance wording.",
    "", "## Changed values (common paths)", "", "| path | v2.0 | v2.1 | reason |", "|---|---|---|---|",
    if (length(chg)) sprintf("| `%s` | %s | %s | %s |", chg, gsub("\\|", "/", substr(fmtv(unlist(fo[chg])), 1, 160)), gsub("\\|", "/", substr(fmtv(unlist(fn[chg])), 1, 160)), vapply(chg, reason_v21, "")) else "| none | | | |",
    "", "## v2.0 values removed or restructured (counts by section)", "", pref(removed),
    "", "## New values (counts by section)", "", pref(added))
} else ch21 <- c(ch21, sprintf("v2.0 results not found at %s; comparison skipped.", V20))
writeLines(ch21, file.path(tempdir(), "CHANGES_v2_to_v2_1.md"))

# =============================================================================
# 16. Write outputs
# =============================================================================
writeLines(c(sprintf("Model summaries, run_analysis_v3.R (v3.2), %s", R2$meta$generated),
             "Each block: start/final formula, dropped terms, allFit table (optimizer, ok, logLik, criterion), lme4/lmerTest summary (Satterthwaite) and, for clip-level LMMs, Kenward-Roger.",
             MODEL_TEXT), file.path(OUT, "models_v3.txt"))
runtime_min <- as.numeric(difftime(Sys.time(), t_start, units = "mins"))
logmsg(sprintf("total run time %.1f min", runtime_min))
R2$log <- LOG
write_results()
md <- c(md[seq_len(which(md == "## Run log") - 1)], sprintf("## Run log (total run time %.1f min)", runtime_min), "", "```", LOG, "```")
writeLines(md, file.path(OUT, "results_v3.md"))
message("done: ", OUT)
