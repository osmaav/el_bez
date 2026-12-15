/**
 * useLearningProgressSave — сохранение прогресса обучения
 *
 * @description Пишет состояние страницы только после загрузки прогресса
 * и только для непустого набора вопросов: исключает затирание сохранённых
 * ответов пустым состоянием при маунте/перезагрузке. Дедуплицирует записи.
 * @version 3.0.0
 */

import { useEffect, useRef } from 'react';
import type { Question } from '@/types';

export interface SavedPagePayload {
  userAnswers: (number | number[] | null)[];
  shuffledAnswers: number[][];
  isComplete: boolean;
  questionIds: number[];
}

interface UseLearningProgressSaveOptions {
  currentQuestions: Question[];
  userAnswers: (number | number[] | null)[];
  shuffledAnswers: number[][];
  isComplete: boolean;
  currentPage: number;
  userId?: string;
  saveProgress: (page: number, state: SavedPagePayload) => void;
  questionsPerPage: number;
  isLoaded: boolean;
}

export function useLearningProgressSave({
  currentQuestions,
  userAnswers,
  shuffledAnswers,
  isComplete,
  currentPage,
  userId,
  saveProgress,
  questionsPerPage,
  isLoaded,
}: UseLearningProgressSaveOptions): void {
  const lastSavedRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    // Прогресс ещё не загружен — писать нечего и нельзя
    if (!isLoaded) return;
    // Пустое/неинициализированное состояние не сохраняем
    if (currentQuestions.length === 0) return;
    if (userAnswers.length !== currentQuestions.length) return;
    if (shuffledAnswers.length !== currentQuestions.length) return;

    const payload: SavedPagePayload = {
      userAnswers,
      shuffledAnswers,
      isComplete,
      questionIds: currentQuestions.map(q => q.id),
    };

    const serialized = JSON.stringify(payload);
    if (lastSavedRef.current.get(currentPage) === serialized) return;
    lastSavedRef.current.set(currentPage, serialized);

    saveProgress(currentPage, payload);
  }, [
    isLoaded,
    currentQuestions,
    userAnswers,
    shuffledAnswers,
    isComplete,
    currentPage,
    userId,
    saveProgress,
    questionsPerPage,
  ]);
}

export default useLearningProgressSave;
