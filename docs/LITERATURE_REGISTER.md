# Literature register

Every design decision in this WebAR experiment that comes from existing
literature, standards or established online-experiment practice. Each entry
says **what we take from it** and **where it lives in the code** (or that it
is proposed and not yet implemented). Keep this in sync when a parameter changes;
it is the source for the methods chapter.

Status key: **In use** = implemented · **Proposed** = in
[PRE_PHASE5_REVIEW.md](PRE_PHASE5_REVIEW.md), not yet built · **Verify** = we
could not read the primary text (paywalled). Check it before citing a number.

---

## Experimental design

| Source | What we use | Where | Status |
|---|---|---|---|
| Williams, E. J. (1949). Experimental designs balanced for the estimation of residual effects of treatments. *Australian Journal of Scientific Research, A2*(3), 149–168. | Balanced Latin square of order 4 for condition order: each condition follows every other once, which controls first-order carryover | `src/lib/counterbalance.ts` | In use |
| Hart, S. G., & Staveland, L. E. (1988). Development of NASA-TLX. In *Human Mental Workload*, 139–183. Hart, S. G. (2006). NASA-TLX: 20 years later. *Proc. HFES 50*, 904–908. | Raw (unweighted) TLX, all six subscales, standard item wording; Performance anchors reversed (Perfect/Failure). Adapted to a 1–7 scale for phone width, so report this as a deviation | `CognitiveLoadSurveyScreen.tsx`, `nasa_tlx_scores` | In use |
| Council of Europe (2001/2020). *Common European Framework of Reference for Languages* (CEFR). | Self-assessed English proficiency A1–C2 | `ParticipantSetupScreen.tsx` | In use |
| Munro, M. J., & Derwing, T. M. (1995). Foreign accent, comprehensibility, and intelligibility in the speech of second language learners. *Language Learning, 45*(1), 73–97. | Condition on native language, not nationality | `ParticipantSetupScreen.tsx` | In use |
| Clarke, C. M., & Garrett, M. F. (2004). Rapid adaptation to foreign-accented English. *JASA, 116*(6), 3647–3658. | Accent adaptation happens within minutes, which is why there is a repeated-exposure factor and why accent familiarity is collected | `counterbalance.ts`, setup screen | In use |

## Questionnaire design (Phase 5, 2026-10-06; see PHASE5_EVALUATION.md)

| Source | What we use | Where | Status |
|---|---|---|---|
| Adank, P., Evans, B. G., Stuart-Smith, J., & Scott, S. K. (2009). Comprehension of familiar and unfamiliar native accents under adverse listening conditions. *JEP: Human Perception and Performance, 35*(2), 520–529. | Accent familiarity = listener's prior exposure; familiar accents are processed more easily. Justifies familiarity as a listener trait, measured once | End-of-study questionnaire | In use (rationale) |
| Witteman, M. J., Weber, A., & McQueen, J. M. (2013). Foreign accent strength and listener familiarity with an accent codetermine speed of perceptual adaptation. *Attention, Perception, & Psychophysics, 75*, 537–556. | Familiarity and accent strength jointly matter, so measure both familiarity (exposure) and perceived accentedness | End-of-study questionnaire | In use (rationale) |
| Marian, V., Blumenfeld, H. K., & Kaushanskaya, M. (2007). The Language Experience and Proficiency Questionnaire (LEAP-Q). *JSLHR, 50*(4), 940–967. | Standard practice of rating *extent of exposure* per language/variety; model for the per-accent exposure item | `PostExperimentScreen.tsx` | In use (adapted) |
| Schaeffer, N. C. (1991). Hardly ever or constantly? Group comparisons using vague quantifiers. *Public Opinion Quarterly, 55*(3), 395–423. | Vague frequency words mean different things to different groups, so the exposure scale uses concrete frequencies (never … daily) | `EXPOSURE_FREQUENCY` | In use |
| Bent, T., & Bradlow, A. R. (2003). The interlanguage speech intelligibility benefit. *JASA, 114*(3), 1600–1610. | Listeners who share the talker's L1 find that accent more intelligible, so for non-native English speakers we ask *which* first language(s) | `ParticipantSetupScreen.tsx` | In use |
| Munro, M. J., & Derwing, T. M. (1995) (above). | **Accentedness** and **comprehensibility** 9-point scales, asked per study accent. "Intelligibility" proper = the comprehension quiz | `PostExperimentScreen.tsx` | In use |
| Bargh, J. A., & Chartrand, T. L. (2000). The mind in the middle: A practical guide to priming and automaticity research. In H. T. Reis & C. M. Judd (Eds.), *Handbook of Research Methods in Social and Personality Psychology* (pp. 253–285). Cambridge University Press. | Funnel debriefing: ask the most general awareness question first, then progressively specific ones, so later questions can't suggest the answer. Hence the open "what was this study testing?" item comes before the accent and lip-sync items | `PostExperimentScreen.tsx` page 1 of 4 | In use |
| Hauser, D. J., Ellsworth, P. C., & Gonzalez, R. (2018). Are manipulation checks necessary? *Frontiers in Psychology, 9*, 998. | Manipulation checks can alter the effect they check, so accent/lip-sync checks moved from every trial to the end of the study | Flow | In use |
| Schmeck, A., Opfermann, M., van Gog, T., Paas, F., & Leutner, D. (2015). Measuring cognitive load with subjective rating scales during problem solving: Differences between immediate and delayed ratings. *Instructional Science, 43*(1), 93–114. | Immediate per-task ratings differ from delayed ones, so NASA-TLX is taken after every trial, directly after the video (before the quiz) | Flow | In use |
| APA (2018). Journal Article Reporting Standards for quantitative research (JARS-Quant; Appelbaum et al., *American Psychologist, 73*(1), 3–25). | Report major demographics (age, gender, education), hence age, gender and qualification in the background form | `ParticipantSetupScreen.tsx` | In use |

