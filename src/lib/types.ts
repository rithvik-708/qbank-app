export type Option = { label: string; text: string; is_correct?: boolean };
export type Media = {
  url: string;
  placement: "stem" | "explanation" | "popup";
  caption?: string;
  width?: number;
  height?: number;
};
export type Highlight = { start: number; end: number };

export type Question = {
  id: number;
  external_qid: string | null;
  subject: string | null;
  system_tag: string | null;
  stem_md: string;
  options_json: Option[];
  explanation_md: string | null;
  media_json: Media[];
};

export type Attempt = {
  question_id: number;
  selected_label: string | null;
  is_correct: boolean | null;
  is_flagged: boolean;
  crossed_out_labels: string[];
  highlights_json: Highlight[];
  time_spent_sec: number;
};

export type QuizSession = {
  id: string;
  user_id: string;
  deck_id: number | null;
  mode: "tutor" | "timed";
  question_ids: number[];
  duration_sec: number | null;
  started_at: string;
  completed_at: string | null;
  kind: SessionKind;
  exam_id: string | null;
  block_no: number | null;
  scratchpad: string;
};

export type SessionKind = "block" | "exam" | "practice";
export type BlockStatus = "all" | "unused" | "incorrect" | "flagged" | "omitted";

/** Per-option answer counts across all users (latest answer per user and question). */
export type AnswerStats = { total: number; counts: Record<string, number> };

export type Folder = { id: number; name: string; n: number };
export type Note = {
  id: number;
  folder_id: number | null;
  title: string;
  body_md: string;
  source_question_id: number | null;
  updated_at: string;
};

export type Flashcard = {
  id: number;
  deck: string;
  front_md: string;
  back_md: string;
  image_url: string | null;
  source_question_id: number | null;
  due: string;
  state: number; // 0 new, 1 learning, 2 review, 3 relearning
};

export type PracticeExam = {
  id: string;
  name: string;
  block_count: number;
  block_size: number;
  minutes_per_block: number;
  created_at: string;
  completed_at: string | null;
};

export type StudyPlan = {
  exam_date: string; // YYYY-MM-DD
  hours_per_day: number;
  questions_per_hour: number;
  rest_days: number[]; // 0 = Sunday … 6 = Saturday
};
