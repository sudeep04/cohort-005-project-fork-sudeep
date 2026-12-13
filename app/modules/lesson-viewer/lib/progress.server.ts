import {
  getLessonProgress,
  getLessonProgressForCourse,
  markLessonInProgress,
  getLastWatchPosition,
  calculateWatchProgress,
} from "./queries.server";

type LessonProgressView = {
  lessonStatus: string | null;
  lastWatchPosition: number;
  watchProgress: number;
  lessonProgressMap: Record<number, string>;
};

export const NO_PROGRESS: LessonProgressView = {
  lessonStatus: null,
  lastWatchPosition: 0,
  watchProgress: 0,
  lessonProgressMap: {},
};

/**
 * Marks the lesson in progress (viewing it counts), then reads back the
 * person's progress across the course and their place in the video.
 */
export function getProgress(
  userId: number,
  courseId: number,
  lesson: {
    id: number;
    videoUrl: string | null;
    durationMinutes: number | null;
  }
): LessonProgressView {
  markLessonInProgress(userId, lesson.id);
  const progress = getLessonProgress(userId, lesson.id);

  const lessonProgressMap: Record<number, string> = {};
  for (const record of getLessonProgressForCourse(userId, courseId)) {
    lessonProgressMap[record.lessonId] = record.status;
  }

  return {
    lessonStatus: progress?.status ?? null,
    lessonProgressMap,
    ...getWatchState(userId, lesson),
  };
}

function getWatchState(
  userId: number,
  lesson: {
    id: number;
    videoUrl: string | null;
    durationMinutes: number | null;
  }
) {
  if (!lesson.videoUrl) return { lastWatchPosition: 0, watchProgress: 0 };
  const lastWatchPosition = getLastWatchPosition(userId, lesson.id);
  const videoDurationSeconds = (lesson.durationMinutes ?? 0) * 60;
  const watchProgress =
    videoDurationSeconds > 0
      ? calculateWatchProgress(userId, lesson.id, videoDurationSeconds)
      : 0;
  return { lastWatchPosition, watchProgress };
}