## Comprehension items (2026-10-08)

| Source | What we use | Where | Status |
|---|---|---|---|
| Haladyna, T. M., Downing, S. M., & Rodriguez, M. C. (2002). A review of multiple-choice item-writing guidelines for classroom assessment. *Applied Measurement in Education, 15*(3), 309–333. | Avoid specific determiners (always/never) and length cues that let test-wise participants identify answers without knowing the content | `COMPREHENSION_WORDING_REVIEW.md` | In use |
| Katz, S., Lautenschlager, G. J., Blackburn, A. B., & Harris, F. H. (1990). Answering reading comprehension items without passages on the SAT. *Psychological Science, 1*(2), 122–127. | Comprehension items can be answerable without the passage, hence the pilot "answer without watching" check | Pilot plan | Proposed |
| Brysbaert, M., & Stevens, M. (2018). Power analysis and effect size in mixed effects models: A tutorial. *Journal of Cognition, 1*(1), 9. | Item count vs power trade-off when choosing 3 items per clip | §20 | In use (rationale) |
| OpenStax (2020). *Psychology 2e*, Section 2.2. Rice University. CC BY 4.0. | Source of lecture content and question material, so attribution is required | Stimuli / items | In use |

## Device orientation as a gaze proxy (2026-10-12)

| Source | What we use | Where | Status |
|---|---|---|---|
| Freedman, E. G. (2008). Coordination of the eyes and head during visual orienting. *Experimental Brain Research, 190*, 369–387. | Gaze shifts < ~20° are made mainly by the eyes, so the ~3° lips-to-eyes shift doesn't move the head/phone | TECHNICAL_DECISIONS §23 | In use (rationale for not inferring lips vs eyes) |
| Higgins, P., et al. (2022). Head pose as a proxy for gaze in virtual reality. *VAM-HRI workshop*. | Head orientation approximates gaze only for large areas (~25°); accuracy drops for smaller ones | §23 | In use (rationale) |

## Gaze measurement and the lips-vs-eyes question (2026-10-12)

Sources consulted for the iPhone/gaze decision (TECHNICAL_DECISIONS §26).
Several were read via abstracts or secondary summaries only: **Verify**
numbers against the full text before citing them.

