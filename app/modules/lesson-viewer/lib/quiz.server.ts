import { db } from "~/db";
import {
  quizzes,
  quizQuestions,
  quizOptions,
  quizAttempts,
  quizAnswers,
} from "~/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";

export function getQuizByLessonId(lessonId: number) {
  return db.select().from(quizzes).where(eq(quizzes.lessonId, lessonId)).get();
}

export function getQuizWithQuestions(quizId: number) {
  const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
  if (!quiz) return null;

  const questions = db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(quizQuestions.position)
    .all();

  const options =
    questions.length === 0
      ? []
      : db
          .select()
          .from(quizOptions)
          .where(
            inArray(
              quizOptions.questionId,
              questions.map((q) => q.id)
            )
          )
          .all();
  const questionsWithOptions = questions.map((question) => ({
    ...question,
    options: options.filter((o) => o.questionId === question.id),
  }));

  return { ...quiz, questions: questionsWithOptions };
}

export function getBestAttempt(userId: number, quizId: number) {
  return db
    .select()
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.userId, userId), eq(quizAttempts.quizId, quizId))
    )
    .orderBy(desc(quizAttempts.score))
    .limit(1)
    .get();
}

export function calculateGrade(score: number): string {
  if (score >= 0.9) return "A";
  if (score >= 0.8) return "B";
  if (score >= 0.7) return "C";
  if (score >= 0.6) return "D";
  return "F";
}

export type QuestionResult = {
  questionId: number;
  correct: boolean;
  selectedOptionId: number | null;
  correctOptionId: number | null;
};

/** Question types whose correct answer is a single option. */
const SINGLE_ANSWER_TYPES = new Set(["multiple_choice", "true_false"]);

/** The first correct option of each question, in one query. */
function findCorrectOptionIds(questionIds: number[]) {
  const correctOptionIds = new Map<number, number>();
  if (questionIds.length === 0) return correctOptionIds;
  const rows = db
    .select({ id: quizOptions.id, questionId: quizOptions.questionId })
    .from(quizOptions)
    .where(
      and(
        inArray(quizOptions.questionId, questionIds),
        eq(quizOptions.isCorrect, true)
      )
    )
    .orderBy(quizOptions.id)
    .all();
  for (const row of rows) {
    if (!correctOptionIds.has(row.questionId)) {
      correctOptionIds.set(row.questionId, row.id);
    }
  }
  return correctOptionIds;
}

function gradeQuestion(
  question: { id: number; questionType: string },
  selected: number | undefined,
  correctOptionIds: Map<number, number>
): QuestionResult {
  if (!selected) {
    return {
      questionId: question.id,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    };
  }
  const correctOptionId = SINGLE_ANSWER_TYPES.has(question.questionType)
    ? (correctOptionIds.get(question.id) ?? null)
    : null;
  return {
    questionId: question.id,
    correct: selected === correctOptionId,
    selectedOptionId: selected,
    correctOptionId,
  };
}

function saveAttempt({
  userId,
  quizId,
  scoreValue,
  passed,
  questionResults,
}: {
  userId: number;
  quizId: number;
  scoreValue: number;
  passed: boolean;
  questionResults: QuestionResult[];
}) {
  return db.transaction((tx) => {
    const attempt = tx
      .insert(quizAttempts)
      .values({
        userId,
        quizId,
        score: scoreValue,
        passed,
      })
      .returning()
      .get();

    const answers = questionResults.flatMap((result) =>
      result.selectedOptionId === null
        ? []
        : [
            {
              attemptId: attempt.id,
              questionId: result.questionId,
              selectedOptionId: result.selectedOptionId,
            },
          ]
    );
    if (answers.length > 0) tx.insert(quizAnswers).values(answers).run();
    return attempt;
  });
}

export function computeResult(
  userId: number,
  quizId: number,
  selectedAnswers: Record<number, number>
) {
  try {
    const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
    if (!quiz) {
      console.error("quiz not found");
      return null;
    }

    const questions = db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(quizQuestions.position)
      .all();

    const correctOptionIds = findCorrectOptionIds(questions.map((q) => q.id));
    const questionResults = questions.map((q) =>
      gradeQuestion(q, selectedAnswers[q.id], correctOptionIds)
    );
    const correct = questionResults.filter((r) => r.correct).length;
    const total = questions.length;

    const scoreValue = total > 0 ? correct / total : 0;
    const passed = scoreValue > 0.7;
    const grade = calculateGrade(scoreValue);
    const attempt = saveAttempt({
      userId,
      quizId,
      scoreValue,
      passed,
      questionResults,
    });

    return {
      attemptId: attempt.id,
      score: scoreValue,
      passed,
      grade,
      totalCorrect: correct,
      totalQuestions: total,
      questionResults,
    };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export type LessonQuiz = {
  id: number;
  title: string;
  passingScore: number;
  questions: Array<{
    id: number;
    questionText: string;
    questionType: string;
    position: number;
    options: Array<{ id: number; optionText: string }>;
  }>;
};

/** The quiz on a lesson, with the answers stripped, and the person's best attempt. */
export function getLessonQuiz(lessonId: number, userId: number | null) {
  const quizRecord = getQuizByLessonId(lessonId);
  let quiz: LessonQuiz | null = null;
  let bestAttempt: { score: number; passed: boolean } | null = null;
  if (!quizRecord) return { quiz, bestAttempt };

  const quizData = getQuizWithQuestions(quizRecord.id);
  if (quizData) {
    // Strip isCorrect from options so answers aren't leaked to the client
    quiz = {
      id: quizData.id,
      title: quizData.title,
      passingScore: quizData.passingScore,
      questions: quizData.questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        questionType: q.questionType,
        position: q.position,
        options: q.options.map((o) => ({
          id: o.id,
          optionText: o.optionText,
        })),
      })),
    };
  }

  const best = userId ? getBestAttempt(userId, quizRecord.id) : undefined;
  if (best) {
    bestAttempt = { score: best.score, passed: best.passed };
  }
  return { quiz, bestAttempt };
}
