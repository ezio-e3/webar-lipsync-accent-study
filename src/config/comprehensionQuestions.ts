// Comprehension questions per stimulus clip, keyed by the clip's video_id
// (the researcher's original filename, see stimulusConfig.json). Each clip
// is its own topic, so each has its own question set. Option order is
// shuffled per presentation at runtime, so write `correct` as the answer
// text and list options in any order.
//
// Content: researcher-written from OpenStax Psychology 2e, Section 2.2
// (CC BY 4.0 - attribute in the thesis). PLACEHOLDER_QUESTIONS are only a
// fallback for a clip without a set.
export interface ComprehensionQuestion {
  text: string;
  options: string[];
  correct: string;
}

export const QUESTIONS_BY_VIDEO: Record<string, ComprehensionQuestion[]> = {
  g1: [
    {
      text: "Why can observer bias occur without deliberate dishonesty?",
      options: [
        "Observers may unconsciously interpret behaviour in ways that fit their expectations.",
        "Observers are expected to adjust findings when behaviour is difficult to classify.",
        "Observers usually wait for participants to explain their actions before recording anything.",
        "Observers normally use their own criteria because consistency matters less.",
      ],
      correct: "Observers may unconsciously interpret behaviour in ways that fit their expectations.",
    },
    {
      text: "How do clear behavioural criteria help reduce observer bias?",
      options: [
        "They allow each observer to decide independently what behaviour should count.",
        "They reduce the amount of personal judgement required when behaviour is recorded.",
        "They prevent observers from comparing their classifications once an observation has ended.",
        "They make participants behave more consistently across observations.",
      ],
      correct: "They reduce the amount of personal judgement required when behaviour is recorded.",
    },
    {
      text: "What does inter-rater reliability allow researchers to assess?",
      options: [
        "Whether participants understand the purpose of the study before observation begins.",
        "Whether different observers record and classify the same behaviour consistently.",
        "Whether the observed behaviour can be caused by a particular experimental variable.",
        "Whether a study's findings can automatically be generalised to a larger population.",
      ],
      correct: "Whether different observers record and classify the same behaviour consistently.",
    },
    {
      text: "What might frequent disagreement between observers suggest?",
      options: [
        "The participants probably changed their behaviour because they were being observed.",
        "The study contains too many observers to produce useful behavioural information.",
        "The behavioural criteria may be unclear or interpreted differently by observers.",
        "The behaviour is too complex to be studied through observation.",
      ],
      correct: "The behavioural criteria may be unclear or interpreted differently by observers.",
    },
    {
      text: "Why does the lecture recommend comparing observations from multiple observers?",
      options: [
        "It can reveal whether differences in records result from inconsistent interpretation.",
        "It ensures that observers never have expectations about the research question.",
        "It allows researchers to control the circumstances in which behaviour occurs.",
        "It removes the need to define the behaviour being recorded in advance.",
      ],
      correct: "It can reveal whether differences in records result from inconsistent interpretation.",
    },
    {
      text: "What is the purpose of combining clear criteria with inter-rater reliability?",
      options: [
        "To establish that every observation is completely free from human error.",
        "To determine whether participants behaved naturally in every research setting.",
        "To reduce and identify inconsistencies caused by how behaviour is recorded.",
        "To guarantee that observations can be generalised to every population.",
      ],
      correct: "To reduce and identify inconsistencies caused by how behaviour is recorded.",
    },
  ],
  g2: [
    {
      text: "Why can archival research provide access to large amounts of information without direct interaction with participants?",
      options: [
        "Researchers examine records or data sets that were already collected.",
        "Researchers can recreate missing information by interviewing every person represented.",
        "Researchers only examine records from people who have agreed to join the new study.",
        "Researchers collect new information from each person before examining existing records.",
      ],
      correct: "Researchers examine records or data sets that were already collected.",
    },
    {
      text: "Why could academic records be useful for investigating factors associated with completing a college education?",
      options: [
        "They may record completion time, grades, course loads, and extracurricular involvement.",
        "They show that students experienced similar educational conditions.",
        "They contain information that was collected specifically for the current research question.",
        "They explain directly why individual students succeeded or struggled.",
      ],
      correct: "They may record completion time, grades, course loads, and extracurricular involvement.",
    },
    {
      text: "What important limitation follows from researchers having no control over what information was originally collected?",
      options: [
        "Researchers need to recruit new participants when an existing record is incomplete.",
        "Researchers cannot add an important variable that was never in the original records.",
        "Archival records are unsuitable for studying relationships between variables.",
        "Records are discarded when their original purpose differs from the current study.",
      ],
      correct: "Researchers cannot add an important variable that was never in the original records.",
    },
    {
      text: "Why might archival research require less time and money than collecting comparable information directly?",
      options: [
        "Researchers can use information that already exists instead of recruiting people and gathering it again.",
        "Researchers can guarantee that existing records contain every measure needed for the new study.",
        "Researchers do not need to consider whether the existing information is relevant to their question.",
        "Researchers can change the original records before analysing them.",
      ],
      correct: "Researchers can use information that already exists instead of recruiting people and gathering it again.",
    },
    {
      text: "Why can comparing records from different sources be difficult?",
      options: [
        "Different sources may contain information collected using different procedures.",
        "Different sources usually contain too few participants to compare.",
        "Archival research is normally limited to a single source of records.",
        "Records from different sources rarely contain enough information for psychological research.",
      ],
      correct: "Different sources may contain information collected using different procedures.",
    },
    {
      text: "What should researchers do before relying on an existing data set for a research question?",
      options: [
        "Determine whether the available information is suitable and consistent enough to address the question.",
        "Assume that a large amount of existing information will answer any research question.",
        "Replace records that do not contain the variables needed for the intended analysis.",
        "Collect new information from every person before using any existing records.",
      ],
      correct: "Determine whether the available information is suitable and consistent enough to address the question.",
    },
  ],
  g4_degraded: [
    {
      text: "Why can cross-sectional research examine age differences without requiring researchers to wait for participants to grow older?",
      options: [
        "Different age groups are studied during the same period of time.",
        "The same participants are measured repeatedly until every age is represented.",
        "Researchers remove generational differences before collecting the data.",
        "Participants are followed until they reach the oldest age in the study.",
      ],
      correct: "Different age groups are studied during the same period of time.",
    },
    {
      text: "What is the main practical advantage of a cross-sectional design described in the lecture?",
      options: [
        "It allows age groups to be compared without maintaining the study for many years.",
        "It keeps participants within a single generation.",
        "It provides detailed information about how each individual changes over many years.",
        "It avoids the need to recruit separate groups of participants.",
      ],
      correct: "It allows age groups to be compared without maintaining the study for many years.",
    },
    {
      text: "Why can a difference between younger and older participants be difficult to interpret?",
      options: [
        "Their generations may have grown up under different social and cultural conditions.",
        "Participants measured at the same point in time are difficult to compare.",
        "Older participants tend to provide less accurate research information.",
        "Younger participants have fewer relevant life experiences to draw on than older participants.",
      ],
      correct: "Their generations may have grown up under different social and cultural conditions.",
    },
    {
      text: "What alternative explanation does the same-sex marriage example provide for differences between age groups?",
      options: [
        "People become less supportive as they age, regardless of their social environment.",
        "Older people may have developed their attitudes under a different social climate.",
        "Younger people are always more affected by research questions than older people.",
        "Attitudes toward marriage cannot be measured reliably across different age groups.",
      ],
      correct: "Older people may have developed their attitudes under a different social climate.",
    },
    {
      text: "Why can a cross-sectional study not establish from the same-sex marriage example that people become less supportive as they age?",
      options: [
        "It compares different people from different generations rather than following the same individuals.",
        "It follows the same people but measures their attitudes only once every decade.",
        "It measures attitudes only among older participants and excludes younger participants.",
        "It prevents researchers from identifying differences between age groups.",
      ],
      correct: "It compares different people from different generations rather than following the same individuals.",
    },
    {
      text: "Why would longitudinal research be better suited to addressing the cohort explanation?",
      options: [
        "It follows the same individuals over time, reducing concern that generation differences explain the results.",
        "It compares more age groups during the same period, increasing the number of cohorts.",
        "It avoids measuring attitudes because attitudes change too quickly to study longitudinally.",
        "It ensures that participants from different generations have identical social experiences.",
      ],
      correct: "It follows the same individuals over time, reducing concern that generation differences explain the results.",
    },
  ],
  g5_degraded: [
    {
      text: "Why does longitudinal research allow researchers to examine changes within individuals?",
      options: [
        "The same people are measured repeatedly as they reach different ages.",
        "Different age groups are compared after being measured only once.",
        "Researchers select a new group whenever participants reach a later age.",
        "Participants from different generations are given identical social experiences.",
      ],
      correct: "The same people are measured repeatedly as they reach different ages.",
    },
    {
      text: "Why can longitudinal research be useful when studying risk factors for disease?",
      options: [
        "Large groups can be followed to see which characteristics are linked with later outcomes.",
        "Researchers can control the factors that influence the development of disease.",
        "Researchers can identify the cause of disease from a single measurement.",
        "Researchers can avoid following participants once the initial characteristics have been recorded.",
      ],
      correct: "Large groups can be followed to see which characteristics are linked with later outcomes.",
    },
    {
      text: "What problem with age comparisons is reduced when researchers follow the same people over time?",
      options: [
        "Differences between generations may otherwise be mistaken for effects of ageing.",
        "Older participants may always provide less accurate information than younger participants.",
        "Different age groups cannot be measured at the same time during a longitudinal study.",
        "Age related changes cannot be studied unless participants belong to different generations.",
      ],
      correct: "Differences between generations may otherwise be mistaken for effects of ageing.",
    },
    {
      text: "Why does comparing younger and older people at one point in time create a cohort problem?",
      options: [
        "The age groups may have grown up under different social and cultural conditions.",
        "The younger and older groups are necessarily measured using different variables.",
        "Each age group contains participants who have already completed the same number of assessments.",
        "The groups cannot provide information about their characteristics at the time of measurement.",
      ],
      correct: "The age groups may have grown up under different social and cultural conditions.",
    },
    {
      text: "Why is attrition particularly important in a longitudinal study?",
      options: [
        "Those who leave may differ from those who stay, changing the make-up of the sample.",
        "Participants who remain tend to be more representative than the original sample.",
        "Attrition prevents researchers from measuring the same individuals more than once.",
        "Attrition reduces the need to check whether the sample represents the population.",
      ],
      correct: "Those who leave may differ from those who stay, changing the make-up of the sample.",
    },
    {
      text: "Why do longitudinal researchers often recruit large numbers of participants at the beginning?",
      options: [
        "They expect that some participants will drop out before the study is completed.",
        "They need participants from many different generations.",
        "They want to avoid collecting repeated information from individual participants.",
        "They expect larger samples to reduce the need for repeated measurements.",
      ],
      correct: "They expect that some participants will drop out before the study is completed.",
    },
  ],
  f2: [
    {
      text: "According to the lecture, why does scientific research rely on empirical evidence rather than intuition?",
      options: [
        "Empirical evidence is grounded in observations that can be examined repeatedly.",
        "Empirical evidence prevents researchers from changing explanations over time.",
        "Empirical evidence depends mainly on the authority of experienced researchers.",
        "Empirical evidence guarantees that every psychological claim is correct.",
      ],
      correct: "Empirical evidence is grounded in observations that can be examined repeatedly.",
    },
    {
      text: "Why does the example of someone crying illustrate a problem for psychologists?",
      options: [
        "Observable behaviour usually reveals the exact reason behind it.",
        "The same observable behaviour can have different possible underlying reasons.",
        "People who display emotional behaviour usually refuse to participate in research.",
        "Behaviour is hard for psychologists to observe when a person is experiencing strong emotion.",
      ],
      correct: "The same observable behaviour can have different possible underlying reasons.",
    },
    {
      text: "Why are systematic methods especially important when studying infants?",
      options: [
        "Infants tend to provide less detailed answers than adult participants.",
        "Infants cannot explain the reasons for their behaviour themselves.",
        "Infants are generally excluded from psychological research involving behaviour.",
        "Infants are studied mainly when researchers already know the likely explanation.",
      ],
      correct: "Infants cannot explain the reasons for their behaviour themselves.",
    },
    {
      text: "How does scientific research help psychology deal with preconceived ideas?",
      options: [
        "It preserves widely accepted explanations until most people reject them.",
        "It allows researchers to test explanations against observations and revise them.",
        "It replaces personal experience with the opinions of recognised authorities.",
        "It prevents researchers from considering explanations that conflict with tradition.",
      ],
      correct: "It allows researchers to test explanations against observations and revise them.",
    },
    {
      text: "According to the lecture, why might research be useful when deciding whether to fund a programme?",
      options: [
        "Research can show which programmes and features are linked with better outcomes.",
        "Research shows that programmes with appealing goals tend to succeed.",
        "Research allows decision makers to ignore differences between programmes.",
        "Research shows that effective programmes tend to produce the same outcomes everywhere.",
      ],
      correct: "Research can show which programmes and features are linked with better outcomes.",
    },
    {
      text: "What distinction does the lecture make between facts and opinions?",
      options: [
        "Facts are widely accepted beliefs, whereas opinions come from individual researchers.",
        "Facts are personal judgements, whereas opinions are based on repeated observations.",
        "Facts are observable realities, whereas opinions may or may not be accurate judgements.",
        "Facts and opinions differ only in how confidently people express them.",
      ],
      correct: "Facts are observable realities, whereas opinions may or may not be accurate judgements.",
    },
  ],
  f3: [
    {
      text: "Why does the lecture describe deductive and inductive reasoning as working together in science?",
      options: [
        "One begins with general ideas and the other builds general ideas from observations.",
        "Both begin with general ideas and avoid using observations to test them.",
        "Both begin with observations but produce completely different kinds of data.",
        "One is used only after researchers have rejected every existing theory.",
      ],
      correct: "One begins with general ideas and the other builds general ideas from observations.",
    },
    {
      text: "What happens when researchers use deductive reasoning to test a hypothesis?",
      options: [
        "They begin with observations and create a broad explanation from them.",
        "They start with a general idea and predict what should be observed if it is true.",
        "They gather observations first and form a hypothesis from them afterwards.",
        "They treat a logical conclusion as correct before any evidence has been gathered.",
      ],
      correct: "They start with a general idea and predict what should be observed if it is true.",
    },
    {
      text: "Why can a deductive argument still produce a wrong conclusion?",
      options: [
        "The observations used in deduction can never be examined empirically.",
        "The researchers may use too many observations when testing the hypothesis.",
        "The starting hypothesis may be incorrect even though the reasoning is logical.",
        "Deductive reasoning requires researchers to use broad generalisations that cannot be tested.",
      ],
      correct: "The starting hypothesis may be incorrect even though the reasoning is logical.",
    },
    {
      text: "What does the fruit example demonstrate about inductive reasoning?",
      options: [
        "Several supporting observations can still lead to a generalisation that is too broad.",
        "Inductive reasoning tends to be reliable when observations are made directly.",
        "A single clear observation can be enough to establish a general explanation.",
        "Observations drawn from several examples are not suitable for building generalisations.",
      ],
      correct: "Several supporting observations can still lead to a generalisation that is too broad.",
    },
    {
      text: "Why are case studies closely associated with inductive reasoning in the lecture?",
      options: [
        "They begin with hypotheses that researchers test under controlled conditions.",
        "They gather extensive observations and use them to identify patterns and new ideas.",
        "They avoid observations so that researchers can concentrate on existing theories.",
        "They rely mainly on logical conclusions derived from already established hypotheses.",
      ],
      correct: "They gather extensive observations and use them to identify patterns and new ideas.",
    },
    {
      text: "Why does experimental research place greater emphasis on deductive reasoning?",
      options: [
        "Researchers begin with hypotheses and test predictions derived from those ideas.",
        "Researchers collect observations before forming predictions about them.",
        "Researchers develop theories after observing a wide range of behaviour.",
        "Researchers use experiments mainly to construct broad generalisations from examples.",
      ],
      correct: "Researchers begin with hypotheses and test predictions derived from those ideas.",
    },
  ],
  f4_degraded: [
    {
      text: "Why are case studies particularly useful when researchers investigate rare characteristics?",
      options: [
        "They allow in-depth study of something that would be hard to investigate in a large group.",
        "They show how unusual characteristics are distributed across the population.",
        "They allow researchers to determine whether rare characteristics actually occur in most people.",
        "They provide more representative evidence because fewer individuals are selected.",
      ],
      correct: "They allow in-depth study of something that would be hard to investigate in a large group.",
    },
    {
      text: "What produces the main strength of the case study approach?",
      options: [
        "Researchers can examine a particular case in considerable depth.",
        "Researchers can compare many different populations during one study.",
        "Researchers can remove unusual characteristics from the individuals studied.",
        "Researchers can determine whether findings apply automatically to everyone.",
      ],
      correct: "Researchers can examine a particular case in considerable depth.",
    },
    {
      text: "Why does the detailed nature of a case study create a problem for generalisation?",
      options: [
        "Detailed information is harder to collect from people with common characteristics.",
        "The people studied may be unusual and therefore unlike most of the population.",
        "Generalisation requires researchers to study several cases at the same time.",
        "Researchers must avoid applying any finding from one person to another person.",
      ],
      correct: "The people studied may be unusual and therefore unlike most of the population.",
    },
    {
      text: "What does the term generalising mean in the lecture?",
      options: [
        "Using detailed findings about one person to explain only that person's behaviour.",
        "Collecting several observations from one unusual case over an extended period.",
        "Applying findings from a research project to a larger population.",
        "Comparing one case study with another study that uses the same research method.",
      ],
      correct: "Applying findings from a research project to a larger population.",
    },
    {
      text: "Why can a case study provide extensive information without providing strong evidence about the average person?",
      options: [
        "The case may contain characteristics that distinguish it from most people.",
        "Case studies usually contain less information than studies involving large groups.",
        "Researchers cannot observe unusual characteristics closely enough during a case study.",
        "The information collected in a case study cannot be used to develop explanations.",
      ],
      correct: "The case may contain characteristics that distinguish it from most people.",
    },
    {
      text: "When does the lecture suggest that limited generalisability becomes a serious concern?",
      options: [
        "When researchers want to understand a rare phenomenon in considerable depth.",
        "When researchers want to use one case to draw conclusions about a broad population.",
        "When researchers collect detailed information from an individual over an extended period.",
        "When researchers use a case study to develop explanations about a particular phenomenon.",
      ],
      correct: "When researchers want to use one case to draw conclusions about a broad population.",
    },
  ],
  f6_degraded: [
    {
      text: "Why does a researcher remain unobtrusive during naturalistic observation?",
      options: [
        "To increase the amount of control over when and where behaviour occurs.",
        "To reduce the chance that being observed will change the behaviour being studied.",
        "To ensure that every participant performs the same behaviour during observation.",
        "To make it possible to determine which variable causes a particular behaviour.",
      ],
      correct: "To reduce the chance that being observed will change the behaviour being studied.",
    },
    {
      text: "What does the police car example illustrate about naturalistic observation?",
      options: [
        "People may behave differently when they become aware that they are being observed.",
        "Police presence has little effect on how carefully people drive.",
        "Driving behaviour cannot be examined accurately outside controlled conditions.",
        "Naturalistic observation gives researchers good control over environmental influences.",
      ],
      correct: "People may behave differently when they become aware that they are being observed.",
    },
    {
      text: "Why can naturalistic observation have greater ecological validity than a controlled setting?",
      options: [
        "It allows researchers to eliminate all factors that influence behaviour.",
        "It allows behaviour to be studied in circumstances that are more realistic.",
        "It guarantees that participants will behave identically across different settings.",
        "It allows researchers to manipulate behaviour without participants noticing.",
      ],
      correct: "It allows behaviour to be studied in circumstances that are more realistic.",
    },
    {
      text: "Why might a researcher spend a long period waiting without collecting useful observations?",
      options: [
        "Naturalistic observation gives the researcher limited control over when the behaviour occurs.",
        "Naturalistic observation requires researchers to observe behaviours that occur repeatedly.",
        "Naturalistic observation prevents researchers from studying behaviour in realistic environments.",
        "Naturalistic observation requires participants to complete the same task before observation.",
      ],
      correct: "Naturalistic observation gives the researcher limited control over when the behaviour occurs.",
    },
    {
      text: "What is the trade-off between realism and control described in the lecture?",
      options: [
        "More realistic observation can come with less control over the factors affecting behaviour.",
        "More realistic observation usually requires less time and money than controlled research.",
        "Greater control makes behaviour more natural because participants forget they are being studied.",
        "Greater realism allows researchers to determine cause and effect without experimental manipulation.",
      ],
      correct: "More realistic observation can come with less control over the factors affecting behaviour.",
    },
    {
      text: "Why can comparisons between multiple observers help strengthen naturalistic observation?",
      options: [
        "They show whether different observers recorded behaviour consistently.",
        "They guarantee that observers will never have expectations about the research.",
        "They give researchers greater control over when the observed behaviour occurs.",
        "They allow researchers to replace natural settings with controlled environments.",
      ],
      correct: "They show whether different observers recorded behaviour consistently.",
    },
  ],
};

