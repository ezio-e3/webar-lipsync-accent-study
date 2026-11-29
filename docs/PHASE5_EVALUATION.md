# Phase 5 evaluation: questionnaires, flow and measures

Date: 2026-10-06. Question asked: does every question and step in the
participant flow earn its place, i.e. does it feed the analysis or a
validity argument, and does it match how comparable studies measure the
same thing? Sources are added to [LITERATURE_REGISTER.md](LITERATURE_REGISTER.md);
final decisions go into [TECHNICAL_DECISIONS.md](TECHNICAL_DECISIONS.md).

**Decisions taken (2026-10-06):** study accents are Ghanaian English
(Familiar) and French-accented English (Unfamiliar); TLX before the quiz;
DRT baseline added; end-of-study checks asked **from memory** (no excerpt
replay, so §3's excerpt design was not adopted). Implemented as
TECHNICAL_DECISIONS §16.

The test for every item: **What analysis or validity claim uses it? If none,
drop it.**

---

## 1. Accent familiarity

### 1.1 Should it be asked per trial? No.
Currently each trial asks "Did the accent sound familiar or unfamiliar?".

- **Familiarity is a listener trait, not a trial outcome.** In the accent
  literature it is the listener's *prior exposure* to an accent (Adank et
  al., 2009, familiar vs unfamiliar regional accents; Witteman, Weber &
  McQueen, 2013, familiarity and accent strength jointly set adaptation
  speed). It doesn't change from trial to trial, so 8 repetitions add no
  information.
- **Asking it every trial cues the manipulation.** Repeated questions about
  the accent (and the lips) tell participants what the study is about, which
  can change how they watch and what they rate. Hauser, Ellsworth & Gonzalez
  (2018) show manipulation checks can amplify, undo or interact with the
  effect they check. A lip-sync question after every trial invites
  participants to scrutinise the lips, which changes both gaze behaviour (a
  measured variable) and cognitive load (the DV).