| Source | What we use | Where | Status |
|---|---|---|---|
| Vatikiotis-Bateson, E., Eigsti, I.-M., Yano, S., & Munhall, K. G. (1998). Eye movement of perceivers during audiovisual speech perception. *Perception & Psychophysics, 60*(6), 926–940. | Fixations shift toward the mouth as listening gets harder (noise) | H1/H2 rationale | In use (rationale) |
| Buchan, J. N., Paré, M., & Munhall, K. G. (2008). The effect of varying talker identity and listening conditions on gaze behavior during audiovisual speech perception. *Brain Research, 1242*, 162–171. | More, longer fixations near the mouth under noise | H2 rationale | In use (rationale) |
| Barenholtz, E., Mavica, L., & Lewkowicz, D. J. (2016). Language familiarity modulates relative attention to the eyes and mouth of a talker. *Cognition, 147*, 100–105. | More mouth-looking for an unfamiliar language: the closest precedent for the accent prediction | H2 rationale | In use (rationale) |
| Deng, McClay, Jastrzebski, Wang, & Yeung (2024). Visual scanning patterns of a talking face when evaluating phonetic information in a native and non-native language. *PLOS ONE* (e0304150). | More mouth-looking in the non-native language, and mouth-looking predicted correct answers only there. Method benchmark: EyeLink 1000, eye AOI 10.4° × 6.4°, mouth AOI 10.4° × 5.5° | §26 point 2 | In use (rationale) |
| **★ Paré, M., Richler, R. C., ten Hove, M., & Munhall, K. G. (2003). Gaze behavior in audiovisual speech perception: The influence of ocular fixations on the McGurk effect. *Perception & Psychophysics, 65*(4), 553–567. https://doi.org/10.3758/BF03194582** | **Key argument (TECHNICAL_DECISIONS §29).** Natural fixations did not predict the McGurk effect; moving fixation within the face made little difference; the effect was significantly lessened only beyond 10–20° from the mouth, persisted there, and became negligible only at 60°. So visual speech is used without fixating the lips, and the study tests visual-speech *availability and effect*, not lip-looking | §29; playback gate + face filling the screen | In use (abstract checked 2026-10-14) |
| Irwin, J., & DiBlasi, L. (2017). Audiovisual speech perception: A new approach and implications for clinical populations. *Language and Linguistics Compass, 11*(3), e12237. | Review: "direct gaze on the face of the speaker need not be present for the effect to occur" (McGurk) | §29 | In use (rationale) |
| Munhall, K. G., Kroos, C., Jozan, G., & Vatikiotis-Bateson, E. (2004). Spatial frequency requirements for audiovisual speech perception. *Perception & Psychophysics, 66*(4), 574–583. | Visual speech benefit doesn't need fine facial detail, so the 720p softness (§28) is unlikely to remove the lip information | §28, §29 | **Verify** (abstract not read) |
| Kok, E. M., Aizenman, A. M., Võ, M. L.-H., & Wolfe, J. M. (2017). Even if I showed you where you looked, remembering where you just looked is hard. *Journal of Vision, 17*(12), 2. | People recall their own fixations poorly, so a "where did you look?" self-report is weak evidence (offered, not adopted) | §29 discussion | **Verify** |
| Sumby, W. H., & Pollack, I. (1954). Visual contribution to speech intelligibility in noise. *JASA, 26*(2), 212–215. | Visual benefit logic: the cost of degrading a visual cue indexes reliance on it, so the lip-sync cost is the H1 behavioural index | H1 | In use (rationale) |
| Banks, B., Gowen, E., Munro, K. J., & Adank, P. (2015). Audiovisual cues benefit recognition of accented speech in noise but not perceptual adaptation. *Frontiers in Human Neuroscience, 9*, 422. | Seeing the talker helps with accented speech, supporting the H1 direction | H1 | In use (rationale) |
| Zheng, Y., & Samuel, A. G. (2019). *Applied Psycholinguistics, 40*(1). Audiovisual cues and accented speech. | Further support for visual cues with accented speech | H1 | **Verify** (title and exact finding) |
| Yi, H.-G., Phelps, J. E. B., Smiljanic, R., & Chandrasekaran, B. (2013). Reduced efficiency of audiovisual integration for nonnative speech. *JASA, 134*(5), EL387–EL393. | **Counter-evidence**: smaller visual benefit for non-native-accented speech, so H1 is tested two-sided | H1 | In use (rationale) |
| Orquin, J. L., & Holmqvist, K. (2018). Threats to the validity of eye-movement research in psychology. *Behavior Research Methods, 50*, 1645–1656. | AOIs must be larger than tracker error; report accuracy | §26 point 3 | In use (rationale) |
| Vehlen, A., Standard, W., & Domes, G. (2022). How to choose the size of facial areas of interest in interactive eye tracking. *PLOS ONE*. | Below ~1° accuracy, use a whole-face AOI rather than eyes vs mouth; at 1.5° only ~33–80% of feature fixations were classified correctly | §26 point 3 | In use (rationale), **Verify** numbers |
| Hessels, R. S., Kemner, C., van den Boomen, C., & Hooge, I. T. C. (2016). The area-of-interest problem in eyetracking research: A noise-robust solution for face and sparse stimuli. *Behavior Research Methods, 48*(4), 1694–1712. | Noise-robust AOI construction; supports coarse/continuous gaze measures over small fixed AOIs | H2 | In use (rationale) |
| Semmelmann, K., & Weigelt, S. (2018). Online webcam-based eye tracking in cognitive science. *Behavior Research Methods, 50*, 451–465. | Webcam gaze in the browser is coarse (offsets of roughly 200 px), enough for large regions only | §26 point 1 | In use (rationale), **Verify** figure |
| Valliappan, N., et al. (2020). Accelerating eye movement research via accurate and affordable smartphone eye tracking. *Nature Communications, 11*, 4553. | Best-case smartphone gaze ~0.6–1°, only with a custom model and controlled setup; not available in a browser | §26 point 1 | In use (rationale) |
| Freedman (2008); Higgins et al. (2022) | See "Device orientation as a gaze proxy" | §26 point 4 | In use |
| Azuma, R. T. (1997). A survey of augmented reality. *Presence, 6*(4), 355–385. | AR definition (real + virtual, interactive in real time, registered in 3D): a pinned photo backdrop would still meet it | Option O2/O3 assessment | Considered |
| Slater, M. (2009). Place illusion and plausibility can lead to realistic behaviour in immersive virtual environments. *Phil. Trans. R. Soc. B, 364*, 3549–3557. | Place illusion depends on sensorimotor contingencies; a frozen backdrop weakens them | Reason to reject O3 | In use (rationale) |
| Götz, F. M., Stieger, S., & Reips, U.-D. (2017). Users of the main smartphone operating systems (iOS, Android) differ only little in personality. *PLOS ONE, 12*(5), e0176921. | iOS vs Android users differ only slightly, so the device-selected gaze subsample is a modest, reportable limitation | §26 mode as a factor | In use (rationale) |
| Reips, U.-D. (2002). Standards for Internet-based experimenting. *Experimental Psychology, 49*(4), 243–256. | Record and report technical/device heterogeneity in web experiments | §26; `device_info.trackingMode` | In use |
| Graham, J. W., Taylor, B. J., Olchowski, A. E., & Cumsille, P. E. (2006). Planned missing data designs in psychological research. *Psychological Methods, 11*(4), 323–343. | Data missing by design / for reasons unrelated to the outcome can be analysed without bias; supports analysing H2 on the full-mode subsample | §26 | In use (rationale) |
| StatCounter Global Stats. Mobile operating system market share, Ghana (accessed 2026-10-12; gs.statcounter.com/os-market-share/mobile/ghana). | iOS ~16–28% of mobile users (mid-2025 to early 2026), relevant only if recruiting in Ghana; why Android-only (O5) was rejected | §26 | Reference |
| WebKit Bugzilla #238492 (simultaneous front and rear camera capture). | Still open (last modified Aug 2024): no browser workaround on iOS | §22, §26 | Reference |

