import type { FullLessonPage } from "~/modules/lesson-viewer";

export type Quiz = NonNullable<FullLessonPage["quiz"]>;
export type QuizQuestion = Quiz["questions"][number];

export type QuizResult = {
  attemptId: number;
  score: number;
  passed: boolean;
  grade: string;
  totalCorrect: number;
  totalQuestions: number;
  questionResults: Array<{
    questionId: number;
    correct: boolean;
    selectedOptionId: number | null;
    correctOptionId: number | null;
  }>;
};

export type SelectedAnswers = Record<number, number>;