- **Recommendation:** remove the accent and lip-sync questions from the
  per-trial screen. Keep only the integrity items ("interrupted?", "volume
  changed?"), which don't reveal the manipulation.

### 1.2 Ask it once at the end, as a list of accents: **yes, with two refinements**
Your proposal matches common practice (and LEAP-Q, the standard
language-background questionnaire, which rates *extent of exposure* per
language/context; Marian, Blumenfeld & Kaushanskaya, 2007). Two refinements:

1. **Anchor it to before the study.** By the end, everyone has just heard
   both accents several times, so "how familiar are you?" is contaminated by
   the session itself. Word it as *"Before today, how often did you hear…"*.
2. **Use concrete frequency anchors, not vague ones.** "Hardly ever" vs
   "sometimes" mean different things to different people. Concrete
   frequencies compare better across participants (survey-methodology
   finding on vague quantifiers; Schaeffer, 1991). Proposed scale:

   | Never | Less than once a month | About monthly | About weekly | Daily or almost daily |
   |---|---|---|---|---|

3. **Hide the study accents among distractors.** List ~8 accents, including
   the two used in the study, so the question doesn't reveal which accents
   were manipulated. Only the two study accents are analysed.
   (The accent list is a config file; I need the two study accents from you.)

**What it's used for:** a manipulation check that the "Familiar" accent
really is more familiar to *this* participant than the "Unfamiliar" one,
and a continuous covariate in the GLMM. Participants for whom the
assignment is reversed can be flagged.

### 1.3 Also check perceived familiarity of the actual speaker
Background exposure to an accent label ("Nigerian English") isn't the same
as recognising *this speaker's* accent. The stronger manipulation check rates
the stimulus itself. See §3.

---

## 2. Background questionnaire: field by field

| Field (current) | Keep? | Why |
|---|---|---|
| Participant ID | **Keep** | pseudonymous linkage |
| Native language (free text) | **Replace** with *"Is English your first language? Yes / No"* + **if No: "Which language(s) did you grow up speaking?"** (optional, short) | L1 vs L2 listener is a major moderator of accented-speech processing. The follow-up is the one free-text field worth keeping: listeners who **share the speaker's L1** understand that accent better (interlanguage intelligibility benefit; Bent & Bradlow, 2003), and only the L1 name can detect that |
| English proficiency (CEFR) | **Keep, but only if English is not the first language** | comprehension is a DV and depends on proficiency; meaningless for L1 speakers |
| Subject area / course | **Drop** | no analysis uses it. If topic knowledge matters, ask *prior knowledge of each video topic* instead, which predicts comprehension directly (→ §6, once real topics exist) |
| — (new) Current status | **Add**, single choice: Undergraduate student / Postgraduate student / Working professional / Other | sample description (education level is a standard reporting item) |
| — (new) Highest completed qualification | **Add**, single choice: Secondary school / Bachelor's / Master's / Doctorate / Other | sample description; replaces "course" |
| — (new) Age | **Add** (number) | APA reporting standards (JARS) expect age; audiovisual speech integration and hearing change with age |
| — (new) Gender | **Add, optional** (incl. "Prefer not to say") | JARS sample description; not analysed |
| Accent familiarity | **Move to the end** (§1) | |
| Prior AR/VR experience (Yes/No) | **Keep, as 3 levels**: Never / A few times / Regularly | novelty inflates workload ratings; 3 levels cost nothing and are more informative than yes/no |
| Consent + eligibility | **Keep, as its own first step** | ethics; Phase 5 asks for a separate consent step |

Result: fewer free-text fields (1 optional instead of 3) and every item
mapped to a use.

---

## 3. Manipulation check: at the end, on the stimuli themselves

Phase 5 puts the manipulation check after the experiment (accent
familiarity, intelligibility, perceived lip-sync). That's the right place
(§1.1), but asked from memory it can't say *which* condition a rating
belongs to, because lip-sync and accent vary within the participant.

**Recommendation:** at the end, replay a **short excerpt (~8 s) of one clip
per condition cell** (4 excerpts, random order) and rate each one:

| Item | Scale | Construct and source |
|---|---|---|
| How familiar is this speaker's accent to you? | 1 Not at all – 7 Very | perceived familiarity of the actual stimulus (manipulation check, accent factor) |
| How easy was it to understand this speaker? | 1 Very easy – 9 Extremely difficult | **comprehensibility** (Munro & Derwing, 1995) |
| How strong is this speaker's accent? | 1 No accent – 9 Very strong | **accentedness** (Munro & Derwing, 1995) |
| How well did the lip movements match the speech? | 1 Not at all – 7 Perfectly | perceived lip-sync quality (manipulation check, lip-sync factor) |

**Terminology for the thesis:** "intelligibility" in the Phase 5 brief is,
in Munro & Derwing's framework, **comprehensibility** (perceived *ease*).
**Intelligibility** proper is how much is *actually understood*, which our
comprehension quiz already measures. The three are related but partly
independent: speech can be heavily accented yet highly intelligible.

Cost: about 2 minutes. Benefit: each manipulation is verified per
condition, with standard scales.

---

## 4. NASA-TLX timing and order

- **Per trial: keep.** Ratings taken right after each task differ
  systematically from a single delayed rating at the end (Schmeck et al.,
  2015). Per-trial is the more valid choice and allows within-subject
  condition comparison.
- **Order: recommend TLX *before* the comprehension quiz** (brief says
  quiz → TLX). Two reasons:
  (1) TLX is a rating of *the video*, and the closer to the video the
      better (same logic as Schmeck et al.);
  (2) taking the quiz first lets *quiz difficulty* leak into the workload
      rating (a participant who struggled on the questions may rate the
      video as more demanding).
  The cost is ~30 s more before the quiz, a small memory delay. This
  ordering argument is our reasoning, not a cited finding, so present it as
  a design rationale. **Your decision.**

---

## 5. Flow structure

| Step | Status | Notes |
|---|---|---|
| Consent (own screen) | **to add** | info summary + eligibility + consent; separate from the background form |
| Background questionnaire | **revise** (§2) | |
| Device/session checklist + audio | done | Phase 5 brief's checklist items are all covered (quiet place, seated, lighting, wired headphones, battery, device checks) |
| Preload, calibration | done | |
| **DRT practice** | **to add** | ISO 17488 procedure: practise until comfortable. Short practice clip, DRT active, with feedback ("Good, 3 of 4 dots caught"). Logged and flagged as practice, never analysed |
| **DRT baseline** | **recommended** | ISO 17488 measures DRT under load **relative to a DRT-only baseline**. ~60 s of DRT with the avatar shown paused (same visual scene, no speech). Gives each participant a baseline RT on *their own device*, which also absorbs device lag (D4.4). **Your decision** (adds ~1 min) |
| 8 × [video + DRT → TLX → quiz → integrity items] | done (order per §4) | quiz adds **per-question response time** (brief asks for it) |
| End: accent background list (§1.2) | **to add** | |
| End: per-condition excerpt ratings (§3) | **to add** | |
| Debrief | **to add** | explains the lip-sync/accent manipulation, which isn't revealed up front (standard ethics practice when the hypothesis is withheld) |

**Strict linear progression (brief):** steps already can't be skipped
(each needs its input). **To add:** the browser Back button and accidental
reloads. Back is intercepted (attempts logged). A reload mid-session ends
the session with an "interrupted, contact the researcher" screen and is
logged, rather than resuming. Resuming would break the uninterrupted-exposure
condition, and the participant's data up to that point is kept.

---

## 6. Deferred (needs the real stimuli)
- Prior-knowledge rating per video topic ("How much did you know about X
  before today?", 1–5), for comprehension analysis. Add to the wrap-up
  checklist.
- A dedicated practice clip that is not one of the 8 stimuli.