## Zoom / position as an attention measure (2026-10-14, evaluated, not adopted)

| Source | What we use | Where | Status |
|---|---|---|---|
| Newman, A., McNamara, B., Fosco, C., Zhang, Y. B., Sukhum, P., Tancik, M., Kim, N. W., & Bylinskii, Z. (2020). TurkEyes: A web-based toolbox for crowdsourcing attention data. *Proc. CHI 2020*. | ZoomMaps: pinch-zoom viewport on a phone as an eye-tracking proxy. Shows zoom can index attention, but the participant controls what they see | TECHNICAL_DECISIONS §28 | Considered |
| Kim, N. W., Bylinskii, Z., Borkin, M. A., Gajos, K. Z., Oliva, A., Durand, F., & Pfister, H. (2017). BubbleView: An interface for crowdsourcing image importance maps and tracking visual attention. *ACM TOCHI, 24*(5), 36. | Click-to-reveal as attention proxy; same trade-off (measure alters the stimulus) | §28 | Considered |
| Kok, M., Hol, J. D., & Schön, T. B. (2017). Using inertial sensors for position and orientation estimation. *Foundations and Trends in Signal Processing, 11*(1–2), 1–153. | Position from double-integrated accelerometer data drifts by metres within ~10 s, so phone forward movement can't be measured without camera-based tracking | §28 | In use (rationale) |
| WebXR browser support (Safari on iPhone: no WebXR; checked 2026-10-14). | No position (6-DoF) tracking in iPhone browsers | §28 | Reference |

