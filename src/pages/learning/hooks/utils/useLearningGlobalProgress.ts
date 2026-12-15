/**
 * useLearningGlobalProgress — глобальный прогресс по разделу
 *
 * @description Отвеченные вопросы считаются по ID, поэтому активный фильтр
 * не подмешивает в числитель ответы страниц, отсутствующих в выборке.
 * @version 2.0.0
 */

import { useMemo } from 'react';
import type { Question } from '@/types';

export interface SavedPageState {
  userAnswers: (number | number[] | null)[];
  questionIds?: number[];
}

export interface GlobalProgress {
  answered: number;
  total: number;
  percentage: number;
}

interface UseLearningGlobalProgressOptions {
  savedStates: Record<number, SavedPageState>;
  filteredQuestions: Question[];
  /** Полный список раздела: fallback для старых сохранений без questionIds */
  questions?: Question[];
  questionsPerPage?: number;
}

export function useLearningGlobalProgress({
  savedStates,
  filteredQuestions,
  questions,
  questionsPerPage = 10,
}: UseLearningGlobalProgressOptions): GlobalProgress {
  return useMemo(() => {
    const total = filteredQuestions.length;
    if (total === 0) return { answered: 0, total: 0, percentage: 0 };

    // questionId -> отвечен; страницы по возрастанию,
    // более позднее сохранение перезаписывает раннее (учитывает сброс прогресса)
    const answeredById = new Map<number, boolean>();

    const pages = Object.keys(savedStates)
      .map(Number)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);

    for (const page of pages) {
      const state = savedStates[page];
      if (!state?.userAnswers) continue;

      const ids =
        state.questionIds ??
        questions
          ?.slice((page - 1) * questionsPerPage, page * questionsPerPage)
          .map(q => q.id);

      if (!ids) continue;

      state.userAnswers.forEach((answer, idx) => {
        const id = ids[idx];
        if (id !== undefined) answeredById.set(id, answer !== null);
      });
    }

    const answered = filteredQuestions.reduce(
      (acc, q) => acc + (answeredById.get(q.id) === true ? 1 : 0),
      0,
    );

    const percentage = Math.max(0, Math.min(100, Math.round((answered / total) * 100)));

    return { answered, total, percentage };
  }, [savedStates, filteredQuestions, questions, questionsPerPage]);
}

export default useLearningGlobalProgress;
