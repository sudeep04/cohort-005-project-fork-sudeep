import type { Dispatch, SetStateAction } from "react";
import type { useFetcher } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { QuizHeading } from "./quiz-heading";
import type { Quiz, QuizQuestion, SelectedAnswers } from "./quiz-types";

export function QuizForm({
  quiz,
  quizFetcher,
  isSubmitting,
  selectedAnswers,
  setSelectedAnswers,
  onSubmit,
}: {
  quiz: Quiz;
  quizFetcher: ReturnType<typeof useFetcher>;
  isSubmitting: boolean;
  selectedAnswers: SelectedAnswers;
  setSelectedAnswers: Dispatch<SetStateAction<SelectedAnswers>>;
  onSubmit: () => void;
}) {
  const allAnswered = quiz.questions.every(
    (q) => selectedAnswers[q.id] !== undefined
  );

  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <QuizHeading title={quiz.title} />
        <QuizInstructions passingScore={quiz.passingScore} />

        <quizFetcher.Form method="post" onSubmit={onSubmit}>
          <input type="hidden" name="intent" value="submit-quiz" />
          <input type="hidden" name="quizId" value={quiz.id} />

          <div className="space-y-6">
            {quiz.questions.map((question, qIndex) => (
              <QuestionField
                key={question.id}
                number={qIndex + 1}
                question={question}
                selectedOptionId={selectedAnswers[question.id]}
                onSelect={(optionId) =>
                  setSelectedAnswers((prev) => ({
                    ...prev,
                    [question.id]: optionId,
                  }))
                }
              />
            ))}
          </div>

          <SubmitRow allAnswered={allAnswered} isSubmitting={isSubmitting} />
        </quizFetcher.Form>
      </CardContent>
    </Card>
  );
}

function QuestionField({
  number,
  question,
  selectedOptionId,
  onSelect,
}: {
  number: number;
  question: QuizQuestion;
  selectedOptionId: number | undefined;
  onSelect: (optionId: number) => void;
}) {
  return (
    <div className="rounded-lg border p-4">
      <p className="mb-3 font-medium">
        {number}. {question.questionText}
      </p>
      <div className="space-y-2">
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-muted"
          >
            <input
              type="radio"
              name={`question-${question.id}`}
              value={option.id}
              checked={selectedOptionId === option.id}
              onChange={() => onSelect(option.id)}
              className="size-4 accent-primary"
            />
            <span className="text-sm">{option.optionText}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function SubmitRow({
  allAnswered,
  isSubmitting,
}: {
  allAnswered: boolean;
  isSubmitting: boolean;
}) {
  return (
    <div className="mt-6">
      <Button type="submit" disabled={!allAnswered || isSubmitting}>
        {isSubmitting ? "Submitting..." : "Submit Quiz"}
      </Button>
      {!allAnswered && (
        <p className="mt-2 text-sm text-muted-foreground">
          Please answer all questions before submitting.
        </p>
      )}
    </div>
  );
}

function QuizInstructions({ passingScore }: { passingScore: number }) {
  return (
    <p className="mb-6 text-sm text-muted-foreground">
      Answer all questions and submit. Passing score:{" "}
      {Math.round(passingScore * 100)}%.
    </p>
  );
}