// Which of each clip's 6 questions are shown (0-based indices into the
// sets above). Researcher's decision 2026-10-08 (TECHNICAL_DECISIONS §20):
// originally 3 per clip, chosen to (1) be answerable ONLY from that clip - several
// segments overlap (g4/g5 both explain the cohort problem and longitudinal
// designs; f6/g1 both cover multiple observers; f3/f4 both cover case
// studies), and an overlap inside one condition cell (g4/g5) would inflate
// that cell's comprehension; (2) prefer the clip's specific examples, which
// are harder to answer from general knowledge; (3) spread across the clip.
// 3 is the most every clip supports: g5 has only 3 questions not answerable
// from g4. The full sets stay here (e.g. for the pilot check of whether
// items can be guessed without watching).
// 2 questions per clip from 2026-10-19 (researcher's decision, to shorten
// the session; TECHNICAL_DECISIONS §32). Each clip's previous 3rd question
// was dropped; the first two are unchanged and always shown first, in the
// same order, so sessions before and after the change are compared on the
// same 16 items (analyse question_index 0-1 only). Dropped 3rd items, for
// the record: f2 4, f3 5, f4_degraded 5, f6_degraded 4, g1 3, g2 4,
// g4_degraded 2, g5_degraded 5.
export const SELECTED_QUESTIONS: Record<string, [number, number]> = {
  f2: [1, 2], // crying example, infants
  f3: [1, 3], // deduction to test a hypothesis, fruit example
  f4_degraded: [0, 2], // rare characteristics, unusual cases vs population
  f6_degraded: [1, 3], // police car example, waiting for behaviour
  g1: [0, 1], // observer bias without dishonesty, clear criteria
  g2: [1, 2], // academic records example, no control over collected info
  // Researcher's request 2026-10-08: no question on the same-sex marriage
  // example (both Q4 and Q5 use it).
  g4_degraded: [0, 1], // same-period design, practical advantage
  g5_degraded: [1, 4], // disease risk factors, attrition
};

export const PLACEHOLDER_QUESTIONS: ComprehensionQuestion[] = [
  { text: "What is the capital of France?", options: ["Paris", "Lyon", "Marseille", "Nice"], correct: "Paris" },
  { text: "What is the capital of Ecuador?", options: ["Quito", "Guayaquil", "Lima", "Bogotá"], correct: "Quito" },
  { text: "What is the capital of Liberia?", options: ["Monrovia", "Accra", "Freetown", "Abuja"], correct: "Monrovia" },
];

export function questionsForVideo(videoId: string): ComprehensionQuestion[] {
  const set = QUESTIONS_BY_VIDEO[videoId];
  if (!set || set.length === 0) return PLACEHOLDER_QUESTIONS;
  const selected = SELECTED_QUESTIONS[videoId];
  return selected ? selected.map((i) => set[i]) : set;
}
