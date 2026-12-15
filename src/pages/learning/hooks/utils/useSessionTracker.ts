/**
 * useSessionTracker - Хук для работы с SessionTracker в обучении
 *
 * @description Управление SessionTracker: создание по ключу сессии,
 * запись ответов, завершение сессии с записью в статистику.
 * finishSession() сохраняет сессию, если в ней есть хотя бы один ответ,
 * иначе отменяет — пустые сессии в статистику не попадают.
 * @version 2.0.0
 */

import { useRef, useEffect, useCallback } from 'react';
import type { Question, SectionType } from '@/types';
import { SessionTracker } from '@/services/statisticsService';

interface UseSessionTrackerOptions {
  /** Текущий раздел */
  currentSection: SectionType;
  /** Вопросы текущей страницы */
  currentQuestions: Question[];
  /** Ответы пользователя */
  userAnswers: (number | number[] | null)[];
  /** Перемешанные ответы */
  shuffledAnswers: number[][];
  /** Доступные вопросы */
  questions: Question[];
  /** Базовый обработчик выбора ответа */
  onAnswerSelect: (questionIndex: number, answerIndex: number | number[]) => void;
  /** Ключ сессии: страница + ID вопросов + счётчик сбросов */
  sessionKey: string;
}

interface UseSessionTrackerReturn {
  /** SessionTracker ref */
  sessionTrackerRef: React.MutableRefObject<SessionTracker | null>;
  /** Обработчик записи ответа с трекингом */
  handleAnswerWithTracking: (questionIndex: number, answerIndex: number | number[]) => void;
  /** Завершение сессии с записью в статистику (пустая сессия отменяется) */
  finishSession: () => void;
  /** Отмена сессии без записи */
  cancelSession: () => void;
}

export function useSessionTracker({
  currentSection,
  currentQuestions,
  userAnswers,
  shuffledAnswers,
  questions,
  onAnswerSelect,
  sessionKey,
}: UseSessionTrackerOptions): UseSessionTrackerReturn {
  const sessionTrackerRef = useRef<SessionTracker | null>(null);
  const lastKeyRef = useRef<string | null>(null);

  // Новый SessionTracker на каждую сессию (страница / сброс)
  useEffect(() => {
    if (!sessionKey || questions.length === 0) return;
    if (lastKeyRef.current === sessionKey) return;
    lastKeyRef.current = sessionKey;
    sessionTrackerRef.current = new SessionTracker(currentSection, 'learning');
  }, [sessionKey, currentSection, questions.length]);

  // Завершение сессии: пишем в статистику только непустую сессию
  const finishSession = useCallback(() => {
    const tracker = sessionTrackerRef.current;
    if (!tracker) return;

    const stats = tracker.getStats();
    if (stats && stats.totalQuestions > 0) {
      tracker.finish();
    } else {
      tracker.cancel();
    }
    sessionTrackerRef.current = null;
  }, []);

  // Отмена сессии без записи
  const cancelSession = useCallback(() => {
    if (sessionTrackerRef.current) {
      sessionTrackerRef.current.cancel();
      sessionTrackerRef.current = null;
    }
  }, []);

  // Запись ответа в SessionTracker
  const handleAnswerWithTracking = useCallback((
    questionIndex: number,
    answerIndex: number | number[]
  ) => {
    onAnswerSelect(questionIndex, answerIndex);

    const question = currentQuestions[questionIndex];
    if (!sessionTrackerRef.current || !question) return;

    const correctAns = question.correct;
    const correctAnswers: number[] = Array.isArray(correctAns)
      ? correctAns.flatMap(n => typeof n === 'number' ? [n] : [])
      : [correctAns].flatMap(n => typeof n === 'number' ? [n] : []);
    const expectedCount = correctAnswers.length;
    const isSelectedAll = Array.isArray(answerIndex) && answerIndex.length >= expectedCount;

    if (expectedCount === 1 || isSelectedAll) {
      const shuffledArr = shuffledAnswers[questionIndex] || [];
      const shuffledIndices: number[] = Array.isArray(answerIndex)
        ? answerIndex.flatMap(idx => {
          const val = shuffledArr[idx];
          return val != null ? [val] : [];
        })
        : [shuffledArr[answerIndex as number]].flatMap(val => val != null ? [val] : []);

      sessionTrackerRef.current.recordAnswer(
        question.id,
        question.ticket,
        shuffledIndices,
        correctAnswers,
        0
      );
    }

    // Завершение сессии если все вопросы отвечены
    const newUserAnswers = [...userAnswers];
    newUserAnswers[questionIndex] = answerIndex;
    const allAnswered = newUserAnswers.every((a) =>
      a !== null && (Array.isArray(a) ? a.length > 0 : true)
    );

    if (allAnswered && sessionTrackerRef.current) {
      // Дозаписываем неполные множественные ответы
      newUserAnswers.forEach((userAnswer, idx) => {
        if (userAnswer === null) return;
        const q = currentQuestions[idx];
        if (!q) return;

        const correctAnsArr = q.correct;
        const correctAns: number[] = Array.isArray(correctAnsArr)
          ? correctAnsArr.flatMap(n => typeof n === 'number' ? [n] : [])
          : [correctAnsArr].flatMap(n => typeof n === 'number' ? [n] : []);
        const expCount = correctAns.length;
        const userAnsArray = Array.isArray(userAnswer) ? userAnswer : [userAnswer];

        if (expCount > 1 && userAnsArray.length < expCount && userAnsArray.length > 0) {
          const shuffledArr = shuffledAnswers[idx] || [];
          const shuffledIdx: number[] = userAnsArray.flatMap(i => {
            const val = shuffledArr[i];
            return val != null ? [val] : [];
          });
          sessionTrackerRef.current?.recordAnswer(q.id, q.ticket, shuffledIdx, correctAns, 0);
        }
      });

      finishSession();
    }
  }, [currentQuestions, userAnswers, shuffledAnswers, onAnswerSelect, finishSession]);

  return {
    sessionTrackerRef,
    handleAnswerWithTracking,
    finishSession,
    cancelSession,
  };
}

export default useSessionTracker;
