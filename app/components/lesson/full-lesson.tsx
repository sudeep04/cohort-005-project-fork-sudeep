import { useFetcher } from "react-router";
import { CommentThread } from "~/components/comment-thread";
import type { FullLessonPage } from "~/modules/lesson-viewer";
import { CurriculumSidebar } from "./curriculum-sidebar";
import { LessonBreadcrumb } from "./lesson-breadcrumb";
import { LessonHeader } from "./lesson-header";
import { LessonBody } from "./lesson-body";
import { LessonCompletion } from "./lesson-completion";
import { LessonPager } from "./lesson-pager";
import { QuizSection } from "./quiz-section";

export function FullLesson({ data }: { data: FullLessonPage }) {
  const { course, lesson, enrolled, currentUserId } = data;
  const canTakeLesson = enrolled && currentUserId !== null;

  return (
    <div className="flex">
      <CurriculumSidebar
        course={course}
        curriculum={data.curriculum}
        currentLessonId={lesson.id}
        lessonProgressMap={data.lessonProgressMap}
        enrolled={enrolled}
      />

      <div className="flex-1 p-6 lg:p-8">
        <LessonBreadcrumb
          course={course}
          mod={data.module}
          lessonTitle={lesson.title}
        />

        <div className="mx-auto max-w-4xl">
          <LessonHeader {...data} />
          <LessonBody {...data} />
          {canTakeLesson && <LessonQuiz {...data} />}
          {canTakeLesson && <LessonCompletion {...data} />}

          {/* Questions & Discussion — confidential to people with access */}
          <CommentThread
            comments={data.comments}
            currentUserId={currentUserId}
            canModerate={data.canModerate}
            canPost
            instructorName={data.instructorName}
          />

          <LessonPager {...data} />
        </div>
      </div>
    </div>
  );
}

function LessonQuiz({
  lesson,
  quiz,
  bestAttempt,
}: Pick<FullLessonPage, "lesson" | "quiz" | "bestAttempt">) {
  const quizFetcher = useFetcher({ key: `quiz-${lesson.id}` });
  if (!quiz) return null;

  return (
    <QuizSection
      quiz={quiz}
      bestAttempt={bestAttempt}
      quizResult={quizFetcher.data?.quizResult ?? null}
      quizFetcher={quizFetcher}
      isSubmitting={quizFetcher.state !== "idle"}
    />
  );
}
