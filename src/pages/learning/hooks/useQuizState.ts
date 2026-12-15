/**
 * useQuizState — хук для управления состоянием викторины
 *
 * @description savedStates — только seed при смене страницы/набора вопросов.
 * Снимок ищется по ID вопросов среди всех страниц (ключ страницы мог отличаться
 * при сохранении с фильтром), поддержка legacy-снимков без questionIds.
 * @version 4.2.0
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type { Question } from '@/types';
import { shuffleArray } from '../utils/shuffle';
import { useQuizStats } from './utils';
import { useAnswerSources } from './utils';

export interface QuizState {
  currentQuestions: Question[];
  shuffledAnswers: number[][];
  userAnswers: (number | number[] | null)[];
  isComplete: boolean;
  questionIds?: number[];
}

export interface QuestionState {
  userAnswers: (number | number[] | null)[];
  shuffledAnswers: number[][];
  isComplete: boolean;
  questionIds?: number[];
}

interface UseQuizStateOptions {
  questions: Question[];
  savedStates?: Record<number, QuestionState>;
  questionsPerPage: number;
  currentPage: number;
  isLoaded?: boolean;
}

interface UseQuizStateReturn {
  quizState: QuizState;
  stats: ReturnType<typeof useQuizStats>;
  handleAnswerSelect: (questionIndex: number, answerIndex: number | number[]) => void;
  resetQuiz: () => QuizState;
  setQuizState: (state: QuizState) => void;
  showSources: Record<number, boolean>;
  toggleSource: (questionIndex: number) => void;
}

/** Поиск снимка по составу вопросов: точное совпадение ID, затем надмножество */
function findSavedByQuestions(
  states: Record<number, QuestionState> | undefined,
  ids: number[],
): QuestionState | undefined {
  if (!states) return undefined;
  const pages = Object.keys(states).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  let superset: QuestionState | undefined;
  for (const page of pages) {
    const state = states[page];
    const savedIds = state?.questionIds;
    if (!savedIds || savedIds.length === 0) continue;
    if (savedIds.length === ids.length && savedIds.every((id, idx) => id === ids[idx])) {
      return state;
    }
    if (ids.every(id => savedIds.includes(id))) superset = state;
  }
  return superset;
}

