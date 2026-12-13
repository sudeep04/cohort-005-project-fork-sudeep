import { data } from "react-router";
import { coursePermissions } from "~/modules/permissions/course-permissions.server";
import { toggleBookmark } from "~/lib/bookmarks.server";
import { saveNote } from "~/lib/notes.server";
import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { db } from "~/db";
import { quizzes } from "~/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { parseFormData, parseParams } from "~/lib/validation";
import {
  INTENT_CAPABILITY,
  lessonIdParamsSchema,
  lessonRef,
} from "./lesson-ref";
import { markLessonComplete } from "./queries.server";
import { computeResult } from "./quiz.server";
import { runCommentAction } from "./comment-actions.server";
import type { ActionContext } from "./action-context";

const saveNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write something before saving your note.")
    .max(
      MAX_NOTE_LENGTH,
      `Your note is over ${MAX_NOTE_LENGTH.toLocaleString("en")} characters, so it was not saved.`
    ),
});

export async function runLessonAction(
  params: { slug: string; lessonId: string },
  request: Request,
  now: Date
) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  // Every intent checks its own capability here — loader guards don't protect
  // actions. The ref includes the lesson, so a lesson from another course (or
  // a malformed id) is a 404.
  const capability =
    typeof intent === "string" ? INTENT_CAPABILITY[intent] : undefined;
  if (!capability) {
    throw data("Invalid action", { status: 400 });
  }
  const ref = lessonRef(params);
  const { person } = await coursePermissions.requireCapability(
    request,
    capability,
    ref
  );
  const context: ActionContext = {
    formData,
    person,
    ref,
    currentUserId: person.id,
    lessonId: parseParams(params, lessonIdParamsSchema).lessonId,
    now,
  };

  if (
    intent === "create-comment" ||
    intent === "edit-comment" ||
    intent === "delete-comment"
  ) {
    return runCommentAction(intent, context);
  }
  if (intent === "toggle-bookmark") {
    const bookmarked = toggleBookmark(
      db,
      context.currentUserId,
      context.lessonId,
      now
    );
    return { ok: true, bookmarked };
  }
  if (intent === "save-note") return saveLessonNote(context);
  if (intent === "mark-complete") {
    markLessonComplete(context.currentUserId, context.lessonId, now);
    return { success: true };
  }
  if (intent === "submit-quiz") return submitQuiz(context);

  throw data("Invalid action", { status: 400 });
}

function saveLessonNote({
  formData,
  currentUserId,
  lessonId,
  now,
}: ActionContext) {
  const parsed = parseFormData(formData, saveNoteSchema);
  if (!parsed.success) {
    return { ok: false, error: parsed.errors.body };
  }
  const saved = saveNote(db, currentUserId, lessonId, parsed.data.body, now);
  if (!saved.ok) return saved;
  return { ok: true };
}

const submitQuizSchema = z.object({
  quizId: z.coerce.number().int().positive(),
});

/** An id from a "question-{questionId}" field name or its chosen option. */
const answerIdSchema = z.coerce.number().int().positive();

function submitQuiz({ formData, currentUserId, lessonId }: ActionContext) {
  const parsed = parseFormData(formData, submitQuizSchema);
  if (!parsed.success) {
    throw data("Invalid quiz ID", { status: 400 });
  }
  const { quizId } = parsed.data;
  // Scope the quiz to this lesson so a quiz elsewhere can't be reached by
  // posting its id to this route.
  const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
  if (!quiz || quiz.lessonId !== lessonId) {
    throw data("Quiz not found", { status: 404 });
  }

  const result = computeResult(
    currentUserId,
    quizId,
    collectSelectedAnswers(formData)
  );
  if (!result) {
    throw data("Failed to score quiz", { status: 500 });
  }

  return { quizResult: result };
}

/** Form fields named "question-{questionId}" carry the chosen optionId. */
function collectSelectedAnswers(formData: FormData) {
  const selectedAnswers: Record<number, number> = {};
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("question-")) continue;
    const questionId = answerIdSchema.safeParse(key.replace("question-", ""));
    const optionId = answerIdSchema.safeParse(value);
    if (questionId.success && optionId.success) {
      selectedAnswers[questionId.data] = optionId.data;
    }
  }
  return selectedAnswers;
}
