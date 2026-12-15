/**
 * useLearningProgressSave — сохранение прогресса обучения
 *
 * @description Debounce 500 мс с принудительным flush при смене контекста
 * (страница/раздел) и при размонтировании: ответы не теряются при быстрых
 * переходах. Пустые состояния не перезаписывают сохранённые ответы.
 * @version 3.2.0
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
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
  /** Токен контекста сохранения (раздел): смена вызывает flush отложенной записи */
  sectionToken?: string;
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
  sectionToken = '',
}: UseLearningProgressSaveOptions): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<Map<number, string>>(new Map());
  const mountedRef = useRef(true);
  const contextTokenRef = useRef('');

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  const contextToken = `${sectionToken}:${currentPage}`;

  // Layout-эффект обновляет токен ДО cleanup отложенной записи
  useLayoutEffect(() => {
    contextTokenRef.current = contextToken;
  }, [contextToken]);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!isLoaded) return;
    if (currentQuestions.length === 0) return;
    if (userAnswers.length !== currentQuestions.length) return;
    if (shuffledAnswers.length !== currentQuestions.length) return;
    if (userAnswers.every(a => a === null)) return;

    const payload: SavedPagePayload = {
      userAnswers,
      shuffledAnswers,
      isComplete,
      questionIds: currentQuestions.map(q => q.id),
    };

    const serialized = JSON.stringify(payload);
    if (lastSavedRef.current.get(currentPage) === serialized) return;

    const write = () => {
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
    };

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      write();
    }, DEBOUNCE_MS);

    return () => {
      if (!timerRef.current) return;
      clearTimeout(timerRef.current);
      timerRef.current = null;
      // Unmount или смена контекста (раздел/страница) — пишем сразу
      if (!mountedRef.current || contextTokenRef.current !== contextToken) {
        write();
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
    contextToken,
  ]);
}

export default useLearningProgressSave;
