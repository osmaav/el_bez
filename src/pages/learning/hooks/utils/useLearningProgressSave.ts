/**
 * useLearningProgressSave — сохранение прогресса обучения
 *
 * @description Debounce 500 мс, пропуск пустых/полностью-null состояний,
 * дедупликация, очистка таймера, логирование ошибок.
 * Ключ страницы — currentPage (корректно при активном фильтре).
 * isLoaded опционален (по умолчанию true): до загрузки прогресса запись запрещена.
 * @version 3.1.0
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
  saveProgress: (page: number, state: SavedPagePayload) => void | Promise<void>;
  questionsPerPage: number;
  isLoaded?: boolean;
}

const DEBOUNCE_MS = 500;

export function useLearningProgressSave({
  currentQuestions,
  userAnswers,
  shuffledAnswers,
  isComplete,
  currentPage,
  userId,
  saveProgress,
  questionsPerPage,
  isLoaded = true,
}: UseLearningProgressSaveOptions): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    // Прогресс ещё не загружен — писать нельзя
    if (!isLoaded) return;
    // Пустое/неинициализированное состояние не сохраняем
    if (currentQuestions.length === 0) return;
    if (userAnswers.length !== currentQuestions.length) return;
    if (shuffledAnswers.length !== currentQuestions.length) return;
    // Полностью пустая страница не перезаписывает сохранённые ответы
    if (userAnswers.every(a => a === null)) return;

    const payload: SavedPagePayload = {
      userAnswers,
      shuffledAnswers,
      isComplete,
      questionIds: currentQuestions.map(q => q.id),
    };

    const serialized = JSON.stringify(payload);
    if (lastSavedRef.current.get(currentPage) === serialized) return;

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      lastSavedRef.current.set(currentPage, serialized);
      try {
        const result = saveProgress(currentPage, payload);
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(err => {
            console.error('Ошибка сохранения прогресса обучения:', err);
          });
        }
      } catch (err) {
        console.error('Ошибка сохранения прогресса обучения:', err);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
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