## Session pacing (2026-10-08)

| Source | What we use | Where | Status |
|---|---|---|---|
| Ross, H. A., Russell, P. N., & Helton, W. S. (2014). Effects of breaks and goal switches on the vigilance decrement. *Experimental Brain Research, 232*. (Verify pages.) | The first rest break reverses the vigilance decrement; a second does not add benefit, so a single mid-session break | `SESSION_PACING.breakAfterVideo` | In use |
| Helton, W. S., & Russell, P. N. (2017). Rest is still best. *Human Factors*. https://doi.org/10.1177/0018720816683509 (verify full title/pages) | Rest (not task switching) restores sustained attention | Break design | In use (rationale) |
| Gagné, N., & Franzen, L. (2023). How to run behavioural experiments online: Best practice suggestions for cognitive psychology and neuroscience. *Swiss Psychology Open, 3*(1). | 30 min ideal / 45 min maximum online session; dropout rises with duration, so minimal extra screens and an inactivity limit | `SESSION_PACING` | In use |
| Hincapié-Ramos, J. D., Guo, X., Moghadasian, P., & Irani, P. (2014). Consumed endurance: A metric to quantify arm fatigue of mid-air interactions. *Proceedings of CHI '14*. | Arm fatigue accumulates with continuous raised-arm time, so holding is capped at one clip, with arm rest during each questionnaire block | Flow design | In use (rationale) |

## Cognitive load: dual-task / detection-response probe

| Source | What we use | Where | Status |
|---|---|---|---|
| Brünken, R., Plass, J. L., & Leutner, D. (2003). Direct measurement of cognitive load in multimedia learning. *Educational Psychologist, 38*(1), 53–61. https://doi.org/10.1207/S15326985EP3801_7 | Secondary-task reaction time as a direct, continuous, behavioural measure of cognitive load during multimedia learning | `DualTaskProbe.tsx`, `dual_task_logs` | In use |
| Brünken, R., Plass, J. L., & Leutner, D. (2004). Assessment of cognitive load in multimedia learning with dual-task methodology: Auditory load and modality effects. *Instructional Science, 32*, 115–132. | The secondary task must not use the same modality channel as the primary task. Our primary task is audiovisual speech, so the probe stays visual-peripheral and not auditory | Probe modality choice | In use (rationale) |
| ISO 17488:2016. *Road vehicles: Detection-response task (DRT) for assessing attentional effects of cognitive load in driving.* | **Stimulus every 3–5 s (uniform random); stimulus shown 1 s or until response; response valid 100–2500 ms after onset; <100 ms or >2500 ms counts as a miss; outcome measures are hit rate and mean RT; visual variant is a single red light in the periphery** | `DualTaskProbe.tsx` (`DRT_CONFIG`) | **In use** (2026-10-04). Also used: the ISO 17488 procedure of **practice until comfortable, then a DRT-only baseline** that loaded conditions are compared against (`DrtBlocks.tsx`, 30 s baseline). Timing values confirmed via TU Darmstadt's ISO 17488 summary (iad.tu-darmstadt.de) and a 2025 prosthesis-control DRT study that applies the standard (PMC12740112; check authors before citing). **Verify**: LED size, visual angle and position (full standard is paywalled) |
| Stojmenova, K., & Sodnik, J. (2018). Detection-Response Task: Uses and limitations. *Sensors, 18*(2), 594. | The visual DRT also picks up *visual* load, not only cognitive load, so we report this as a limitation of a visual probe on a visual lip-reading task | Methods/limitations | In use (rationale) |
| Park, B., & Brünken, R. (2015). The rhythm method: A new method for measuring cognitive load. *Applied Cognitive Psychology, 29*(2), 232–243. | Alternative secondary task. Considered and rejected: needs continuous rhythmic tapping, which competes with holding the phone steady in AR | Design rationale | Considered |

