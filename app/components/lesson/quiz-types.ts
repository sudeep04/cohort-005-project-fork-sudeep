import type { FullLessonPage, QuizResult } from "~/modules/lesson-viewer";

export type { QuizResult };

export type Quiz = NonNullable<FullLessonPage["quiz"]>;
export type QuizQuestion = Quiz["questions"][number];

export type SelectedAnswers = Record<number, number>;
