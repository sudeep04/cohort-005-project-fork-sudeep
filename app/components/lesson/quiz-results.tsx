import { CheckCircle2, RotateCcw, Trophy, XCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { QuizHeading } from "./quiz-heading";
import type { Quiz, QuizQuestion, QuizResult } from "./quiz-types";

export function QuizResults({
  quiz,
  quizResult,
  onRetake,
}: {
  quiz: Quiz;
  quizResult: QuizResult;
  onRetake: () => void;
}) {
  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <QuizHeading title={quiz.title} />
        <ResultSummary quizResult={quizResult} />

        <div className="space-y-4">
          {quiz.questions.map((question, qIndex) => (
            <QuestionResultItem
              key={question.id}
              number={qIndex + 1}
              question={question}
              result={quizResult.questionResults.find(
                (r) => r.questionId === question.id
              )}
            />
          ))}
        </div>

        {!quizResult.passed && (
          <div className="mt-6">
            <Button variant="outline" onClick={onRetake}>
              <RotateCcw className="mr-2 size-4" />
              Retake Quiz
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ResultSummary({ quizResult }: { quizResult: QuizResult }) {
  return (
    <div
      className={`mb-6 rounded-lg p-4 ${quizResult.passed ? "bg-green-50 dark:bg-green-950" : "bg-red-50 dark:bg-red-950"}`}
    >
      <div className="flex items-center gap-3">
        {quizResult.passed ? (
          <Trophy className="size-8 text-green-600" />
        ) : (
          <XCircle className="size-8 text-red-600" />
        )}
        <div>
          <p
            className={`text-lg font-semibold ${quizResult.passed ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}
          >
            {quizResult.passed ? "You passed!" : "Not quite — try again!"}
          </p>
          <p className="text-sm text-muted-foreground">
            Score: {quizResult.totalCorrect}/{quizResult.totalQuestions} (
            {Math.round(quizResult.score * 100)}%) — Grade: {quizResult.grade}
          </p>
        </div>
      </div>
    </div>
  );
}

type QuestionResult = QuizResult["questionResults"][number];

function QuestionResultItem({
  number,
  question,
  result,
}: {
  number: number;
  question: QuizQuestion;
  result: QuestionResult | undefined;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="mb-2 flex items-start gap-2">
        {result?.correct ? (
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
        ) : (
          <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" />
        )}
        <p className="font-medium">
          {number}. {question.questionText}
        </p>
      </div>
      <div className="ml-7 space-y-1">
        {question.options.map((option) => (
          <OptionResult
            key={option.id}
            optionText={option.optionText}
            isSelected={result?.selectedOptionId === option.id}
            isCorrect={result?.correctOptionId === option.id}
            answeredWrong={!result?.correct}
          />
        ))}
      </div>
    </div>
  );
}

function OptionResult({
  optionText,
  isSelected,
  isCorrect,
  answeredWrong,
}: {
  optionText: string;
  isSelected: boolean;
  isCorrect: boolean;
  answeredWrong: boolean;
}) {
  let className = "text-sm";
  if (isCorrect) className += " font-medium text-green-700 dark:text-green-400";
  else if (isSelected && answeredWrong)
    className += " text-red-600 dark:text-red-400 line-through";
  return (
    <p className={className}>
      {isCorrect ? "✓ " : isSelected ? "✗ " : "  "}
      {optionText}
    </p>
  );
}
