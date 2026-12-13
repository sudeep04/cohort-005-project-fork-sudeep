import type {
  CourseRef,
  coursePermissions,
} from "~/modules/permissions/course-permissions.server";

/** What every action intent works from, once its capability is checked. */
export type ActionContext = {
  formData: FormData;
  person: Awaited<
    ReturnType<typeof coursePermissions.requireCapability>
  >["person"];
  ref: CourseRef;
  currentUserId: number;
  lessonId: number;
  /** When the request arrived; every write in the intent is stamped with it. */
  now: Date;
};
