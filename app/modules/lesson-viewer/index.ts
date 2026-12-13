import type { loadLessonPage } from "./lib/load.server";

/** What the lesson page loader hands the page: a locked preview or the full lesson. */
export type LessonPage = Awaited<ReturnType<typeof loadLessonPage>>;
export type LockedLessonPage = Extract<LessonPage, { view: "locked" }>;
export type FullLessonPage = Extract<LessonPage, { view: "full" }>;
