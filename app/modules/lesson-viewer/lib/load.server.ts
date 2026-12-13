import { data } from "react-router";
import {
  coursePermissions,
  type DenialReason,
} from "~/modules/permissions/course-permissions.server";
import { isBookmarked } from "~/lib/bookmarks.server";
import { getNote } from "~/lib/notes.server";
import { db } from "~/db";
import { renderMarkdown } from "~/lib/markdown.server";
import { lessonIdParamsSchema, lessonRef } from "./lesson-ref";
import { parseParams } from "~/lib/validation";
import {
  getCourseWithDetails,
  getLessonById,
  getModuleById,
  getUserById,
} from "./queries.server";
import { getLessonThread, renderThread } from "./thread.server";
import { getLessonQuiz } from "./quiz.server";
import {
  findNeighbours,
  flattenCourseLessons,
  toCurriculum,
} from "../navigation";
import { getProgress, NO_PROGRESS } from "./progress.server";

export async function loadLessonPage(
  params: { slug: string; lessonId: string },
  request: Request
) {
  // Not found covers an unknown course, a malformed lesson id, and a lesson
  // from another course.
  const decisions = await coursePermissions.getCourseDecisions(
    request,
    lessonRef(params)
  );
  if (!decisions.found) {
    throw data("Lesson not found", { status: 404 });
  }

  const { course, view } = decisions;
  const { lessonId } = parseParams(params, lessonIdParamsSchema);

  const courseWithDetails = getCourseWithDetails(course.id);
  const lesson = getLessonById(lessonId);
  const mod = lesson ? getModuleById(lesson.moduleId) : undefined;
  if (!courseWithDetails || !lesson || !mod) {
    throw data("Lesson not found", { status: 404 });
  }

  const outline = {
    course: {
      id: courseWithDetails.id,
      title: courseWithDetails.title,
      slug: courseWithDetails.slug,
    },
    curriculum: toCurriculum(courseWithDetails.modules),
    module: { id: mod.id, title: mod.title },
  };

  // Someone who can't view the content gets the lesson's title, its module and
  // the course outline — never the body, video or quiz — plus the reason, so
  // the page can show the right call to action.
  if (!view.allowed) {
    const lockedReason: DenialReason = view.reason;
    return {
      view: "locked" as const,
      ...outline,
      lesson: { id: lesson.id, title: lesson.title },
      enrolled: decisions.enrolled,
      lockedReason,
    };
  }

  return {
    view: "full" as const,
    ...outline,
    ...(await loadViewableLesson(decisions, courseWithDetails, lesson)),
  };
}

type ViewableDecisions = Extract<
  Awaited<ReturnType<typeof coursePermissions.getCourseDecisions>>,
  { found: true }
>;

// Everything here is behind the can-view-content bar: comments, Bookmarks
// and Notes are confidential to the course.
async function loadViewableLesson(
  { course, person, enrolled, take, manage }: ViewableDecisions,
  courseWithDetails: NonNullable<ReturnType<typeof getCourseWithDetails>>,
  lesson: NonNullable<ReturnType<typeof getLessonById>>
) {
  const currentUserId = person?.id ?? null;
  const lessonId = lesson.id;

  // Progress is recorded only for people who can take the course, so a
  // Student under a Country Lock gets none.
  const progress =
    currentUserId && take.allowed
      ? getProgress(currentUserId, course.id, lesson)
      : NO_PROGRESS;

  const instructor = getUserById(course.instructorId);
  const comments = await renderThread(getLessonThread(lessonId));
  const bookmarked = currentUserId
    ? isBookmarked(db, currentUserId, lessonId)
    : false;
  const note = currentUserId ? getNote(db, currentUserId, lessonId) : undefined;
  const contentHtml = lesson.content
    ? await renderMarkdown(lesson.content)
    : null;

  return {
    lesson,
    contentHtml,
    ...progress,
    enrolled,
    currentUserId,
    ...findNeighbours(flattenCourseLessons(courseWithDetails), lessonId),
    ...getLessonQuiz(lessonId, currentUserId),
    comments,
    canModerate: manage.allowed,
    instructorName: instructor?.name ?? "your instructor",
    bookmarked,
    note: note ? { body: note.body, updatedAt: note.updatedAt } : null,
  };
}