## Audiovisual speech / lip-sync

| Source | What we use | Where | Status |
|---|---|---|---|
| van Wassenhove, V., Grant, K. W., & Poeppel, D. (2007). Temporal window of integration in auditory-visual speech perception. *Neuropsychologia, 45*(3), 598–607. | ~200 ms asymmetric integration window; audio must lag video by >~250 ms before asynchrony is perceived. "Degraded" lip-sync must sit clearly outside this window, and device audio latency must be small relative to it | Stimulus spec; wired-headphone request + logged headphone type (`PreSessionChecklistScreen.tsx`) | In use (rationale) |
| ITU-R BT.1359-1 (1998). *Relative timing of sound and vision for broadcasting.* | Detectability thresholds +45 ms (audio leads) / −125 ms (audio lags); acceptability +90 / −185 ms. Used to bound acceptable device-induced A/V offset (Bluetooth audio can exceed it) | Wired-headphone request; Bluetooth accepted and logged in `sessions.audio_setup` | In use (rationale) |

## Online / browser experiment practice

| Source | What we use | Where | Status |
|---|---|---|---|
| Bridges, D., Pitiot, A., MacAskill, M. R., & Peirce, J. W. (2020). The timing mega-study. *PeerJ, 8*, e9414. https://doi.org/10.7717/peerj.9414 | Browser RT precision is good (<4 ms with PsychoPy/PsychoJS) only with frame-aligned onsets, so the probe onset is stamped on the frame it is actually painted, not when React state is set | `DualTaskProbe.tsx` (onset stamped in the rAF that shows the dot; response uses `event.timeStamp`) | In use |
| Anwyl-Irvine, A., Dalmaijer, E. S., Hodges, N., & Evershed, J. K. (2021). Realistic precision and accuracy of online experiment platforms, web browsers, and devices. *Behavior Research Methods, 53*, 1407–1425. | Online RTs carry a roughly constant lag (tens of ms) and device-dependent variance, so analyse RT within-subject (condition differences), not as absolute values; log device/browser so it can enter the GLMM as a random effect | Analysis plan; `sessions.device_info` (UA, viewport, DPR, cores, memory, model hash) | In use |
| de Leeuw, J. R. (2015). jsPsych. *Behavior Research Methods, 47*, 1–12. jsPsych docs, "Record browser interactions". | Log blur/focus and fullscreen enter/exit events as data-quality indicators | `useSessionIntegrity.ts` → `session_events` (also visibility, orientation, wake lock) | In use |
| Anwyl-Irvine, A. L., et al. (2020). Gorilla in our midst. *Behavior Research Methods, 52*, 388–407. | Restrict and record device/browser; objective exclusion criteria defined in advance, after piloting | `CompatibilityGate.tsx`; `src/config/exclusionCriteria.ts` → `trial_summaries.excluded` | In use (draft thresholds, freeze after piloting) |
| Woods, K. J. P., Siegel, M. H., Traer, J., & McDermott, J. H. (2017). Headphone screening to facilitate web-based auditory experiments. *Attention, Perception, & Psychophysics, 79*(7), 2064–2072. | 6-trial antiphase "which tone is quietest" test, pass at 5/6. Headphone users passed 100% in lab validation, loudspeaker users 18% | `src/lib/headphoneScreen.ts`, `PreSessionChecklistScreen.tsx` (2 attempts allowed; the retry is our choice, not from the paper) | In use |
| Milne, A. E., et al. (2021). An online headphone screening test based on dichotic pitch. *Behavior Research Methods, 53*, 1551–1562. | Huggins-pitch alternative with better sensitivity than Woods et al. | Pre-session check (alternative) | Considered |

## Ported from the Unity prototype (engineering, not literature)

These are tuned engineering values from the Unity build. Report them as
pilot-tuned parameters, **not** as literature values:
gaze calibration settle 7.5 s / collect 3 s, minimum separation 0.05,
on-face radius 4× separation (cap 0.45), debounce 0.5 s, pose sampling 200 ms,
chroma-key thresholds. The fixation-style debounce is *motivated by* the
eye-tracking convention that fixations are defined by sustained dwell, but the
0.5 s value itself is not taken from a source. Likewise the aim gate (12°,
0.5 s debounce) and the DRT dot's size, outline and position are engineering
choices; report them as such.
