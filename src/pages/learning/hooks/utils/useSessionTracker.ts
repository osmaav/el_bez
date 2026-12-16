/**
 * useSessionTracker - трекер захода обучения
 *
 * @description Один трекер на заход раздела: живёт между страницами,
 * завершается с записью в статистику при «Завершить», полном сбросе,
 * смене раздела и размонтировании вкладки (уход в «Статистику» и др.).
 * @version 3.0.0
 */

import { useRef, useEffect, useCallback } from 'react';
import type { Question, SectionType } from '@/types';
import { SessionTracker } from '@/services/statisticsService';

interface UseSessionTrackerOptions {
  currentSection: SectionType;
  currentQuestions: Question[];
  userAnswers: (number | number[] | null)[];
  shuffledAnswers: number[][];
  questions: Question[];
  onAnswerSelect: (questionIndex: number, answerIndex: number | number[]) => void;
  /** Ключ захода: раздел + счётчик сбросов (без страницы) */
  sessionKey: string;
}

interface UseSessionTrackerReturn {
  sessionTrackerRef: React.MutableRefObject<SessionTracker | null>;
  handleAnswerWithTracking: (questionIndex: number, answerIndex: number | number[]) => void;
  finishSession: () => void;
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

  const closeTracker = useCallback((mode: 'finish' | 'cancel') => {
    const tracker = sessionTrackerRef.current;
    if (!tracker) return;
    const stats = tracker.getStats();
    if (mode === 'finish' && stats && stats.totalQuestions > 0) {
      tracker.finish();
    } else {
      tracker.cancel();
    }
    sessionTrackerRef.current = null;
  }, []);

  // Новый заход: смена ключа (раздел/сброс) закрывает предыдущий с записью
  useEffect(() => {
    if (!sessionKey || questions.length === 0) return;
    if (lastKeyRef.current === sessionKey) return;
    lastKeyRef.current = sessionKey;
    closeTracker('finish');
    sessionTrackerRef.current = new SessionTracker(currentSection, 'learning');
  }, [sessionKey, currentSection, questions.length, closeTracker]);

  // Уход с вкладки «Обучение»: заход фиксируется в статистике до монтирования статистики
  useEffect(() => () => {
    closeTracker('finish');
  }, [closeTracker]);

  const finishSession = useCallback(() => closeTracker('finish'), [closeTracker]);
  const cancelSession = useCallback(() => closeTracker('cancel'), [closeTracker]);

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

    // Дозапись неполных множественных ответов при завершении страницы;
    // сам заход НЕ завершаем — он продолжается на следующих страницах
    const newUserAnswers = [...userAnswers];
    newUserAnswers[questionIndex] = answerIndex;
    const allAnswered = newUserAnswers.every((a) =>
      a !== null && (Array.isArray(a) ? a.length > 0 : true)
    );

    if (allAnswered && sessionTrackerRef.current) {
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
    }
  }, [currentQuestions, userAnswers, shuffledAnswers, onAnswerSelect]);

  return {
    sessionTrackerRef,
    handleAnswerWithTracking,
    finishSession,
    cancelSession,
  };
}

export default useSessionTracker;
