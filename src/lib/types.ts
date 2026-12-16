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
};
