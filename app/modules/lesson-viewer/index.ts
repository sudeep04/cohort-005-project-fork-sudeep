import type { loadLessonPage } from "./lib/load.server";
import type { computeResult } from "./lib/quiz.server";

/** What the lesson page loader hands the page: a locked preview or the full lesson. */
export type LessonPage = Awaited<ReturnType<typeof loadLessonPage>>;
export type LockedLessonPage = Extract<LessonPage, { view: "locked" }>;
export type FullLessonPage = Extract<LessonPage, { view: "full" }>;

/** What the submit-quiz intent returns once a quiz is scored. */
export type QuizResult = NonNullable<ReturnType<typeof computeResult>>;
