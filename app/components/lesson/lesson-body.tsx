import { Card, CardContent } from "~/components/ui/card";
import { LessonNote } from "~/components/lesson-note";
import { YouTubePlayer } from "~/components/youtube-player";
import type { FullLessonPage } from "~/modules/lesson-viewer";
import { useAutoplay } from "./use-autoplay";

export function LessonBody({
  lesson,
  contentHtml,
  lastWatchPosition,
  watchProgress,
  enrolled,
  currentUserId,
  note,
}: Pick<
  FullLessonPage,
  | "lesson"
  | "contentHtml"
  | "lastWatchPosition"
  | "watchProgress"
  | "enrolled"
  | "currentUserId"
  | "note"
>) {
  return (
    <>
      <LessonVideo
        lesson={lesson}
        lastWatchPosition={lastWatchPosition}
        watchProgress={watchProgress}
        trackingEnabled={enrolled && !!currentUserId}
      />

      {/* Note — under the video, so the Student can write while they watch */}
      {currentUserId && <LessonNote key={lesson.id} note={note} />}

      {/* Lesson Content */}
      {contentHtml && (
        <div
          className="prose prose-neutral dark:prose-invert mb-8 max-w-none"
          // oxlint-disable-next-line react/no-danger -- the instructor wrote this Markdown
          dangerouslySetInnerHTML={{ __html: contentHtml }}
        />
      )}

      {!contentHtml && !lesson.videoUrl && (
        <Card className="mb-8">
          <CardContent className="py-12 text-center text-muted-foreground">
            No content has been added to this lesson yet.
          </CardContent>
        </Card>
      )}
    </>
  );
}

function LessonVideo({
  lesson,
  lastWatchPosition,
  watchProgress,
  trackingEnabled,
}: Pick<FullLessonPage, "lesson" | "lastWatchPosition" | "watchProgress"> & {
  trackingEnabled: boolean;
}) {
  const [autoplay, toggleAutoplay] = useAutoplay();
  if (!lesson.videoUrl) return null;

  return (
    <YouTubePlayer
      videoUrl={lesson.videoUrl}
      lessonId={lesson.id}
      title={lesson.title}
      startPosition={lastWatchPosition}
      durationMinutes={lesson.durationMinutes}
      watchProgress={watchProgress}
      trackingEnabled={trackingEnabled}
      autoplay={autoplay}
      onToggleAutoplay={toggleAutoplay}
    />
  );
}
