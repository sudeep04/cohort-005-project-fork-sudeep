import { Link } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { FullLessonPage } from "~/modules/lesson-viewer";

const PAGER_LINK =
  "flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground";

function PagerLabel({ caption, title }: { caption: string; title: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{caption}</div>
      <div className="font-medium text-foreground">{title}</div>
    </div>
  );
}

export function LessonPager({
  course,
  prevLesson,
  nextLesson,
}: Pick<FullLessonPage, "course" | "prevLesson" | "nextLesson">) {
  return (
    <div className="flex items-center justify-between border-t pt-6">
      {prevLesson ? (
        <Link
          to={`/courses/${course.slug}/lessons/${prevLesson.id}`}
          className={PAGER_LINK}
        >
          <ChevronLeft className="size-4" />
          <PagerLabel caption="Previous" title={prevLesson.title} />
        </Link>
      ) : (
        <div />
      )}

      {nextLesson ? (
        <Link
          to={`/courses/${course.slug}/lessons/${nextLesson.id}`}
          className={`${PAGER_LINK} text-right`}
        >
          <PagerLabel caption="Next" title={nextLesson.title} />
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <Link to={`/courses/${course.slug}`} className={PAGER_LINK}>
          <PagerLabel caption="Back to" title={course.title} />
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}
