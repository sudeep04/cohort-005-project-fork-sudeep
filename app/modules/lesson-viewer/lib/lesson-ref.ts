import { z } from "zod";
import type {
  Capability,
  CourseRef,
} from "~/modules/permissions/course-permissions.server";

/**
 * The course named by this route's slug, through this lesson. A lesson in
 * another course, or a malformed lesson id, counts as not found.
 */
export function lessonRef(params: {
  slug: string;
  lessonId: string;
}): CourseRef {
  return { slug: params.slug, lessonId: params.lessonId };
}

/**
 * What each action intent needs: comments, Bookmarks and Notes need view;
 * progress and quizzes need take. Moderating Discussions (deleting someone
 * else's post) additionally needs manage, checked in the delete intent.
 */
export const INTENT_CAPABILITY: Record<string, Capability | undefined> = {
  "create-comment": "view",
  "edit-comment": "view",
  "delete-comment": "view",
  "toggle-bookmark": "view",
  "save-note": "view",
  "mark-complete": "take",
  "submit-quiz": "take",
};

/**
 * The lesson id from the route, as a number. Parse it only after the
 * permission check: that check already 404s a malformed id.
 */
export const lessonIdParamsSchema = z.object({
  lessonId: z.coerce.number().int().positive(),
});
