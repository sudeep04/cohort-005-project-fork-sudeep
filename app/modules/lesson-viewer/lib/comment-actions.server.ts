import { data } from "react-router";
import { coursePermissions } from "~/modules/permissions/course-permissions.server";
import {
  createComment,
  deleteComment,
  editComment,
} from "~/lib/comments.server";
import { defaultNotifications } from "~/lib/notifications.server";
import { db } from "~/db";
import { z } from "zod";
import { parseFormData } from "~/lib/validation";
import { getCommentById } from "./queries.server";
import type { ActionContext } from "./action-context";

const createCommentSchema = z.object({
  intent: z.literal("create-comment"),
  body: z.string(),
  parentId: z.coerce.number().int().optional(),
});

const editCommentSchema = z.object({
  intent: z.literal("edit-comment"),
  commentId: z.coerce.number().int(),
  body: z.string(),
});

const deleteCommentSchema = z.object({
  intent: z.literal("delete-comment"),
  commentId: z.coerce.number().int(),
});

type CommentIntent = "create-comment" | "edit-comment" | "delete-comment";

export async function runCommentAction(
  intent: CommentIntent,
  context: ActionContext
) {
  try {
    if (intent === "create-comment") return await createLessonComment(context);
    if (intent === "edit-comment") return editLessonComment(context);
    return await deleteLessonComment(context);
  } catch (error) {
    // Service validation failures are user-correctable; anything thrown as a
    // Response (404 below) should keep bubbling.
    if (error instanceof Error) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

async function createLessonComment({
  formData,
  currentUserId,
  lessonId,
  now,
}: ActionContext) {
  const parsed = parseFormData(formData, createCommentSchema);
  if (!parsed.success) {
    return { ok: false, error: "Enter a comment before posting." };
  }
  const created = await createComment(
    db,
    currentUserId,
    lessonId,
    parsed.data.parentId ?? null,
    parsed.data.body,
    now,
    await defaultNotifications()
  );
  if (!created.ok) return created;
  return { ok: true };
}

/**
 * Scope the id to this lesson so a comment elsewhere can't be reached by
 * posting its id to this route.
 */
function requireLessonComment(commentId: number, lessonId: number) {
  const existing = getCommentById(commentId);
  if (!existing || existing.lessonId !== lessonId) {
    throw data("Comment not found", { status: 404 });
  }
}

function editLessonComment({
  formData,
  currentUserId,
  lessonId,
  now,
}: ActionContext) {
  const parsed = parseFormData(formData, editCommentSchema);
  if (!parsed.success) {
    return { ok: false, error: "Enter a comment before saving." };
  }
  requireLessonComment(parsed.data.commentId, lessonId);
  const edited = editComment(
    db,
    parsed.data.commentId,
    currentUserId,
    parsed.data.body,
    now
  );
  if (!edited.ok) return edited;
  return { ok: true };
}

async function deleteLessonComment({
  formData,
  person,
  ref,
  currentUserId,
  lessonId,
  now,
}: ActionContext) {
  const parsed = parseFormData(formData, deleteCommentSchema);
  if (!parsed.success) {
    return { ok: false, error: "Could not delete that comment." };
  }
  requireLessonComment(parsed.data.commentId, lessonId);
  // Anyone who can view may delete their own posts; moderating someone
  // else's takes the manage capability.
  const decisions = coursePermissions.decide(person, ref);
  const canModerate = decisions.found && decisions.manage.allowed;
  const deleted = await deleteComment(
    db,
    parsed.data.commentId,
    currentUserId,
    canModerate,
    now,
    await defaultNotifications()
  );
  if (!deleted.ok) return deleted;
  return { ok: true };
}
