"use client";

import { useEffect, useRef, useState } from "react";
import { enqueue } from "@/lib/offlineQueue";
import { questionsForVideo } from "@/config/comprehensionQuestions";

export interface ComprehensionQuizScreenProps {
  trialId: string;
  // The trial's clip (video_id) - selects that clip's question set.
  videoId: string;
  onComplete: () => void;
}

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ComprehensionQuizScreen({ trialId, videoId, onComplete }: ComprehensionQuizScreenProps) {
  const [questions] = useState(() => questionsForVideo(videoId));
  const [index, setIndex] = useState(0);
  // Option order shuffled once per presentation (review §2.2 - the correct
  // answer was always option 1, a guessable position bias). The shown order
  // and the picked position are logged alongside the answer.
  const [optionOrders] = useState(() => questions.map((q) => shuffled(q.options)));
  const question = questions[index];
  const presentedOptions = optionOrders[index];
  // Select-then-Next (a double tap used to answer the next question too).
  // Response time (Phase 5 brief): from the frame the question is shown
  // (stamped in requestAnimationFrame after render) to the FINAL choice -
  // the Next tap's event timestamp, same clock as everything else. Time to
  // first selection and the number of changes are logged alongside it.
  const [selected, setSelected] = useState<number | null>(null);
  const shownAtRef = useRef<number | null>(null);
  const firstSelectAtRef = useRef<number | null>(null);
  const changesRef = useRef(0);
  useEffect(() => {
    shownAtRef.current = null;
    firstSelectAtRef.current = null;
    changesRef.current = 0;
    const raf = requestAnimationFrame(() => {
      shownAtRef.current = performance.now();
    });
    return () => cancelAnimationFrame(raf);
  }, [index]);

  function choose(position: number, eventTimeStamp: number) {
    if (firstSelectAtRef.current === null) firstSelectAtRef.current = eventTimeStamp;
    else if (position !== selected) changesRef.current++;
    setSelected(position);
  }

  function confirm(eventTimeStamp: number) {
    if (selected === null) return;
    const shownAt = shownAtRef.current;
    const chosen = presentedOptions[selected];
    const correct = question.correct;
    enqueue("/api/comprehension-responses", {
      trial_id: trialId,
      question_index: index,
      question_text: question.text,
      selected_answer: chosen,
      correct_answer: correct,
      is_correct: chosen === correct,
      presented_options: presentedOptions,
      selected_position: selected,
      response_time_ms: shownAt !== null ? Math.max(0, eventTimeStamp - shownAt) : undefined,
      first_selection_ms:
        shownAt !== null && firstSelectAtRef.current !== null
          ? Math.max(0, firstSelectAtRef.current - shownAt)
          : undefined,
      answer_changes: changesRef.current,
    });

    setSelected(null);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
    } else {
      onComplete();
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: 24, color: "white", textAlign: "center" }}>
      <p style={{ fontSize: 14, color: "#999" }}>
        About the video you just watched &middot; Question {index + 1} of {questions.length}
      </p>
      <h2 style={{ marginBottom: 24 }}>{question.text}</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {presentedOptions.map((option, i) => (
          <button
            key={option}
            type="button"
            aria-pressed={selected === i}
            onClick={(e) => choose(i, e.timeStamp)}
            style={{ padding: 16, background: selected === i ? "#3f7a3f" : "#333340" }}
          >
            {option}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={selected === null}
        onClick={(e) => confirm(e.timeStamp)}
        style={{ marginTop: 24, width: "100%" }}
      >
        {index + 1 < questions.length ? "Next" : "Continue"}
      </button>
    </div>
  );
}
