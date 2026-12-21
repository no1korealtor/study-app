// [js/exam.js] Final exam quiz, mock exam, D-1 sprint mode
        // ===================================================
        // 📚 기말고사 대비 퀴즈 (전 과목 통합 AI 정오답 자동 밸런싱 + 찍기 방지 4종)
        // ===================================================
        const EXAM_MIN_READ_SEC = 5;          // ① 문제 읽기 최소 대기 시간 (초)
        const EXAM_MIN_WRONG_REVIEW_SEC = 5;  // ② 오답 해설 강제 확인 시간 (초)
        const EXAM_FAST_THRESHOLD_SEC = 6;    // ③ 고속 찍기 판정 기준 (초)
        const EXAM_COOLDOWN_SEC = 10;         // ③ 연속 찍기/오답 쿨다운 시간 (초)

        function shuffleArrayCopy(arr) {
            const copy = [...arr];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        }

        function interleaveBySubject(list) {
            const bySubject = {};
            list.forEach(q => {
                if (!bySubject[q.subject]) bySubject[q.subject] = [];
                bySubject[q.subject].push(q);
            });
            const subjectKeys = Object.keys(bySubject);
            subjectKeys.forEach(k => { bySubject[k] = shuffleArrayCopy(bySubject[k]); });

            const interleaved = [];
            let hasMore = true;
            while (hasMore) {
                hasMore = false;
                for (let i = 0; i < subjectKeys.length; i++) {
                    const arr = bySubject[subjectKeys[i]];
                    if (arr.length > 0) {
                        interleaved.push(arr.shift());
                        hasMore = true;
                    }
                }
            }
            return interleaved;
        }

        /**
         * 📅 시험 직전(12/13~16) 시간표 연동 자동 집중 부스트 판별
         * - 12/13 ~ 12/14 11:00: 1일차(국어·과학) 집중
         * - 12/14 11:00 ~ 12/15 11:00: 2일차(역사·영어) 집중 (1일차 완료 감점)
         * - 12/15 11:00 ~ 12/16 11:00: 3일차(수학·한문) 집중 (1·2일차 완료 감점)
         */
        function getExamImminentBoostInfo() {
            const now = new Date();
            const dStr = getLocalDateStr(now);
            const hour = now.getHours();

            if (dStr === '2026-12-13' || (dStr === '2026-12-14' && hour < 11)) {
                return { active: true, label: '1일차 직전 집중 (국어·과학)', boostSubjects: ['국어', '과학'], doneSubjects: [] };
            }
            if ((dStr === '2026-12-14' && hour >= 11) || (dStr === '2026-12-15' && hour < 11)) {
                return { active: true, label: '2일차 직전 집중 (역사·영어)', boostSubjects: ['역사', '영어'], doneSubjects: ['국어', '과학'] };
            }
            if ((dStr === '2026-12-15' && hour >= 11) || (dStr === '2026-12-16' && hour < 11)) {
                return { active: true, label: '마지막 날 집중 (수학·한문)', boostSubjects: ['수학', '한문'], doneSubjects: ['국어', '과학', '역사', '영어'] };
            }
            return { active: false, label: '', boostSubjects: [], doneSubjects: [] };
        }

        /**
         * 🤖 전 과목 실시간 학습 현황·정오답·진도·최근 이력·시험 일정 기반 AI 자동 밸런싱 지표 계산 (완전 결정적 · 무작위 제거)
         */
        function getExamAdaptiveMetrics(targetUserOverride = null) {
            const pool = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL : [];
            const activeUser = targetUserOverride || userNickname || '아람';
            const records = (typeof UniversalReviewManager !== 'undefined')
                ? UniversalReviewManager.loadRecords(activeUser)
                : {};

            const subjectMap = {};
            const unitMap = {};
            const attemptEvents = [];

            pool.forEach((q, poolIdx) => {
                if (!subjectMap[q.subject]) {
                    subjectMap[q.subject] = {
                        subject: q.subject,
                        total: 0,
                        attempted: 0,
                        unseenCount: 0,
                        needReviewCount: 0,
                        conqueredCount: 0,
                        correctAttempts: 0,
                        wrongAttempts: 0,
                        recentWrongCount: 0,
                        lastAttemptMs: 0,
                        unseenList: [],
                        needsReviewList: [],
                        masteredList: []
                    };
                }
                const sm = subjectMap[q.subject];
                sm.total++;

                const uKey = `${q.subject}|||${q.unit}`;
                if (!unitMap[uKey]) {
                    unitMap[uKey] = {
                        subject: q.subject,
                        unit: q.unit,
                        total: 0,
                        attempted: 0,
                        correctAttempts: 0,
                        wrongAttempts: 0,
                        needReviewCount: 0,
                        lastAttemptMs: 0
                    };
                }
                const um = unitMap[uKey];
                um.total++;

                const rec = records[q.id];
                const totalTries = rec ? ((rec.correctCount || 0) + (rec.wrongCount || 0)) : 0;

                if (!rec || totalTries === 0) {
                    sm.unseenCount++;
                    sm.unseenList.push({ quiz: q, poolIdx });
                } else {
                    sm.attempted++;
                    um.attempted++;
                    sm.correctAttempts += (rec.correctCount || 0);
                    sm.wrongAttempts += (rec.wrongCount || 0);
                    um.correctAttempts += (rec.correctCount || 0);
                    um.wrongAttempts += (rec.wrongCount || 0);

                    const lastMs = rec.lastAttemptAt ? new Date(rec.lastAttemptAt).getTime() : 0;
                    if (lastMs > sm.lastAttemptMs) sm.lastAttemptMs = lastMs;
                    if (lastMs > um.lastAttemptMs) um.lastAttemptMs = lastMs;
                    if (lastMs > 0) {
                        attemptEvents.push({ subject: q.subject, id: q.id, lastMs, isCorrect: !!rec.isCorrect });
                    }

                    if (!rec.isCorrect) sm.recentWrongCount++;

                    const needsReview = (rec.wrongCount || 0) > 0 && (!rec.isCorrect || (rec.streak || 0) < 2);
                    if (needsReview) {
                        sm.needReviewCount++;
                        um.needReviewCount++;
                        sm.needsReviewList.push({ quiz: q, rec, poolIdx });
                    } else {
                        if (rec.isCorrect) sm.conqueredCount++;
                        sm.masteredList.push({ quiz: q, rec, poolIdx });
                    }
                }
            });

            // 세션 새로고침 시에도 최근 출제 과목·문항 이력을 과거 기록에서 자동 복원
            attemptEvents.sort((a, b) => a.lastMs - b.lastMs);
            let effectiveRecentSubjects = [...examRecentSubjects];
            let effectiveRecentQuestionIds = [...examRecentQuestionIds];
            if (!targetUserOverride && effectiveRecentSubjects.length < 8 && attemptEvents.length > 0) {
                const seededSubjs = attemptEvents.slice(-8).map(e => e.subject);
                effectiveRecentSubjects = [...seededSubjs, ...effectiveRecentSubjects].slice(-12);
                const seededIds = attemptEvents.slice(-12).map(e => e.id);
                effectiveRecentQuestionIds = Array.from(new Set([...seededIds, ...effectiveRecentQuestionIds])).slice(-18);
            } else if (targetUserOverride) {
                effectiveRecentSubjects = attemptEvents.slice(-8).map(e => e.subject);
                effectiveRecentQuestionIds = attemptEvents.slice(-12).map(e => e.id);
            }

            const subjects = Object.values(subjectMap);
            const avgProgress = subjects.length > 0
                ? subjects.reduce((sum, s) => sum + (s.total > 0 ? s.attempted / s.total : 0), 0) / subjects.length
                : 0;
            const avgAttempted = subjects.length > 0
                ? subjects.reduce((sum, s) => sum + s.attempted, 0) / subjects.length
                : 0;

            const recentWindow = effectiveRecentSubjects.slice(-8);
            const lastSubject = recentWindow.length > 0 ? recentWindow[recentWindow.length - 1] : null;
            const prev2Subject = recentWindow.length > 1 ? recentWindow[recentWindow.length - 2] : null;
            const prev3Subject = recentWindow.length > 2 ? recentWindow[recentWindow.length - 3] : null;
            const imminentBoost = getExamImminentBoostInfo();
            const nowMs = Date.now();

            // 시험 날짜 순서 선행 가중치 (1일차 국어·과학 > 2일차 역사·영어 > 3일차 수학·한문)
            const examDayEarlyNudge = { '국어': 6, '과학': 6, '역사': 3, '영어': 3, '수학': 0, '한문': 0 };

            subjects.forEach(s => {
                const tries = s.correctAttempts + s.wrongAttempts;
                s.progressRate = s.total > 0 ? (s.attempted / s.total) : 0;
                s.progressPct = Math.round(s.progressRate * 100);
                s.accuracy = tries > 0 ? Math.round((s.correctAttempts / tries) * 100) : null;
                s.recentCount = recentWindow.filter(x => x === s.subject).length;

                // 1) 과목 균형(진도율 + 절대 풀이수 편차) 점수
                const progressGap = Math.max(0, avgProgress - s.progressRate);
                const countGap = Math.max(0, avgAttempted - s.attempted);
                const progressScore = (1 - s.progressRate) * 42 + progressGap * 52 + Math.min(20, countGap * 2.5);

                // 2) 약점(정답률 저하 + 미해결 오답 + 최근 실수) 보강 점수
                const accuracyScore = (s.accuracy !== null)
                    ? ((100 - s.accuracy) / 100) * 56
                    : 26;
                const wrongRatioScore = (s.needReviewCount / Math.max(1, s.total)) * 42 + Math.min(18, s.recentWrongCount * 5);

                // 3) 시험 일정 가중치 (직전 집중 부스트 + 평시 시험일 순 미세 선행)
                const isImminent = imminentBoost.active && imminentBoost.boostSubjects.includes(s.subject);
                const isDoneExam = imminentBoost.active && imminentBoost.doneSubjects.includes(s.subject);
                const scheduleBoost = isImminent
                    ? 42
                    : (isDoneExam ? -60 : (examDayEarlyNudge[s.subject] || 0));

                // 4) 망각 방지 경과 보너스 (24시간 이상 손 안 댄 과목 자동 부상)
                const hoursSinceLast = s.lastAttemptMs > 0 ? (nowMs - s.lastAttemptMs) / (1000 * 60 * 60) : 0;
                const staleBonus = (!isDoneExam && s.attempted > 0 && hoursSinceLast >= 24)
                    ? Math.min(18, Math.floor(hoursSinceLast / 12) * 4)
                    : 0;

                s.baseNeedScore = Math.max(4, Math.round(progressScore + accuracyScore + wrongRatioScore + scheduleBoost + staleBonus));

                // 5) 연속 출제 차단 및 단기 쏠림 방지 페널티 + 오래 안 나온 과목 감각 유지 보너스
                let recencyPenalty = s.recentCount * 16;
                if (lastSubject === s.subject) recencyPenalty += 75;
                else if (prev2Subject === s.subject) recencyPenalty += 26;
                else if (prev3Subject === s.subject) recencyPenalty += 10;
                const neglectBonus = (!isDoneExam && recentWindow.length >= 5 && s.recentCount === 0) ? 24 : 0;

                s.selectionScore = s.baseNeedScore - recencyPenalty + neglectBonus;

                // 과목별 집중 이유 라벨 결정
                if (isImminent) {
                    s.focusTag = '내일 시험 집중';
                    s.focusLevel = 'weak';
                } else if (isDoneExam) {
                    s.focusTag = '시험 완료';
                    s.focusLevel = 'good';
                } else if ((s.needReviewCount >= 2 && s.accuracy !== null && s.accuracy < 72) || s.recentWrongCount >= 2) {
                    s.focusTag = '약점 집중';
                    s.focusLevel = 'weak';
                } else if (progressGap >= 0.10 || (s.attempted === 0 && avgProgress > 0.03) || countGap >= 4) {
                    s.focusTag = '진도 보충';
                    s.focusLevel = 'behind';
                } else if (s.accuracy !== null && s.accuracy < 78) {
                    s.focusTag = '정답률 보강';
                    s.focusLevel = 'weak';
                } else if (s.accuracy !== null && s.accuracy >= 88 && s.progressRate >= avgProgress) {
                    s.focusTag = '안정';
                    s.focusLevel = 'good';
                } else {
                    s.focusTag = '균형 학습';
                    s.focusLevel = 'normal';
                }
            });

            // 과목별 실시간 AI 출제 비중(%) 정규화 계산
            const totalBaseNeed = subjects.reduce((sum, s) => sum + Math.max(1, s.baseNeedScore), 0);
            subjects.forEach(s => {
                s.weightPct = totalBaseNeed > 0 ? Math.max(5, Math.round((Math.max(1, s.baseNeedScore) / totalBaseNeed) * 100)) : Math.round(100 / Math.max(1, subjects.length));
            });

            // 가장 보강이 필요한 대표 과목(baseNeedScore 기준)
            const sortedByNeed = [...subjects].sort((a, b) => b.baseNeedScore - a.baseNeedScore);
            const focusSubject = sortedByNeed.length > 0 ? sortedByNeed[0] : null;

            return {
                subjects,
                subjectMap,
                unitMap,
                avgProgress,
                avgAttempted,
                focusSubject,
                imminentBoost,
                effectiveRecentQuestionIds
            };
        }

        function scoreExamUnitNeed(unitMap, subject, unit) {
            const um = unitMap[`${subject}|||${unit}`];
            if (!um) return 0;
            const tries = um.correctAttempts + um.wrongAttempts;
            const progress = um.total > 0 ? um.attempted / um.total : 0;
            const accPenalty = tries > 0 ? ((1 - um.correctAttempts / tries) * 48) : 20;
            const wrongBoost = um.needReviewCount * 16;
            const unseenBoost = (1 - progress) * 32;
            const untouchedBonus = um.attempted === 0 ? 14 : 0;
            return accPenalty + wrongBoost + unseenBoost + untouchedBonus;
        }

        function pickQuizWithinSubject(subjMetric, unitMap, excludeSet) {
            const filterNotRecent = (arr, getQuiz) => arr.filter(x => !excludeSet.has(getQuiz(x).id));

            const availNeeds = filterNotRecent(subjMetric.needsReviewList, x => x.quiz);
            const availUnseen = filterNotRecent(subjMetric.unseenList, x => x.quiz);
            const availMastered = filterNotRecent(subjMetric.masteredList, x => x.quiz);

            const needsPool = availNeeds.length > 0 ? availNeeds : subjMetric.needsReviewList;
            const unseenPool = availUnseen.length > 0 ? availUnseen : subjMetric.unseenList;
            const masteredPool = availMastered.length > 0 ? availMastered : subjMetric.masteredList;

            // 완전 결정적 오답 복습 리듬 (무작위 Math.random 제거):
            // - 안 푼 문제가 없거나, 긴급 오답 2개 이상이면 2문제마다 1회, 1개 이상이면 3문제마다 1회 자동 편성
            const urgentWrongs = needsPool.filter(x => !x.rec.isCorrect);
            const step = examSessionSolvedCount || 0;
            const shouldPickReview = needsPool.length > 0 && (
                unseenPool.length === 0 ||
                (urgentWrongs.length >= 2 && step % 2 === 1) ||
                (urgentWrongs.length >= 1 && step % 3 === 2) ||
                (needsPool.length >= 3 && step % 3 === 1)
            );

            if (shouldPickReview) {
                const ranked = [...needsPool].sort((a, b) => {
                    const aUrgent = !a.rec.isCorrect ? 1 : 0;
                    const bUrgent = !b.rec.isCorrect ? 1 : 0;
                    if (bUrgent !== aUrgent) return bUrgent - aUrgent;
                    if ((b.rec.wrongCount || 0) !== (a.rec.wrongCount || 0)) {
                        return (b.rec.wrongCount || 0) - (a.rec.wrongCount || 0);
                    }
                    const timeDiff = new Date(a.rec.lastAttemptAt || 0) - new Date(b.rec.lastAttemptAt || 0);
                    if (timeDiff !== 0) return timeDiff;
                    return a.poolIdx - b.poolIdx;
                });
                const picked = ranked[0];
                return {
                    quiz: picked.quiz,
                    isShuffleOptions: true,
                    reason: `${subjMetric.subject} 취약 오답 집중 복습 (비중 ${subjMetric.weightPct}%)`
                };
            }

            if (unseenPool.length > 0) {
                // 안 풀어본 문제 중 취약 단원 · 덜 푼 단원 1순위 결정적 선택 (동점 시 교과서 순서 유지)
                const rankedUnseen = [...unseenPool]
                    .map(entry => ({
                        quiz: entry.quiz,
                        poolIdx: entry.poolIdx,
                        score: scoreExamUnitNeed(unitMap, entry.quiz.subject, entry.quiz.unit)
                    }))
                    .sort((a, b) => {
                        if (Math.abs(b.score - a.score) > 0.01) return b.score - a.score;
                        return a.poolIdx - b.poolIdx;
                    });
                const picked = rankedUnseen[0].quiz;
                const reasonLabel = subjMetric.focusTag === '내일 시험 집중'
                    ? `${subjMetric.subject} 시험 직전 집중 (비중 ${subjMetric.weightPct}%)`
                    : (subjMetric.focusTag === '진도 보충'
                        ? `${subjMetric.subject} 진도 균형 맞추기 (비중 ${subjMetric.weightPct}%)`
                        : (subjMetric.focusTag === '약점 집중' || subjMetric.focusTag === '정답률 보강'
                            ? `${subjMetric.subject} 취약 단원 보강 (비중 ${subjMetric.weightPct}%)`
                            : `${subjMetric.subject} 균형 학습 · 새 문제 (비중 ${subjMetric.weightPct}%)`));
                return {
                    quiz: picked,
                    isShuffleOptions: false,
                    reason: reasonLabel
                };
            }

            if (masteredPool.length > 0) {
                // 이미 정복한 문제만 남았으면 연속 정답이 적고 가장 오래 전에 푼 문제 우선 (망각 방지)
                const rankedMastered = [...masteredPool].sort((a, b) => {
                    if ((a.rec.streak || 0) !== (b.rec.streak || 0)) {
                        return (a.rec.streak || 0) - (b.rec.streak || 0);
                    }
                    const timeDiff = new Date(a.rec.lastAttemptAt || 0) - new Date(b.rec.lastAttemptAt || 0);
                    if (timeDiff !== 0) return timeDiff;
                    return a.poolIdx - b.poolIdx;
                });
                const picked = rankedMastered[0];
                return {
                    quiz: picked.quiz,
                    isShuffleOptions: true,
                    reason: `${subjMetric.subject} 망각 방지 복습 (비중 ${subjMetric.weightPct}%)`
                };
            }

            return null;
        }

        /**
         * 🤖 실시간 정오답·진도·최근 이력을 반영해 최적의 다음 1문제 결정적 동적 선정
         */
        function pickNextAdaptiveExamQuiz() {
            const metrics = getExamAdaptiveMetrics();
            if (!metrics.subjects.length) return null;

            const excludeSet = new Set((metrics.effectiveRecentQuestionIds || examRecentQuestionIds).slice(-12));

            // 완전 결정적 우선순위 정렬 (동점 시 미풀이 많은 과목 → 정답률 낮은 과목 우선)
            const rankedSubjects = [...metrics.subjects].sort((a, b) => {
                if (Math.abs(b.selectionScore - a.selectionScore) > 0.01) {
                    return b.selectionScore - a.selectionScore;
                }
                if (b.unseenCount !== a.unseenCount) return b.unseenCount - a.unseenCount;
                const aAcc = a.accuracy !== null ? a.accuracy : 50;
                const bAcc = b.accuracy !== null ? b.accuracy : 50;
                return aAcc - bAcc;
            });

            for (let i = 0; i < rankedSubjects.length; i++) {
                const picked = pickQuizWithinSubject(rankedSubjects[i], metrics.unitMap, excludeSet);
                if (picked && picked.quiz) {
                    return {
                        ...picked,
                        metrics
                    };
                }
            }
            return null;
        }

        function recordExamAskedHistory(quiz) {
            if (!quiz) return;
            if (quiz.subject) {
                examRecentSubjects.push(quiz.subject);
                if (examRecentSubjects.length > 12) {
                    examRecentSubjects = examRecentSubjects.slice(-12);
                }
            }
            if (quiz.id) {
                examRecentQuestionIds.push(quiz.id);
                if (examRecentQuestionIds.length > 18) {
                    examRecentQuestionIds = examRecentQuestionIds.slice(-18);
                }
            }
        }

        /**
         * ⏱️ 모의고사 전 과목 통합 AI 자동 배분 계획 계산
         */
        function computeAdaptiveMockAllocation(totalCount) {
            const metrics = getExamAdaptiveMetrics();
            const subjects = metrics.subjects;
            if (!subjects.length) return { plan: [], metrics };

            const targetTotal = Math.min(totalCount, subjects.reduce((acc, s) => acc + s.total, 0));
            const basePerSubject = Math.max(1, Math.floor(targetTotal / subjects.length) - 1);

            const alloc = {};
            let assigned = 0;
            subjects.forEach(s => {
                const cnt = Math.min(s.total, basePerSubject);
                alloc[s.subject] = cnt;
                assigned += cnt;
            });

            // 남은 문항은 정오답·진도 필요도(baseNeedScore)가 높은 과목에 우선 가중 배분!
            let remaining = targetTotal - assigned;
            const needOrder = [...subjects].sort((a, b) => b.baseNeedScore - a.baseNeedScore);
            let safety = 0;
            while (remaining > 0 && safety < 200) {
                safety++;
                let addedInRound = false;
                for (let i = 0; i < needOrder.length && remaining > 0; i++) {
                    const s = needOrder[i];
                    if (alloc[s.subject] < s.total) {
                        alloc[s.subject]++;
                        remaining--;
                        addedInRound = true;
                        // 1~2순위 취약/부족 과목은 한 번 더 우선 기회
                        if (i === 0 && remaining > 0 && alloc[s.subject] < s.total && s.baseNeedScore >= (needOrder[needOrder.length - 1].baseNeedScore + 15)) {
                            alloc[s.subject]++;
                            remaining--;
                        }
                    }
                }
                if (!addedInRound) break;
            }

            const plan = subjects.map(s => ({
                subject: s.subject,
                count: alloc[s.subject] || 0,
                focusTag: s.focusTag,
                focusLevel: s.focusLevel,
                accuracy: s.accuracy,
                progressPct: s.progressPct
            }));
            return { plan, metrics };
        }

        function buildAdaptiveMockQuestions(totalCount) {
            const { plan, metrics } = computeAdaptiveMockAllocation(totalCount);
            const selected = [];

            plan.forEach(item => {
                const sm = metrics.subjectMap[item.subject];
                if (!sm || item.count <= 0) return;

                const pickedForSubj = [];
                const usedIds = new Set();

                // 1) 복습 필요 오답 최대 40% 반영 (취약점 실전 점검)
                const maxWrongQuota = Math.min(sm.needsReviewList.length, Math.max(1, Math.round(item.count * 0.4)));
                const sortedWrongs = [...sm.needsReviewList].sort((a, b) => {
                    const aU = !a.rec.isCorrect ? 1 : 0;
                    const bU = !b.rec.isCorrect ? 1 : 0;
                    if (bU !== aU) return bU - aU;
                    return (b.rec.wrongCount || 0) - (a.rec.wrongCount || 0);
                });
                for (let i = 0; i < sortedWrongs.length && pickedForSubj.length < maxWrongQuota && pickedForSubj.length < item.count; i++) {
                    const q = sortedWrongs[i].quiz;
                    if (!usedIds.has(q.id)) {
                        usedIds.add(q.id);
                        pickedForSubj.push(q);
                    }
                }

                // 2) 안 풀어본 새 문제 우선 채우기 (단원 균형 라운드로빈 + 취약 단원 우선, 무작위 제거)
                const unseenByUnit = {};
                sm.unseenList.forEach(entry => {
                    const q = entry.quiz;
                    if (!unseenByUnit[q.unit]) unseenByUnit[q.unit] = [];
                    unseenByUnit[q.unit].push(entry);
                });
                const unitOrder = Object.keys(unseenByUnit).sort((ua, ub) => {
                    return scoreExamUnitNeed(metrics.unitMap, sm.subject, ub) - scoreExamUnitNeed(metrics.unitMap, sm.subject, ua);
                });
                let unitRoundMore = true;
                while (unitRoundMore && pickedForSubj.length < item.count) {
                    unitRoundMore = false;
                    for (let ui = 0; ui < unitOrder.length && pickedForSubj.length < item.count; ui++) {
                        const bucket = unseenByUnit[unitOrder[ui]];
                        if (bucket && bucket.length > 0) {
                            const entry = bucket.shift();
                            unitRoundMore = true;
                            if (!usedIds.has(entry.quiz.id)) {
                                usedIds.add(entry.quiz.id);
                                pickedForSubj.push(entry.quiz);
                            }
                        }
                    }
                }

                // 3) 그래도 부족하면 남은 오답 → 오래된 정복 문제 순으로 채움
                for (let i = 0; i < sortedWrongs.length && pickedForSubj.length < item.count; i++) {
                    const q = sortedWrongs[i].quiz;
                    if (!usedIds.has(q.id)) {
                        usedIds.add(q.id);
                        pickedForSubj.push(q);
                    }
                }
                const oldestMastered = [...sm.masteredList].sort((a, b) => new Date(a.rec.lastAttemptAt || 0) - new Date(b.rec.lastAttemptAt || 0));
                for (let i = 0; i < oldestMastered.length && pickedForSubj.length < item.count; i++) {
                    const q = oldestMastered[i].quiz;
                    if (!usedIds.has(q.id)) {
                        usedIds.add(q.id);
                        pickedForSubj.push(q);
                    }
                }

                selected.push(...pickedForSubj);
            });

            return interleaveBySubject(selected);
        }

        function buildExamQueue() {
            return buildAdaptiveMockQuestions(
                (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL.length : 0
            );
        }

        function renderExamMath(container) {
            if (!container || typeof renderMathInElement !== 'function') return;
            try {
                renderMathInElement(container, {
                    delimiters: [
                        { left: '$$', right: '$$', display: true },
                        { left: '$', right: '$', display: false },
                        { left: '\\(', right: '\\)', display: false },
                        { left: '\\[', right: '\\]', display: true }
                    ],
                    throwOnError: false
                });
            } catch (e) {}
        }

        function createExamDisplayItem(quiz, isRetry, adaptiveReason = '', forceShuffle = false) {
            if (!quiz) return null;
            if (!isRetry && !forceShuffle) {
                return {
                    quiz,
                    options: [...quiz.options],
                    answer: quiz.answer,
                    isRetry: false,
                    adaptiveReason
                };
            }
            // 오답 재출제·복습 시 보기 순서를 섞어 번호 암기 찍기 방지
            const indexed = quiz.options.map((text, idx) => ({ text, isCorrect: idx === quiz.answer }));
            const shuffled = shuffleArrayCopy(indexed);
            const newAnswer = shuffled.findIndex(item => item.isCorrect);
            return {
                quiz,
                options: shuffled.map(item => item.text),
                answer: newAnswer >= 0 ? newAnswer : 0,
                isRetry: !!isRetry,
                adaptiveReason
            };
        }

        function ensureCurrentExamDisplay() {
            if (typeof EXAM_QUIZ_POOL === 'undefined' || !Array.isArray(EXAM_QUIZ_POOL) || EXAM_QUIZ_POOL.length === 0) {
                currentExamDisplay = null;
                return null;
            }
            if (!currentExamDisplay) {
                const picked = pickNextAdaptiveExamQuiz();
                if (!picked || !picked.quiz) {
                    currentExamDisplay = null;
                    return null;
                }
                recordExamAskedHistory(picked.quiz);
                examSessionSolvedCount++;
                currentExamDisplay = createExamDisplayItem(picked.quiz, false, picked.reason, picked.isShuffleOptions);
                examQuestionShownAt = Date.now();
                examLastElapsedSec = 0;
                examLastSuspectGuess = false;
            }
            return currentExamDisplay;
        }

        function stopExamTimer() {
            if (examCountdownTimer) {
                clearInterval(examCountdownTimer);
                examCountdownTimer = null;
            }
        }

        function startExamTimer() {
            stopExamTimer();
            examCountdownTimer = setInterval(updateExamTimerUi, 500);
        }

        function getExamDdayText() {
            const startStr = (typeof EXAM_SCHEDULE_INFO !== 'undefined' && EXAM_SCHEDULE_INFO.startDate)
                ? EXAM_SCHEDULE_INFO.startDate : '2026-12-14';
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const parts = startStr.split('-').map(Number);
            const target = new Date(parts[0], parts[1] - 1, parts[2]);
            const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays > 0) return `D-${diffDays}`;
            if (diffDays === 0) return 'D-DAY';
            return `시험 진행중`;
        }

        function toggleExamSchedule() {
            isExamScheduleOpen = !isExamScheduleOpen;
            if (isExamScheduleOpen) isExamCheatSheetOpen = false;
            renderCard();
        }

        function toggleExamCheatSheet() {
            isExamCheatSheetOpen = !isExamCheatSheetOpen;
            if (isExamCheatSheetOpen) isExamScheduleOpen = false;
            renderCard();
        }

        function setExamCheatSheetSubject(subj) {
            examCheatSheetSubject = subj;
            isExamCheatSheetOpen = true;
            renderCard();
        }

        function updateExamTimerUi() {
            if (currentMainTab !== 'exam') {
                stopExamTimer();
                return;
            }
            const now = Date.now();

            // ⏱️ 실전 모의고사 타이머 업데이트
            if (examSubMode === 'mock' && mockExamState.phase === 'running') {
                const remSec = Math.max(0, Math.ceil((mockExamState.endsAt - now) / 1000));
                const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
                const ss = String(remSec % 60).padStart(2, '0');
                const mockTimerEl = document.getElementById('mock-live-timer');
                if (mockTimerEl) {
                    mockTimerEl.textContent = `⏱️ 남은 시간 ${mm}:${ss}`;
                }
                if (remSec <= 0 && !mockExamState.isSubmitting) {
                    submitMockExam(true);
                }
                return;
            }

            const elapsedSec = isExamAnswerSubmitted
                ? examLastElapsedSec
                : Math.max(0, Math.floor((now - examQuestionShownAt) / 1000));

            const timerEl = document.getElementById('exam-live-timer');
            if (timerEl) {
                timerEl.textContent = `⏱️ ${String(elapsedSec).padStart(2, '0')}초`;
            }

            const cooldownRem = Math.max(0, Math.ceil((examCooldownUntil - now) / 1000));
            const cooldownEl = document.getElementById('exam-cooldown-msg');
            if (cooldownEl) {
                if (cooldownRem > 0) {
                    cooldownEl.textContent = `문제를 끝까지 천천히 읽고 풀어볼까요? (${cooldownRem}초 후 계속할 수 있어요)`;
                } else {
                    const box = document.getElementById('exam-cooldown-box');
                    if (box) box.style.display = 'none';
                }
            }

            if (!isExamAnswerSubmitted) {
                const checkBtn = document.getElementById('exam-check-btn');
                if (checkBtn) {
                    const readRem = Math.max(0, Math.ceil((examQuestionShownAt + EXAM_MIN_READ_SEC * 1000 - now) / 1000));
                    if (cooldownRem > 0) {
                        checkBtn.disabled = true;
                        checkBtn.textContent = `👀 잠깐 쉬어가기 (${cooldownRem}초 후 제출 가능)`;
                    } else if (readRem > 0) {
                        checkBtn.disabled = true;
                        checkBtn.textContent = selectedExamOption !== null
                            ? `⏳ 조금 더 생각해 봐요! (${readRem}초 후 정답 확인)`
                            : `📖 문제를 꼼꼼히 읽어봐요 (${readRem}초)`;
                    } else if (selectedExamOption === null) {
                        checkBtn.disabled = true;
                        checkBtn.textContent = '보기를 선택한 뒤 정답 확인하기';
                    } else {
                        checkBtn.disabled = false;
                        checkBtn.textContent = '정답 확인하기';
                    }
                }
            } else {
                const nextBtn = document.getElementById('exam-next-btn');
                if (nextBtn) {
                    const reviewRem = Math.max(0, Math.ceil((examNextUnlockAt - now) / 1000));
                    const waitRem = Math.max(reviewRem, cooldownRem);
                    if (waitRem > 0) {
                        nextBtn.disabled = true;
                        nextBtn.textContent = cooldownRem >= reviewRem && cooldownRem > 0
                            ? `👀 잠깐 숨 고르기 (${cooldownRem}초 후 다음 문제)`
                            : `💡 해설을 꼼꼼히 읽어보세요 (${reviewRem}초 후 이동)`;
                    } else {
                        nextBtn.disabled = false;
                        nextBtn.textContent = '다음 문제 ▶';
                    }
                }
            }
        }

        function getExamAnalysisData() {
            const pool = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL : [];
            const records = (typeof UniversalReviewManager !== 'undefined')
                ? UniversalReviewManager.loadRecords(userNickname || '아람')
                : {};

            let attemptedCount = 0;
            let conqueredCount = 0;
            const needReviewItems = [];
            const subjectMap = {};
            const unitMap = {};

            pool.forEach(quiz => {
                if (!subjectMap[quiz.subject]) {
                    subjectMap[quiz.subject] = {
                        subject: quiz.subject,
                        total: 0,
                        attempted: 0,
                        correctAttempts: 0,
                        wrongAttempts: 0,
                        needReviewCount: 0,
                        conqueredCount: 0
                    };
                }
                const sm = subjectMap[quiz.subject];
                sm.total++;

                const uKey = `${quiz.subject}|||${quiz.unit}`;
                if (!unitMap[uKey]) {
                    unitMap[uKey] = {
                        subject: quiz.subject,
                        unit: quiz.unit,
                        total: 0,
                        attempted: 0,
                        correctAttempts: 0,
                        wrongAttempts: 0,
                        needReviewCount: 0,
                        unsolvedCount: 0
                    };
                }
                const um = unitMap[uKey];
                um.total++;

                const rec = records[quiz.id];
                if (rec && ((rec.correctCount || 0) + (rec.wrongCount || 0) > 0)) {
                    attemptedCount++;
                    sm.attempted++;
                    um.attempted++;
                    sm.correctAttempts += (rec.correctCount || 0);
                    sm.wrongAttempts += (rec.wrongCount || 0);
                    um.correctAttempts += (rec.correctCount || 0);
                    um.wrongAttempts += (rec.wrongCount || 0);

                    const needsReview = (rec.wrongCount || 0) > 0 && (!rec.isCorrect || (rec.streak || 0) < 2);
                    if (needsReview) {
                        sm.needReviewCount++;
                        um.needReviewCount++;
                        if (!rec.isCorrect) um.unsolvedCount++;
                        needReviewItems.push({
                            quiz,
                            rec,
                            priority: (!rec.isCorrect ? 100 : 0) + (rec.wrongCount || 0) * 10
                        });
                    } else if (rec.isCorrect) {
                        conqueredCount++;
                        sm.conqueredCount++;
                    }
                }
            });

            needReviewItems.sort((a, b) => b.priority - a.priority);

            const subjectList = Object.values(subjectMap).map(s => {
                const totalAttempts = s.correctAttempts + s.wrongAttempts;
                return {
                    ...s,
                    accuracy: totalAttempts > 0 ? Math.round((s.correctAttempts / totalAttempts) * 100) : null
                };
            });

            const weakUnits = Object.values(unitMap)
                .filter(u => u.needReviewCount > 0)
                .map(u => {
                    const totalAttempts = u.correctAttempts + u.wrongAttempts;
                    return {
                        ...u,
                        accuracy: totalAttempts > 0 ? Math.round((u.correctAttempts / totalAttempts) * 100) : 0
                    };
                })
                .sort((a, b) => {
                    if (b.unsolvedCount !== a.unsolvedCount) return b.unsolvedCount - a.unsolvedCount;
                    if (b.needReviewCount !== a.needReviewCount) return b.needReviewCount - a.needReviewCount;
                    return a.accuracy - b.accuracy;
                });

            return {
                totalPool: pool.length,
                attemptedCount,
                conqueredCount,
                needReviewItems,
                subjectList,
                weakUnits
            };
        }

        function setExamSubMode(mode) {
            if (examSubMode === 'mock' && mockExamState.phase === 'running' && mode !== 'mock') {
                if (!confirm('진행 중인 실전 모의고사를 중단하고 이동할까요?')) return;
                mockExamState.phase = 'setup';
            }
            examSubMode = mode;
            examWrongDrillDone = false;
            if (mode !== 'workbook') {
                wbActiveTopicId = null;
            }
            if (mode === 'analysis' || mode === 'd1' || mode === 'workbook' || (mode === 'mock' && mockExamState.phase !== 'running')) {
                stopExamTimer();
            } else if (mode === 'practice') {
                examWrongDrillQueue = [];
                currentExamSubject = '전체';
                currentExamDisplay = null;
                selectedExamOption = null;
                isExamAnswerSubmitted = false;
                examNextUnlockAt = 0;
            }
            renderCard();
        }

        // ===================================================
        // ⏱️ 기말고사 실전 모의고사 모드 (전 과목 통합 AI 맞춤 20문제 연속 풀이 → 채점)
        // ===================================================
        const MOCK_EXAM_QUESTION_COUNT = 20;
        const MOCK_EXAM_DURATION_SEC = 15 * 60; // 15분

        function setMockSubject() {
            mockExamState.subject = '전체';
            renderCard();
        }

        function recordMockQuestionTime() {
            if (mockExamState.phase !== 'running') return;
            const cur = mockExamState.items[mockExamState.currentIndex];
            if (!cur || !mockExamState.questionEnteredAt) return;
            const delta = Math.max(0, Math.round((Date.now() - mockExamState.questionEnteredAt) / 1000));
            cur.elapsedSec = (cur.elapsedSec || 0) + delta;
            mockExamState.questionEnteredAt = Date.now();
        }

        function startMockExam() {
            const totalPoolLen = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL.length : 0;
            if (totalPoolLen === 0) {
                alert('출제할 기말고사 문제가 아직 없습니다.');
                return;
            }
            const count = Math.min(MOCK_EXAM_QUESTION_COUNT, totalPoolLen);
            const selected = buildAdaptiveMockQuestions(count);
            const now = Date.now();
            mockExamState = {
                phase: 'running',
                subject: '전체',
                items: selected.map(q => {
                    const disp = createExamDisplayItem(q, true); // 매번 보기 순서 셔플!
                    return {
                        quiz: disp.quiz,
                        options: disp.options,
                        answer: disp.answer,
                        selectedOption: null,
                        elapsedSec: 0
                    };
                }),
                currentIndex: 0,
                startedAt: now,
                endsAt: now + MOCK_EXAM_DURATION_SEC * 1000,
                questionEnteredAt: now,
                isSubmitting: false,
                result: null
            };
            examSubMode = 'mock';
            renderCard();
        }

        function selectMockOption(optIdx) {
            if (mockExamState.phase !== 'running') return;
            const cur = mockExamState.items[mockExamState.currentIndex];
            if (!cur) return;
            cur.selectedOption = optIdx;
            renderCard();
        }

        function goMockQuestion(idx) {
            if (mockExamState.phase !== 'running') return;
            if (idx < 0 || idx >= mockExamState.items.length) return;
            recordMockQuestionTime();
            mockExamState.currentIndex = idx;
            mockExamState.questionEnteredAt = Date.now();
            renderCard();
        }

        async function submitMockExam(isAutoTimeout = false) {
            if (mockExamState.phase !== 'running' || mockExamState.isSubmitting) return;
            recordMockQuestionTime();

            const unansweredCount = mockExamState.items.filter(it => it.selectedOption === null).length;
            if (!isAutoTimeout && unansweredCount > 0) {
                if (!confirm(`아직 답을 고르지 않은 문제가 ${unansweredCount}개 있어요. 그대로 제출하고 채점할까요?`)) {
                    return;
                }
            }

            mockExamState.isSubmitting = true;
            stopExamTimer();

            const total = mockExamState.items.length;
            const totalElapsedSec = Math.max(1, Math.round((Date.now() - mockExamState.startedAt) / 1000));
            let correctCount = 0;
            let earnedWon = 0;
            let earnedCouponCount = 0;
            let suspectCount = 0;
            const subjectBreakdown = {};
            const wrongItems = [];
            const logRows = [];

            if (!Array.isArray(quizBankState.rewardedExamIds)) {
                quizBankState.rewardedExamIds = [];
            }

            for (let i = 0; i < mockExamState.items.length; i++) {
                const it = mockExamState.items[i];
                const q = it.quiz;
                const isCorrect = (it.selectedOption !== null && it.selectedOption === it.answer);
                const chosenText = (it.selectedOption !== null) ? it.options[it.selectedOption] : '(미응답)';
                const answerText = it.options[it.answer];
                const itemElapsed = Math.max(1, it.elapsedSec || 1);
                const suspectGuess = (itemElapsed <= 3 && !isCorrect) || (totalElapsedSec < total * 3);
                if (suspectGuess) suspectCount++;

                if (!subjectBreakdown[q.subject]) {
                    subjectBreakdown[q.subject] = { subject: q.subject, total: 0, correct: 0 };
                }
                subjectBreakdown[q.subject].total++;

                let rewardedWon = 0;
                if (isCorrect) {
                    correctCount++;
                    subjectBreakdown[q.subject].correct++;
                    if (isExamRewardEnabled() && !suspectGuess && !quizBankState.rewardedExamIds.includes(q.id)) {
                        quizBankState.currentPoints = (quizBankState.currentPoints || 0) + 50;
                        quizBankState.totalAnswered = (quizBankState.totalAnswered || 0) + 1;
                        quizBankState.rewardedExamIds.push(q.id);
                        dailyProgress++;
                        rewardedWon = 50;
                        earnedWon += 50;
                        if (quizBankState.currentPoints >= 2000) {
                            await grantQuizRewardCoupon();
                            quizBankState.currentPoints = Math.max(0, quizBankState.currentPoints - 2000);
                            earnedCouponCount++;
                        }
                    }
                } else {
                    wrongItems.push({
                        quiz: q,
                        chosenText,
                        answerText,
                        number: i + 1
                    });
                }

                // UniversalReviewManager에 기록 (모의고사 오답도 약점 분석·복습에 즉시 연동!)
                if (typeof UniversalReviewManager !== 'undefined') {
                    UniversalReviewManager.recordAttempt({
                        id: q.id,
                        quizType: 'EXAM',
                        subject: q.subject,
                        unit: q.unit,
                        category: q.category,
                        question: q.question,
                        options: q.options,
                        answer: q.answer,
                        explanation: q.explanation,
                        chosen: chosenText,
                        isCorrect,
                        user: userNickname || '아람'
                    });
                }

                logRows.push({
                    subject: 'EXAM_QUIZ',
                    content: `[모의/${q.subject}/${q.unit}] ${q.question.substring(0, 45)}`,
                    detail: JSON.stringify({
                        questionId: q.id,
                        term: q.term || (typeof EXAM_ACTIVE_TERM !== 'undefined' ? EXAM_ACTIVE_TERM : '2026-2-기말'),
                        category: q.category,
                        subject: q.subject,
                        unit: q.unit,
                        question: q.question,
                        chosen: chosenText,
                        answer: answerText,
                        isCorrect,
                        elapsedSec: itemElapsed,
                        suspectGuess,
                        rewardedWon,
                        isMockExam: true,
                        explanation: q.explanation,
                        user: userNickname || '아람',
                        source: '기말고사 실전 모의고사'
                    }),
                    creator: userNickname || '아람'
                });
            }

            if (earnedWon > 0) {
                saveStats();
            }

            try {
                if (logRows.length > 0) {
                    await supabaseClient.from('study_logs').insert(logRows);
                }
            } catch (e) {
                console.error('모의고사 기록 저장 오류:', e);
            }

            const score = Math.round((correctCount / total) * 100);
            mockExamState.phase = 'result';
            mockExamState.isSubmitting = false;
            mockExamState.result = {
                score,
                correctCount,
                total,
                totalElapsedSec,
                earnedWon,
                earnedCouponCount,
                suspectCount,
                subjectBreakdown: Object.values(subjectBreakdown),
                wrongItems
            };

            if (score >= 80 && typeof confetti === 'function') {
                confetti({
                    particleCount: 130,
                    spread: 75,
                    origin: { y: 0.6 },
                    colors: ['#fbbf24', '#8b5cf6', '#10b981', '#60a5fa']
                });
            }

            renderCard();
        }

        function startMockWrongDrill() {
            const res = mockExamState.result;
            if (!res || !res.wrongItems || res.wrongItems.length === 0) return;
            examWrongDrillQueue = res.wrongItems.map(w => w.quiz);
            examWrongDrillIndex = 0;
            examWrongDrillDone = false;
            examWrongDrillLabel = `방금 모의고사 오답 (${examWrongDrillQueue.length}문제)`;
            examSubMode = 'wrong_drill';
            currentExamDisplay = createExamDisplayItem(examWrongDrillQueue[0], true);
            selectedExamOption = null;
            isExamAnswerSubmitted = false;
            examQuestionShownAt = Date.now();
            examNextUnlockAt = 0;
            examLastElapsedSec = 0;
            examLastSuspectGuess = false;
            examLastRewardStatus = 'none';
            examLastRewardWon = 0;
            renderCard();
        }

        function resetMockExamSetup() {
            mockExamState.phase = 'setup';
            mockExamState.result = null;
            renderCard();
        }

        function renderMockExamBlock(container, scheduleBannerHtml, submodeTabsHtml) {
            const piggyHtml = buildExamPiggyBankStripHtml();

            // 1) 시작 전 설정 화면 (과목 선택 없이 전 과목 통합 AI 자동 밸런싱)
            if (mockExamState.phase === 'setup') {
                stopExamTimer();
                const totalPoolLen = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL.length : 0;
                const maxQ = Math.min(MOCK_EXAM_QUESTION_COUNT, totalPoolLen);
                const { plan, metrics } = computeAdaptiveMockAllocation(maxQ);

                const allocChipsHtml = plan.map(p => {
                    const cls = (p.focusLevel === 'weak' || p.focusLevel === 'behind') ? 'focus' : (p.focusLevel === 'good' ? 'good' : '');
                    const accTxt = p.accuracy !== null ? ` · ${p.accuracy}%` : '';
                    return `<span class="exam-adaptive-chip ${cls}"><strong>${escapeHtml(p.subject)}</strong> ${p.count}문제<small>${accTxt}</small></span>`;
                }).join('');

                const focusTipHtml = (metrics.focusSubject && metrics.focusSubject.focusLevel !== 'good')
                    ? `지금은 <strong>${escapeHtml(metrics.focusSubject.subject)}</strong>(${escapeHtml(metrics.focusSubject.focusTag)}) 비중을 자동으로 높여 균형을 맞춰요!`
                    : `전 과목 진도와 정답률을 보고 균형 있게 20문제를 자동 구성해요!`;

                container.innerHTML = `
                    <section class="exam-quiz-card">
                        <div class="exam-heading">📚 기말고사 대비</div>
                        <p class="exam-subtitle">전 과목 통합 AI 맞춤 모의고사 &amp; 성적표 채점</p>
                        ${piggyHtml}
                        ${scheduleBannerHtml}
                        ${submodeTabsHtml}

                        <div class="mock-intro-box">
                            <div class="mock-intro-title">⏱️ AI 통합 실전 모의고사 (${maxQ}문제 · 15분)</div>
                            <p class="mock-intro-desc">
                                과목을 따로 고르지 않아도 AI가 정오답·진도를 분석해 <strong>전 과목을 균형 있게</strong> 출제해요!<br>
                                ${focusTipHtml}${isExamRewardEnabled() ? '<br>처음 맞힌 정답은 <strong>문제당 +50원</strong>이 저금통에 자동 적립돼요 🪙' : ''}
                            </p>
                            <div class="exam-adaptive-chips" style="justify-content:center; margin-bottom:14px;">${allocChipsHtml}</div>
                            <button type="button" class="mock-start-btn" onclick="startMockExam()">🚀 AI 통합 모의고사 시작하기!</button>
                        </div>
                    </section>
                `;
                return;
            }

            // 2) 모의고사 진행 화면
            if (mockExamState.phase === 'running') {
                const items = mockExamState.items;
                const idx = mockExamState.currentIndex;
                const cur = items[idx];
                const answeredCount = items.filter(it => it.selectedOption !== null).length;
                const remSec = Math.max(0, Math.ceil((mockExamState.endsAt - Date.now()) / 1000));
                const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
                const ss = String(remSec % 60).padStart(2, '0');

                const navPillsHtml = items.map((it, i) => {
                    let cls = 'mock-q-pill';
                    if (i === idx) cls += ' current';
                    else if (it.selectedOption !== null) cls += ' answered';
                    return `<button type="button" class="${cls}" onclick="goMockQuestion(${i})">${i + 1}</button>`;
                }).join('');

                const optionsHtml = cur.options.map((opt, optIdx) => {
                    const cls = cur.selectedOption === optIdx ? 'exam-option-btn selected' : 'exam-option-btn';
                    return `<button type="button" class="${cls}" onclick="selectMockOption(${optIdx})"><span>${optIdx + 1}</span>${escapeHtml(opt)}</button>`;
                }).join('');

                const isLast = (idx === items.length - 1);
                const rightBtnHtml = isLast || answeredCount === items.length
                    ? `<button type="button" class="mock-submit-btn" onclick="submitMockExam(false)">✅ 답안지 제출 &amp; 채점 (${answeredCount}/${items.length})</button>`
                    : `<button type="button" class="mock-nav-btn" onclick="goMockQuestion(${idx + 1})">다음 문제 ▶</button>`;

                container.innerHTML = `
                    <section class="exam-quiz-card">
                        <div class="exam-heading">⏱️ 실전 모의고사 진행 중</div>
                        <p class="exam-subtitle">전 과목 통합 AI 맞춤 · 실전 100% 선택형</p>
                        ${submodeTabsHtml}

                        <div class="mock-topbar">
                            <span id="mock-live-timer" class="mock-timer-text">⏱️ 남은 시간 ${mm}:${ss}</span>
                            <span>답안 작성 ${answeredCount} / ${items.length}</span>
                        </div>

                        <div class="mock-nav-grid">${navPillsHtml}</div>

                        <div class="exam-meta">
                            <span>${escapeHtml(cur.quiz.subject)} · ${escapeHtml(cur.quiz.unit)}</span>
                            <span>${idx + 1}번 / ${items.length}문제</span>
                        </div>
                        <div class="exam-category">${escapeHtml(cur.quiz.category)}</div>
                        <div class="exam-question">${escapeHtml(cur.quiz.question)}</div>
                        <div class="exam-options">${optionsHtml}</div>

                        <div class="mock-action-row">
                            <button type="button" class="mock-nav-btn" onclick="goMockQuestion(${idx - 1})" ${idx === 0 ? 'disabled' : ''}>◀ 이전</button>
                            ${rightBtnHtml}
                        </div>
                        ${!isLast && answeredCount < items.length ? `<button type="button" class="exam-back-btn" style="width:100%; margin-top:10px; padding:8px;" onclick="submitMockExam(false)">중간 제출하고 지금 채점하기 (${answeredCount}/${items.length})</button>` : ''}
                    </section>
                `;
                renderExamMath(container);
                startExamTimer();
                return;
            }

            // 3) 모의고사 성적표 & 오답 해설 화면
            stopExamTimer();
            const res = mockExamState.result;
            const mins = Math.floor(res.totalElapsedSec / 60);
            const secs = res.totalElapsedSec % 60;
            const timeLabel = mins > 0 ? `${mins}분 ${secs}초` : `${secs}초`;
            const praiseMsg = res.score >= 90
                ? '🏆 완벽에 가까운 실력이에요! 시험장에서도 자신감 100%!'
                : (res.score >= 75
                    ? '👏 아주 잘했어요! 틀린 문제 몇 개만 잡으면 바로 90점대예요!'
                    : '💪 끝까지 완주한 게 멋져요! 아래 틀린 문제 해설을 보고 바로 다시 도전해 봐요!');

            const subjChipsHtml = res.subjectBreakdown.map(s => {
                const rate = Math.round((s.correct / s.total) * 100);
                const cls = rate >= 80 ? 'good' : (rate < 65 ? 'weak' : '');
                return `<span class="quiz-exam-subj-chip ${cls}">📘 ${escapeHtml(s.subject)} ${rate}% (${s.correct}/${s.total})</span>`;
            }).join('');

            const rewardSummaryHtml = res.earnedWon > 0
                ? `<div class="exam-reward-line">🪙 모의고사 정답 보너스: +${res.earnedWon.toLocaleString()}원 저금통 적립!${res.earnedCouponCount > 0 ? ` 🎉 (2,000원 쿠폰 ${res.earnedCouponCount}장 자동 발급!)` : ''}</div>`
                : (res.suspectCount > 0
                    ? `<div class="quiz-guess-alert-bar">⚠️ 너무 빠르게 찍은 풀이가 감지되어 일부 보너스 적립이 제외됐어요. 천천히 읽고 풀어봐요!</div>`
                    : '');

            let wrongListHtml = '';
            if (res.wrongItems.length === 0) {
                wrongListHtml = `<div style="text-align:center; padding:18px; background:#f0fdf4; border:1px solid #86efac; border-radius:14px; color:#166534; font-weight:bold; margin-bottom:12px;">🎉 단 한 문제도 틀리지 않았어요! 올백 달성!</div>`;
            } else {
                wrongListHtml = `
                    <div style="font:15px 'Jua',sans-serif; color:#c2410c; margin:12px 0 8px;">❌ 틀린 문제 모아보기 (${res.wrongItems.length}문제)</div>
                    ${res.wrongItems.map(w => `
                        <div class="mock-wrong-card">
                            <div style="font-weight:bold; color:#9a3412; margin-bottom:4px;">${w.number}번 [${escapeHtml(w.quiz.subject)} · ${escapeHtml(w.quiz.unit)}] ${escapeHtml(w.quiz.question)}</div>
                            <div style="color:#dc2626;">• 내가 고른 답: ${escapeHtml(w.chosenText)}</div>
                            <div style="color:#16a34a; font-weight:bold;">• 정답: ${escapeHtml(w.answerText)}</div>
                            <div style="color:#475569; margin-top:4px;">💡 ${escapeHtml(w.quiz.explanation)}</div>
                        </div>
                    `).join('')}
                `;
            }

            container.innerHTML = `
                <section class="exam-quiz-card">
                    <div class="exam-heading">📊 실전 모의고사 성적표</div>
                    <p class="exam-subtitle">전 과목 통합 AI 맞춤 · 소요 시간 ${timeLabel}</p>
                    ${piggyHtml}
                    ${submodeTabsHtml}

                    <div class="mock-score-hero">
                        <div class="mock-score-big">${res.score}점</div>
                        <div style="font:15px 'Jua',sans-serif; color:#4f46e5; margin:4px 0 6px;">${res.correctCount} / ${res.total}문제 정답</div>
                        <div style="font-size:12.5px; color:#334155;">${praiseMsg}</div>
                        <div class="quiz-exam-subject-row" style="justify-content:center; margin-top:10px;">${subjChipsHtml}</div>
                    </div>

                    ${rewardSummaryHtml}

                    ${res.wrongItems.length > 0 ? `<button type="button" class="exam-drill-cta" onclick="startMockWrongDrill()">🔥 이번 모의고사 틀린 문제만 바로 재도전 (${res.wrongItems.length}문제)</button>` : ''}
                    <button type="button" class="exam-check-btn" style="margin-top:0; margin-bottom:10px;" onclick="resetMockExamSetup()">🔄 새 모의고사 다시 도전하기</button>

                    ${wrongListHtml}
                </section>
            `;
            renderExamMath(container);
        }

        function startExamWrongDrill(subjectFilter, unitFilter) {
            const analysis = getExamAnalysisData();
            let items = analysis.needReviewItems;
            if (subjectFilter && subjectFilter !== '전체') {
                items = items.filter(it => it.quiz.subject === subjectFilter);
            }
            if (unitFilter) {
                items = items.filter(it => it.quiz.unit === unitFilter);
            }
            if (items.length === 0) {
                alert('선택한 범위에는 지금 복습할 오답이 없어요! 🎉');
                return;
            }
            examWrongDrillQueue = items.map(it => it.quiz);
            examWrongDrillIndex = 0;
            examWrongDrillDone = false;
            examWrongDrillLabel = unitFilter
                ? `${subjectFilter} · ${unitFilter}`
                : (subjectFilter && subjectFilter !== '전체' ? `${subjectFilter} 오답` : '전체 기말 오답');
            examSubMode = 'wrong_drill';
            currentExamDisplay = createExamDisplayItem(examWrongDrillQueue[0], true);
            selectedExamOption = null;
            isExamAnswerSubmitted = false;
            examQuestionShownAt = Date.now();
            examNextUnlockAt = 0;
            examLastElapsedSec = 0;
            examLastSuspectGuess = false;
            examLastRewardStatus = 'none';
            examLastRewardWon = 0;
            renderCard();
        }

        function buildExamScheduleBannerHtml() {
            let scheduleDetailHtml = '';
            if (isExamScheduleOpen && typeof EXAM_SCHEDULE_INFO !== 'undefined') {
                const daysHtml = EXAM_SCHEDULE_INFO.days.map(day => {
                    const itemsStr = day.items.map(it => `<div>• ${it.period} <strong>${escapeHtml(it.subject)}</strong>: ${escapeHtml(it.range)}</div>`).join('');
                    return `<div class="exam-sched-day"><div class="exam-sched-day-title">🗓️ ${escapeHtml(day.date)}</div>${itemsStr}</div>`;
                }).join('');
                scheduleDetailHtml = `<div class="exam-schedule-detail"><div class="exam-sched-time">⏰ ${escapeHtml(EXAM_SCHEDULE_INFO.entryTime)}</div>${daysHtml}</div>`;
            }

            let cheatSheetHtml = '';
            if (isExamCheatSheetOpen && typeof EXAM_CHEAT_SHEET !== 'undefined' && Array.isArray(EXAM_CHEAT_SHEET) && EXAM_CHEAT_SHEET.length > 0) {
                const activeEntry = EXAM_CHEAT_SHEET.find(c => c.subject === examCheatSheetSubject) || EXAM_CHEAT_SHEET[0];
                const tabsHtml = EXAM_CHEAT_SHEET.map(c => {
                    const activeCls = c.subject === activeEntry.subject ? 'active' : '';
                    return `<button type="button" class="exam-cheat-tab ${activeCls}" onclick="setExamCheatSheetSubject('${c.subject}')">${escapeHtml(c.icon)} ${escapeHtml(c.subject)}</button>`;
                }).join('');
                const cardsHtml = activeEntry.items.map(it => `
                    <div class="exam-cheat-card">
                        <div class="exam-cheat-card-title">📌 ${escapeHtml(it.title)}</div>
                        <div class="exam-cheat-card-body">${escapeHtml(it.body)}</div>
                    </div>
                `).join('');
                cheatSheetHtml = `
                    <div class="exam-cheat-panel">
                        <div class="exam-cheat-tabs">${tabsHtml}</div>
                        ${cardsHtml}
                    </div>
                `;
            }

            return `
                <div class="exam-schedule-bar">
                    <div class="exam-schedule-top">
                        <div class="exam-dday-badge">
                            <span>📅 기말고사 (12/14~16)</span>
                            <span class="exam-dday-pill">${getExamDdayText()}</span>
                        </div>
                        <div class="exam-sched-btn-group">
                            <button type="button" class="exam-cheat-toggle ${isExamCheatSheetOpen ? 'active' : ''}" onclick="toggleExamCheatSheet()">${isExamCheatSheetOpen ? '요약 닫기 ▲' : '📖 1분 요약 ▼'}</button>
                            <button type="button" class="exam-sched-toggle" onclick="toggleExamSchedule()">${isExamScheduleOpen ? '시간표 ▲' : '시간표 ▼'}</button>
                        </div>
                    </div>
                    <div class="exam-workbook-bar">
                        <span class="exam-wb-label">🖨️ A4 인쇄 워크북</span>
                        <div class="exam-wb-links">
                            <a href="english_workbook.html" target="_blank" rel="noopener" class="exam-wb-link eng">📘 영어 7·8과</a>
                            <a href="math_workbook.html" target="_blank" rel="noopener" class="exam-wb-link math">📐 수학 닮음·확률</a>
                            <a href="hanmun_final_workbook.html" target="_blank" rel="noopener" class="exam-wb-link hanmun">📜 한문 15~18·23과</a>
                        </div>
                    </div>
                    ${scheduleDetailHtml}
                    ${cheatSheetHtml}
                </div>
            `;
        }

        function buildExamPiggyBankStripHtml() {
            if (!isExamRewardEnabled()) return '';
            const currentWon = (quizBankState && quizBankState.currentPoints) ? quizBankState.currentPoints : 0;
            const percent = Math.min(100, Math.round((currentWon / 2000) * 100));
            const rewardedCount = (quizBankState && Array.isArray(quizBankState.rewardedExamIds))
                ? quizBankState.rewardedExamIds.length : 0;
            return `
                <div class="exam-piggy-strip">
                    <div class="exam-piggy-top">
                        <span>🪙 저금통 ${currentWon.toLocaleString()}원 / 2,000원</span>
                        <span class="exam-piggy-pill">기말 정답 +50원 · 한도 없음! (${rewardedCount}문제 적립)</span>
                    </div>
                    <div class="exam-piggy-bar">
                        <div class="exam-piggy-fill" style="width:${percent}%;"></div>
                    </div>
                </div>
            `;
        }

        function renderExamAnalysisBlock(container, analysis, scheduleBannerHtml, submodeTabsHtml) {
            stopExamTimer();
            const needCount = analysis.needReviewItems.length;
            const termLabel = (typeof EXAM_TERM_LABELS !== 'undefined' && typeof EXAM_ACTIVE_TERM !== 'undefined' && EXAM_TERM_LABELS[EXAM_ACTIVE_TERM])
                ? EXAM_TERM_LABELS[EXAM_ACTIVE_TERM]
                : '2026 중2 2학기 기말고사';

            // 1) 지금 가장 보강이 필요한 단원 TOP 3
            let weakBoxHtml = '';
            if (analysis.weakUnits.length === 0) {
                weakBoxHtml = `
                    <div class="exam-weak-box" style="background:#f0fdf4; border-color:#86efac;">
                        <div class="exam-weak-title" style="color:#166534;">🎯 약점 분석 & 추천 공부 방향</div>
                        <div style="font-size:12.5px; color:#15803d; line-height:1.55;">
                            ${analysis.attemptedCount === 0
                                ? '아직 푼 기말고사 문제가 없어요! [실전 문제 풀기]에서 골고루 풀어보면 부족한 과목·단원이 여기에 자동으로 분석돼요 ✨'
                                : '지금까지 푼 문제 중 미해결 오답이 없어요! 아주 잘하고 있어요 👏 안 풀어본 새 문제에 계속 도전해 봐요!'}
                        </div>
                    </div>
                `;
            } else {
                const topWeak = analysis.weakUnits.slice(0, 3);
                const first = topWeak[0];
                const itemsHtml = topWeak.map((u, idx) => {
                    const safeSubj = escapeHtml(u.subject).replace(/'/g, "\\'");
                    const safeUnit = escapeHtml(u.unit).replace(/'/g, "\\'");
                    return `
                        <div class="exam-weak-item">
                            <div>
                                <strong style="color:#9a3412;">${idx + 1}순위 · ${escapeHtml(u.subject)} &gt; ${escapeHtml(u.unit)}</strong>
                                <div style="font-size:11.5px; color:#64748b; margin-top:2px;">복습 필요 오답 ${u.needReviewCount}개 · 정답률 ${u.accuracy}%</div>
                            </div>
                            <button type="button" class="exam-mini-drill-btn" onclick="startExamWrongDrill('${safeSubj}', '${safeUnit}')">오답 풀기</button>
                        </div>
                    `;
                }).join('');
                weakBoxHtml = `
                    <div class="exam-weak-box">
                        <div class="exam-weak-title">🎯 지금 가장 보강이 필요한 단원</div>
                        <div style="font-size:12px; color:#9a3412; margin-bottom:8px; line-height:1.45;">
                            👉 먼저 <strong>${escapeHtml(first.subject)} [${escapeHtml(first.unit)}]</strong>부터 틀린 문제를 다시 잡아보면 점수가 가장 빨리 올라요!
                        </div>
                        ${itemsHtml}
                    </div>
                `;
            }

            // 2) 과목별 성취도 & 진도 막대 (추후 국·영·수 추가 시 자동 표시)
            const subjCardsHtml = analysis.subjectList.map(s => {
                const progressPct = s.total > 0 ? Math.round((s.attempted / s.total) * 100) : 0;
                const barWidth = s.accuracy !== null ? s.accuracy : progressPct;
                const barCls = s.accuracy === null ? '' : (s.accuracy >= 80 ? 'good' : (s.accuracy < 65 ? 'weak' : ''));
                const accLabel = s.accuracy !== null ? `정답률 ${s.accuracy}%` : '아직 미풀이';
                const safeSubj = escapeHtml(s.subject).replace(/'/g, "\\'");
                const wrongBtn = s.needReviewCount > 0
                    ? `<button type="button" class="exam-mini-drill-btn" style="background:#7c3aed;" onclick="startExamWrongDrill('${safeSubj}', '')">오답 ${s.needReviewCount}개 복습</button>`
                    : `<span style="color:#16a34a; font-weight:bold;">${s.attempted > 0 ? '오답 없음 ✅' : '도전 대기'}</span>`;
                return `
                    <div class="exam-subj-card">
                        <div class="exam-subj-top">
                            <strong>📘 ${escapeHtml(s.subject)}</strong>
                            <span style="font-weight:bold; color:${s.accuracy !== null && s.accuracy < 65 ? '#dc2626' : '#4f46e5'};">${accLabel}</span>
                        </div>
                        <div class="exam-progress-track">
                            <div class="exam-progress-fill ${barCls}" style="width:${Math.max(barWidth, s.attempted > 0 ? 8 : 0)}%;"></div>
                        </div>
                        <div class="exam-subj-meta">
                            <span>진도 ${s.attempted} / ${s.total}문제 (정복 ${s.conqueredCount})</span>
                            ${wrongBtn}
                        </div>
                    </div>
                `;
            }).join('');

            container.innerHTML = `
                <section class="exam-quiz-card">
                    <div class="exam-heading">📚 기말고사 대비</div>
                    <p class="exam-subtitle">취약 과목·단원 분석 & 틀린 문제 집중 복습</p>
                    ${buildExamPiggyBankStripHtml()}
                    ${scheduleBannerHtml}
                    ${submodeTabsHtml}

                    <div class="exam-analysis-summary">
                        <div class="exam-analysis-stat">
                            <div class="val">${analysis.attemptedCount}/${analysis.totalPool}</div>
                            <div class="lbl">풀어본 문제</div>
                        </div>
                        <div class="exam-analysis-stat">
                            <div class="val" style="color:${needCount > 0 ? '#dc2626' : '#16a34a'};">${needCount}개</div>
                            <div class="lbl">복습 필요 오답</div>
                        </div>
                        <div class="exam-analysis-stat">
                            <div class="val" style="color:#059669;">${analysis.conqueredCount}개</div>
                            <div class="lbl">정복 완료 ✅</div>
                        </div>
                    </div>

                    <button type="button" class="exam-report-print-btn" onclick="printExamAnalysisReport(false)">
                        🖨️ 📊 내 학습 데이터 정밀 분석표 (약점·사각지대) A4 1장 인쇄
                    </button>

                    <button type="button" class="exam-drill-cta" onclick="startExamWrongDrill('전체', '')" ${needCount === 0 ? 'disabled' : ''}>
                        ${needCount > 0 ? `🔥 기말 틀린 문제 전체 집중 복습 (${needCount}문제)` : '🎉 지금 복습할 기말 오답이 없어요!'}
                    </button>

                    ${weakBoxHtml}

                    ${(() => {
                        const pool = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL : [];
                        const recs = (typeof UniversalReviewManager !== 'undefined') ? UniversalReviewManager.loadRecords(userNickname || '아람') : {};
                        const uMap = {};
                        pool.forEach(q => {
                            const k = q.subject + '|||' + q.unit;
                            if (!uMap[k]) uMap[k] = { subject: q.subject, unit: q.unit, total: 0, attempted: 0 };
                            uMap[k].total++;
                            const r = recs[q.id];
                            if (r && ((r.correctCount || 0) + (r.wrongCount || 0) > 0)) uMap[k].attempted++;
                        });
                        const blinds = Object.values(uMap).filter(u => u.attempted === 0 || (u.total >= 6 && u.attempted / u.total <= 0.15));
                        if (blinds.length === 0) return '';
                        const chips = blinds.map(b => `<span class="exam-blind-chip"><strong>[${escapeHtml(b.subject)}]</strong> ${escapeHtml(b.unit)} (${b.attempted}/${b.total})</span>`).join('');
                        return `
                            <div class="exam-blind-box">
                                <div class="exam-blind-title">🧭 아직 거의 안 푼 사각지대 단원 (${blinds.length}개)</div>
                                <div class="exam-blind-desc">시험 전에 한 번도 안 풀고 들어가면 위험한 단원들이에요! <strong>[📓 오늘 2+1]</strong> 워크북으로 미리 격파해요.</div>
                                <div class="exam-blind-chips">${chips}</div>
                            </div>
                        `;
                    })()}

                    <div style="font:14px 'Jua',sans-serif; color:#475569; margin:4px 0 8px;">📊 전 6과목 성취도 & 진도 (국·영·수·과·역·한문)</div>
                    <div class="exam-subj-list">${subjCardsHtml}</div>

                    <div class="exam-archive-note">
                        📦 <strong>${escapeHtml(termLabel)}</strong> 누적 문제 은행 연동 중<br>
                        시험이 끝난 뒤에도 문제와 오답 기록은 버리지 않고 학기별로 누적 보관됩니다.
                    </div>
                </section>
            `;
        }

        // ===================================================
        // 🔥 시험 전날(D-1) "정말 이것만은 꼭 보고 가자!" 필승 모드 & A4 1장 인쇄
        // ===================================================
        let examD1DayIndex = null;

        function getDefaultExamD1DayIndex() {
            const now = new Date();
            const dStr = getLocalDateStr(now);
            const hour = now.getHours();
            if ((dStr === '2026-12-14' && hour >= 11) || (dStr === '2026-12-15' && hour < 11)) return 1;
            if ((dStr === '2026-12-15' && hour >= 11) || (dStr === '2026-12-16' && hour < 11)) return 2;
            return 0;
        }

        function getExamD1Days() {
            const days = (typeof EXAM_SCHEDULE_INFO !== 'undefined' && Array.isArray(EXAM_SCHEDULE_INFO.days))
                ? EXAM_SCHEDULE_INFO.days
                : [
                    { date: '12/14(월)', items: [{ subject: '국어' }, { subject: '과학' }] },
                    { date: '12/15(화)', items: [{ subject: '역사' }, { subject: '영어' }] },
                    { date: '12/16(수)', items: [{ subject: '수학' }, { subject: '한문' }] }
                ];
            return days.map((d, idx) => ({
                idx,
                dayLabel: `${idx + 1}일차`,
                date: d.date,
                subjects: (d.items || []).map(it => it.subject)
            }));
        }

        function getExamD1CheckedMap() {
            const key = `examD1Checked_${userNickname || '아람'}`;
            try {
                return JSON.parse(localStorage.getItem(key) || '{}') || {};
            } catch (e) {
                return {};
            }
        }

        function toggleExamD1Check(itemId) {
            const key = `examD1Checked_${userNickname || '아람'}`;
            const map = getExamD1CheckedMap();
            map[itemId] = !map[itemId];
            localStorage.setItem(key, JSON.stringify(map));
            renderCard();
        }

        function selectExamD1Day(idx) {
            examD1DayIndex = idx;
            renderCard();
        }

        function startD1WrongDrill(dayIdx) {
            const days = getExamD1Days();
            const day = days[dayIdx] || days[0];
            const analysis = getExamAnalysisData();
            const items = analysis.needReviewItems.filter(it => day.subjects.includes(it.quiz.subject));
            if (items.length === 0) {
                alert(`${day.dayLabel}(${day.subjects.join('·')})에는 지금 다시 풀 오답이 없어요! 👏 아래 10문제 최종 워밍업을 해볼까요?`);
                return;
            }
            examWrongDrillQueue = items.map(it => it.quiz);
            examWrongDrillIndex = 0;
            examWrongDrillDone = false;
            examWrongDrillLabel = `D-1 ${day.dayLabel} (${day.subjects.join('·')}) 오답 최종 점검`;
            examSubMode = 'wrong_drill';
            currentExamDisplay = createExamDisplayItem(examWrongDrillQueue[0], true);
            selectedExamOption = null;
            isExamAnswerSubmitted = false;
            examQuestionShownAt = Date.now();
            examNextUnlockAt = 0;
            examLastElapsedSec = 0;
            examLastSuspectGuess = false;
            renderCard();
        }

        function startD1FinalSprint(dayIdx) {
            const days = getExamD1Days();
            const day = days[dayIdx] || days[0];
            const metrics = getExamAdaptiveMetrics();
            const picked = [];
            const perSubj = 5;

            day.subjects.forEach(subj => {
                const sm = metrics.subjectMap[subj];
                if (!sm) return;
                const used = new Set();
                const subjPicked = [];

                // 1) 미해결 오답 최대 3문제 우선 편성
                const wrongs = [...sm.needsReviewList].sort((a, b) => {
                    const aU = !a.rec.isCorrect ? 1 : 0;
                    const bU = !b.rec.isCorrect ? 1 : 0;
                    if (bU !== aU) return bU - aU;
                    return (b.rec.wrongCount || 0) - (a.rec.wrongCount || 0);
                });
                for (let i = 0; i < wrongs.length && subjPicked.length < 3 && subjPicked.length < perSubj; i++) {
                    const q = wrongs[i].quiz;
                    if (!used.has(q.id)) {
                        used.add(q.id);
                        subjPicked.push(q);
                    }
                }

                // 2) 미풀이 핵심 문제 단원 균형으로 채우기
                const unseenByUnit = {};
                sm.unseenList.forEach(e => {
                    if (!unseenByUnit[e.quiz.unit]) unseenByUnit[e.quiz.unit] = [];
                    unseenByUnit[e.quiz.unit].push(e.quiz);
                });
                const unitKeys = Object.keys(unseenByUnit);
                let more = true;
                while (more && subjPicked.length < perSubj) {
                    more = false;
                    for (let ui = 0; ui < unitKeys.length && subjPicked.length < perSubj; ui++) {
                        const bucket = unseenByUnit[unitKeys[ui]];
                        if (bucket && bucket.length > 0) {
                            const q = bucket.shift();
                            more = true;
                            if (!used.has(q.id)) {
                                used.add(q.id);
                                subjPicked.push(q);
                            }
                        }
                    }
                }

                // 3) 부족하면 가장 오래 전에 푼 문제로 채우기
                const mastered = [...sm.masteredList].sort((a, b) => new Date(a.rec.lastAttemptAt || 0) - new Date(b.rec.lastAttemptAt || 0));
                for (let i = 0; i < mastered.length && subjPicked.length < perSubj; i++) {
                    const q = mastered[i].quiz;
                    if (!used.has(q.id)) {
                        used.add(q.id);
                        subjPicked.push(q);
                    }
                }
                picked.push(...subjPicked);
            });

            if (picked.length === 0) {
                alert('출제할 문제가 없습니다.');
                return;
            }
            examWrongDrillQueue = interleaveBySubject(picked);
            examWrongDrillIndex = 0;
            examWrongDrillDone = false;
            examWrongDrillLabel = `⚡ D-1 ${day.dayLabel} (${day.subjects.join('·')}) 핵심 ${examWrongDrillQueue.length}문제 최종 워밍업`;
            examSubMode = 'wrong_drill';
            currentExamDisplay = createExamDisplayItem(examWrongDrillQueue[0], true);
            selectedExamOption = null;
            isExamAnswerSubmitted = false;
            examQuestionShownAt = Date.now();
            examNextUnlockAt = 0;
            examLastElapsedSec = 0;
            examLastSuspectGuess = false;
            renderCard();
        }

        function getDayWrongItemsForD1(daySubjects, fromDadView = false) {
            if (!fromDadView) {
                const analysis = getExamAnalysisData();
                return analysis.needReviewItems
                    .filter(it => daySubjects.includes(it.quiz.subject))
                    .map(it => ({
                        subject: it.quiz.subject,
                        unit: it.quiz.unit || '',
                        question: it.quiz.question,
                        answer: it.quiz.options[it.quiz.answer] || '',
                        explanation: it.quiz.explanation || '',
                        wrongCount: it.rec.wrongCount || 1
                    }));
            }
            // 아빠 화면에서는 Supabase에서 불러온 아람이 recentQuizLogs 기반으로 해당 2과목 오답 추출
            const byKey = {};
            [...(recentQuizLogs || [])].reverse().forEach(l => {
                if (l.subject !== 'EXAM_QUIZ') return;
                let d = {};
                try { d = JSON.parse(l.detail); } catch (e) { return; }
                if (!daySubjects.includes(d.subject)) return;
                const key = d.questionId || d.question || l.content;
                if (!key) return;
                if (!byKey[key]) {
                    byKey[key] = {
                        subject: d.subject,
                        unit: d.unit || '',
                        question: d.question || l.content,
                        answer: d.answer || '',
                        explanation: d.explanation || '',
                        wrongCount: 0,
                        lastCorrect: true
                    };
                }
                if (!d.isCorrect) {
                    byKey[key].wrongCount++;
                    byKey[key].lastCorrect = false;
                } else {
                    byKey[key].lastCorrect = true;
                }
            });
            return Object.values(byKey)
                .filter(x => x.wrongCount > 0 && !x.lastCorrect)
                .sort((a, b) => b.wrongCount - a.wrongCount);
        }

        function printD1CheatSheet(dayIdx, fromDadView = false) {
            const days = getExamD1Days();
            const day = days[dayIdx] || days[0];
            const essentialsMap = (typeof EXAM_LAST_MINUTE_ESSENTIALS !== 'undefined') ? EXAM_LAST_MINUTE_ESSENTIALS : {};
            const wrongItems = getDayWrongItemsForD1(day.subjects, fromDadView).slice(0, 8);
            const studentLabel = fromDadView ? getTargetChild() : (userNickname || '아람');

            const subjectsHtml = day.subjects.map(subj => {
                const list = essentialsMap[subj] || [];
                const rows = list.map((item, idx) => `
                    <div class="item">
                        <div class="item-top">
                            <span class="chk">☐</span>
                            <span class="tag">${escapeHtml(item.tag)}</span>
                            <strong>${idx + 1}. ${escapeHtml(item.title)}</strong>
                        </div>
                        <div class="item-body">${escapeHtml(item.body)}</div>
                    </div>
                `).join('');
                return `
                    <div class="subj-box">
                        <div class="subj-head">📌 ${escapeHtml(subj)} — 이것만은 꼭 외우고 들어가기!</div>
                        ${rows}
                    </div>
                `;
            }).join('');

            const wrongsHtml = wrongItems.length > 0 ? `
                <div class="wrong-box">
                    <div class="wrong-head">💥 ${escapeHtml(studentLabel)}이(가) 실제로 틀렸던 함정 TOP ${wrongItems.length} (마지막 1분 점검!)</div>
                    <div class="wrong-grid">
                        ${wrongItems.map((w, i) => `
                            <div class="wrong-item">
                                <div class="w-q"><strong>[${escapeHtml(w.subject)}]</strong> ${i + 1}. ${escapeHtml(w.question)}</div>
                                <div class="w-a">⭕ 정답: ${escapeHtml(w.answer)}</div>
                                ${w.explanation ? `<div class="w-e">💡 ${escapeHtml(w.explanation)}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : `
                <div class="wrong-box empty">
                    <div class="wrong-head">✨ ${escapeHtml(studentLabel)}의 ${day.subjects.join('·')} 미해결 오답 없음!</div>
                    <div style="font-size:9pt; color:#166534;">위의 핵심 체크리스트만 한 번 더 소리 내어 읽고 자신 있게 시험장에 들어가세요! 💪</div>
                </div>
            `;

            const win = window.open('', '_blank', 'width=900,height=1050');
            if (!win) {
                alert('팝업이 차단되어 있습니다. 브라우저 팝업 허용 후 다시 눌러 주세요!');
                return;
            }
            win.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>D-1 필승 요약 (${day.dayLabel} ${day.subjects.join('·')})</title>
            <style>
                @page { size: A4 portrait; margin: 10mm; }
                * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; margin: 0; padding: 14px; color: #1e293b; background: #f1f5f9; font-size: 9pt; line-height: 1.45; }
                .bar { max-width: 210mm; margin: 0 auto 10px; background: #1e1b4b; color: #fff; padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
                .bar button { background: #f59e0b; color: #1e1b4b; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 800; cursor: pointer; }
                .sheet { max-width: 210mm; margin: 0 auto; background: #fff; padding: 11mm 12mm; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.1); }
                .hero { background: linear-gradient(135deg, #c2410c, #ea580c); color: #fff; padding: 10px 14px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
                .hero h1 { margin: 0; font-size: 14pt; }
                .hero .sub { font-size: 8.5pt; opacity: .95; }
                .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
                .subj-box { border: 1.4px solid #cbd5e1; border-radius: 8px; padding: 8px 9px; }
                .subj-head { font-size: 10pt; font-weight: 800; color: #1e3a8a; border-bottom: 2px solid #3b82f6; padding-bottom: 4px; margin-bottom: 6px; }
                .item { border-bottom: 1px dashed #e2e8f0; padding: 4px 0; }
                .item:last-child { border-bottom: none; }
                .item-top { font-size: 8.8pt; margin-bottom: 2px; }
                .chk { font-size: 10pt; margin-right: 3px; color: #ea580c; }
                .tag { display: inline-block; background: #ffedd5; color: #c2410c; font-size: 7.5pt; font-weight: 800; padding: 1px 5px; border-radius: 4px; margin-right: 4px; }
                .item-body { font-size: 8.2pt; color: #334155; padding-left: 16px; }
                .wrong-box { border: 1.5px solid #fca5a5; background: #fff5f5; border-radius: 8px; padding: 8px 10px; }
                .wrong-box.empty { border-color: #86efac; background: #f0fdf4; }
                .wrong-head { font-size: 9.8pt; font-weight: 800; color: #b91c1c; margin-bottom: 6px; }
                .wrong-box.empty .wrong-head { color: #166534; }
                .wrong-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
                .wrong-item { background: #fff; border: 1px solid #fecaca; border-radius: 6px; padding: 5px 7px; font-size: 8pt; break-inside: avoid; }
                .w-q { font-weight: 700; color: #0f172a; margin-bottom: 2px; }
                .w-a { color: #059669; font-weight: 700; }
                .w-e { color: #64748b; font-size: 7.6pt; margin-top: 2px; }
                @media print { body { background: #fff; padding: 0; } .bar { display: none; } .sheet { box-shadow: none; padding: 0; max-width: none; } }
            </style></head><body>
            <div class="bar"><span>🔥 시험 전날 D-1 필승 1장 요약 (${day.dayLabel} · ${day.date} · ${day.subjects.join(' & ')})</span><button onclick="window.print()">🖨️ A4 인쇄 / PDF 저장</button></div>
            <div class="sheet">
                <div class="hero">
                    <div><h1>🔥 D-1 정말 이것만은 보고 가자! (${day.dayLabel}: ${day.subjects.join(' · ')})</h1><div class="sub">시험일: ${day.date} | 08:30 입실 · 1교시 ${day.subjects[0] || ''} · 2교시 ${day.subjects[1] || ''}</div></div>
                    <div style="font-weight:800; font-size:9.5pt; background:rgba(255,255,255,.2); padding:4px 10px; border-radius:999px;">${escapeHtml(studentLabel)} 파이널 팩</div>
                </div>
                <div class="cols">${subjectsHtml}</div>
                ${wrongsHtml}
            </div></body></html>`);
            win.document.close();
        }

        function renderExamD1Block(container, analysis, scheduleBannerHtml, submodeTabsHtml) {
            stopExamTimer();
            const days = getExamD1Days();
            const defaultDayIdx = getDefaultExamD1DayIndex();
            if (examD1DayIndex === null || examD1DayIndex < 0 || examD1DayIndex >= days.length) {
                examD1DayIndex = defaultDayIdx;
            }
            const curDay = days[examD1DayIndex];
            const essentialsMap = (typeof EXAM_LAST_MINUTE_ESSENTIALS !== 'undefined') ? EXAM_LAST_MINUTE_ESSENTIALS : {};
            const checkedMap = getExamD1CheckedMap();
            const imminent = getExamImminentBoostInfo();

            const dayTabsHtml = days.map(d => {
                const isTomorrow = imminent.active && d.subjects.some(s => imminent.boostSubjects.includes(s));
                return `
                    <button type="button" class="d1-day-btn ${d.idx === examD1DayIndex ? 'active' : ''}" onclick="selectExamD1Day(${d.idx})">
                        <div class="d1-day-top">${d.dayLabel} ${isTomorrow ? '<span class="d1-now-dot">내일!</span>' : ''}</div>
                        <div class="d1-day-sub">${d.subjects.join(' · ')}</div>
                    </button>
                `;
            }).join('');

            let totalCheckItems = 0;
            let checkedCount = 0;
            const essentialsSectionsHtml = curDay.subjects.map(subj => {
                const list = essentialsMap[subj] || [];
                const itemsHtml = list.map(item => {
                    totalCheckItems++;
                    const isChecked = !!checkedMap[item.id];
                    if (isChecked) checkedCount++;
                    return `
                        <div class="d1-check-card ${isChecked ? 'checked' : ''}" onclick="toggleExamD1Check('${item.id}')">
                            <div class="d1-check-box">${isChecked ? '✅' : '⬜'}</div>
                            <div class="d1-check-content">
                                <div class="d1-check-head">
                                    <span class="d1-tag">${escapeHtml(item.tag)}</span>
                                    <span class="d1-check-title">${escapeHtml(item.title)}</span>
                                </div>
                                <div class="d1-check-body">${escapeHtml(item.body)}</div>
                            </div>
                        </div>
                    `;
                }).join('');

                return `
                    <div class="d1-subject-block">
                        <div class="d1-subject-title">📌 ${escapeHtml(subj)} — 시험 직전 절대 암기 (${list.length}개)</div>
                        ${itemsHtml}
                    </div>
                `;
            }).join('');

            const checkPct = totalCheckItems > 0 ? Math.round((checkedCount / totalCheckItems) * 100) : 0;
            const dayWrongs = getDayWrongItemsForD1(curDay.subjects, false);

            const wrongCardsHtml = dayWrongs.length > 0
                ? dayWrongs.slice(0, 10).map((w, idx) => `
                    <div class="d1-wrong-card">
                        <div class="d1-wrong-top">
                            <span class="d1-wrong-subj">${escapeHtml(w.subject)}${w.unit ? ` · ${escapeHtml(w.unit)}` : ''}</span>
                            <span class="d1-wrong-cnt">오답 ${w.wrongCount}회</span>
                        </div>
                        <div class="d1-wrong-q">${idx + 1}. ${escapeHtml(w.question)}</div>
                        <div class="d1-wrong-a">⭕ 정답: ${escapeHtml(w.answer)}</div>
                        ${w.explanation ? `<div class="d1-wrong-e">💡 ${escapeHtml(w.explanation)}</div>` : ''}
                    </div>
                `).join('')
                : `<div class="d1-wrong-empty">🎉 ${curDay.subjects.join('·')}에 미해결 오답이 없어요! 위 필수 체크리스트를 한 번 더 훑고 10문제 워밍업으로 감각만 유지하세요!</div>`;

            container.innerHTML = `
                <section class="exam-quiz-card">
                    <div class="exam-heading">🔥 D-1 이것만은 꼭 보고 가자!</div>
                    <p class="exam-subtitle">시험 전날 밤 · 등교 전 5분 필승 파이널 팩</p>
                    ${scheduleBannerHtml}
                    ${submodeTabsHtml}

                    <div class="d1-day-tabs">${dayTabsHtml}</div>

                    <div class="d1-hero-card">
                        <div class="d1-hero-top">
                            <span>🎯 <strong>${curDay.dayLabel} (${curDay.date})</strong> : ${curDay.subjects.join(' · ')}</span>
                            <span class="d1-progress-pill">${checkedCount} / ${totalCheckItems} 확인 (${checkPct}%)</span>
                        </div>
                        <div class="d1-progress-track">
                            <div class="d1-progress-fill" style="width:${checkPct}%;"></div>
                        </div>
                        <div class="d1-action-grid">
                            <button type="button" class="d1-action-btn primary" onclick="startD1FinalSprint(${curDay.idx})">⚡ ${curDay.subjects.join('·')} 핵심 10문제 워밍업</button>
                            <button type="button" class="d1-action-btn warn" onclick="startD1WrongDrill(${curDay.idx})" ${dayWrongs.length === 0 ? 'disabled' : ''}>🔁 이 날 내 오답만 풀기 (${dayWrongs.length})</button>
                        </div>
                        <button type="button" class="d1-print-btn" onclick="printD1CheatSheet(${curDay.idx}, false)">🖨️ ${curDay.dayLabel}(${curDay.subjects.join('·')}) 필승 요약 A4 1장 인쇄</button>
                    </div>

                    ${checkPct === 100 ? `<div class="d1-complete-banner">🏆 ${curDay.dayLabel} 필수 암기 100% 체크 완료! 자신감을 갖고 시험 잘 보고 와요! 💖</div>` : ''}

                    <div class="d1-section-label">✅ 1단계. 소리 내어 읽고 터치해 체크하세요!</div>
                    ${essentialsSectionsHtml}

                    <div class="d1-section-label" style="margin-top:14px;">💥 2단계. 내가 틀렸던 문제만 30초 눈으로 복습 (${dayWrongs.length}개)</div>
                    <div class="d1-wrong-list">${wrongCardsHtml}</div>
                </section>
            `;
            renderExamMath(container);
        }