export function useQuizState({
  questions,
  savedStates,
  questionsPerPage,
  currentPage,
  isLoaded = true,
}: UseQuizStateOptions): UseQuizStateReturn {
  const { showSources, toggleSource, hideAllSources } = useAnswerSources();

  const [quizState, setQuizStateState] = useState<QuizState>({
    currentQuestions: [],
    shuffledAnswers: [],
    userAnswers: [],
    isComplete: false,
  });

  const savedStatesRef = useRef(savedStates);
  useEffect(() => {
    savedStatesRef.current = savedStates;
  }, [savedStates]);

  const initKeyRef = useRef<string | null>(null);

  const stats = useQuizStats({
    questions: quizState.currentQuestions,
    userAnswers: quizState.userAnswers,
    shuffledAnswers: quizState.shuffledAnswers,
  });

  const initializeQuestions = useCallback(() => {
    if (questions.length === 0 || !isLoaded) return;

    const startIndex = (currentPage - 1) * questionsPerPage;
    const selected = questions
      .slice(startIndex, startIndex + questionsPerPage)
      .map(q => ({ ...q, question: q.text, answers: q.options }));

    const currentQuestionIds = selected.map(q => q.id);
    const initKey = `${currentPage}:${currentQuestionIds.join(',')}`;

    if (initKeyRef.current === initKey) return;
    initKeyRef.current = initKey;

    const states = savedStatesRef.current;
    const savedState = findSavedByQuestions(states, currentQuestionIds) ?? states?.[currentPage];

    if (savedState) {
      const savedIds = savedState.questionIds;
      const questionsMatch = savedIds
        ? savedIds.length === currentQuestionIds.length &&
          savedIds.every((id, idx) => id === currentQuestionIds[idx])
        : savedState.userAnswers.length === currentQuestionIds.length;

      if (questionsMatch) {
        setQuizStateState({
          currentQuestions: selected,
          shuffledAnswers: savedState.shuffledAnswers,
          userAnswers: savedState.userAnswers,
          isComplete: savedState.isComplete,
          questionIds: currentQuestionIds,
        });
        return;
      }

      const restoredUserAnswers: (number | number[] | null)[] = [];
      const restoredShuffledAnswers: number[][] = [];

      selected.forEach((q, idx) => {
        const savedIndex = savedIds ? savedIds.indexOf(q.id) : idx;

        if (savedIndex !== -1 && savedState.userAnswers[savedIndex] !== null) {
          restoredUserAnswers[idx] = savedState.userAnswers[savedIndex];
          restoredShuffledAnswers[idx] = savedState.shuffledAnswers[savedIndex];
        } else {
          restoredUserAnswers[idx] = null;
          const answerCount = q.answers?.length || q.options?.length || 2;
          restoredShuffledAnswers[idx] = shuffleArray([...Array(answerCount).keys()]);
        }
      });

      setQuizStateState({
        currentQuestions: selected,
        shuffledAnswers: restoredShuffledAnswers,
        userAnswers: restoredUserAnswers,
        isComplete: false,
        questionIds: currentQuestionIds,
      });
      return;
    }

    const shuffledAnswers = selected.map((q) => {
      const answerCount = q.answers?.length || q.options?.length || 2;
      return shuffleArray([...Array(answerCount).keys()]);
    });

    setQuizStateState({
      currentQuestions: selected,
      shuffledAnswers,
      userAnswers: new Array(selected.length).fill(null),
      isComplete: false,
      questionIds: currentQuestionIds,
    });
  }, [questions, currentPage, questionsPerPage, isLoaded]);

  useEffect(() => {
    initializeQuestions();
  }, [initializeQuestions]);

  useEffect(() => {
    hideAllSources();
  }, [currentPage, hideAllSources]);

  const handleAnswerSelect = useCallback((questionIndex: number, answerIndex: number | number[]) => {
    setQuizStateState(prevState => {
      const newAnswers = [...prevState.userAnswers];
      newAnswers[questionIndex] = answerIndex;

      const newState = { ...prevState, userAnswers: newAnswers };

      const allQuestionsAnswered = newAnswers.every((a, idx) => {
        if (a === null) return false;
        const question = prevState.currentQuestions[idx];
        if (!question) return false;
        const correctAnswers = Array.isArray(question.correct) ? question.correct : [question.correct];
        if (Array.isArray(a)) {
          return a.length >= correctAnswers.length;
        }
        return correctAnswers.length === 1;
      });

      if (allQuestionsAnswered) {
        newState.isComplete = true;
      }

      return newState;
    });
  }, []);

  // Сброс викторины
  const resetQuiz = useCallback((): QuizState => {
    const startIndex = (currentPage - 1) * questionsPerPage;
    const selected = questions
      .slice(startIndex, startIndex + questionsPerPage)
      .map(q => ({ ...q, question: q.text, answers: q.options }));

    const currentQuestionIds = selected.map(q => q.id);

    const shuffledAnswers = selected.map((q) => {
      const answerCount = q.answers?.length || 4;
      return shuffleArray([...Array(answerCount).keys()]);
    });

    const newState: QuizState = {
      currentQuestions: selected,
      shuffledAnswers,
      userAnswers: new Array(selected.length).fill(null),
      isComplete: false,
      questionIds: currentQuestionIds,
    };

    initKeyRef.current = `${currentPage}:${currentQuestionIds.join(',')}`;
    setQuizStateState(newState);
    return newState;
  }, [questions, currentPage, questionsPerPage]);

  return {
    quizState,
    stats,
    handleAnswerSelect,
    resetQuiz,
    setQuizState: setQuizStateState,
    showSources,
    toggleSource,
  };
}

export default useQuizState;
