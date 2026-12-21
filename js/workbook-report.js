// [js/workbook-report.js] AI 2+1 workbook engine & full subject A4 report
        // ===================================================
        // 📓 오늘 꼭 알자! AI 학습 로그 분석 2+1 맞춤 워크북 엔진
        // ===================================================
        let wbActiveTopicId = null;
        let wbSession = null;
        let wbShowAllMap = false;
        let wbMapSubjectFilter = '전체';
        let dadWbRotationOffset = 0;

        const WB_DAILY_PLAN_VERSION = 2;

        function getOffsetDateStr(baseDateStr, offsetDays) {
            try {
                const parts = String(baseDateStr || getLocalDateStr(new Date())).split('-').map(Number);
                const d = new Date(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + offsetDays);
                return getLocalDateStr(d);
            } catch (e) {
                return getLocalDateStr(new Date());
            }
        }

        function getWorkbookDayIndex(dateStr) {
            try {
                const parts = String(dateStr || getLocalDateStr(new Date())).split('-').map(Number);
                const targetUtc = Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
                const baseUtc = Date.UTC(2026, 11, 8); // 2026-12-08 기준일 (Day 0)
                return Math.max(0, Math.floor((targetUtc - baseUtc) / 86400000));
            } catch (e) {
                return 0;
            }
        }

        function getWorkbookDailyPlanStorageKey(user, dateStr) {
            const u = user || userNickname || '아람';
            const d = dateStr || getLocalDateStr(new Date());
            return `study_wb_daily_plan_${u}_${d}`;
        }

        function invalidateDailyWorkbookPlanIfFresh() {
            try {
                const todayStr = getLocalDateStr(new Date());
                const key = getWorkbookDailyPlanStorageKey(null, todayStr);
                const raw = localStorage.getItem(key);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                const completedIds = new Set(Array.isArray(quizBankState.completedWorkbookIds) ? quizBankState.completedWorkbookIds : []);
                const completedDates = (quizBankState.workbookCompletedDates && typeof quizBankState.workbookCompletedDates === 'object')
                    ? quizBankState.workbookCompletedDates : {};
                const hasCompletedBeforeToday = Array.isArray(parsed?.ids) && parsed.ids.some(id => completedIds.has(id) && completedDates[id] && completedDates[id] !== todayStr);
                // 구버전 캐시, 동기화 전 빈 기록 캐시, 어제 이전 완료 주제가 포함된 캐시는 자동 갱신
                if (!parsed || parsed.planVersion !== WB_DAILY_PLAN_VERSION || parsed.synced === false || hasCompletedBeforeToday) {
                    localStorage.removeItem(key);
                }
            } catch (e) {}
        }

        function pickOneWorkbookSet(pool) {
            if (!Array.isArray(pool) || pool.length === 0) return [];
            const getWrongs = c => (c.wrongAttempts !== undefined ? c.wrongAttempts : (c.wrong || 0));
            const getUnsolved = c => (c.unsolvedWrongCount !== undefined ? c.unsolvedWrongCount : (c.unsolved || 0));

            // 🥇 필수 1 (약점 격파): 오답이 있는 단원 중 weaknessScore 최고 1위 (오답 없으면 전체 최고 점수)
            const withWrongs = pool.filter(c => getWrongs(c) > 0 || getUnsolved(c) > 0);
            const slot1Pool = withWrongs.length > 0 ? withWrongs : pool;
            const slot1 = [...slot1Pool].sort((a, b) => (b.weaknessScore - a.weaknessScore) || a.topic.id.localeCompare(b.topic.id))[0];
            if (!slot1) return [];

            // 🥈 필수 2 (사각지대/임박 공략): 1번과 다른 과목 중에서 blindSpotScore + 약점 가중 최고
            const restAfter1 = pool.filter(c => c.topic.id !== slot1.topic.id);
            const diffSubj2 = restAfter1.filter(c => c.topic.subject !== slot1.topic.subject);
            const slot2Pool = diffSubj2.length > 0 ? diffSubj2 : restAfter1;
            const slot2 = [...slot2Pool].sort((a, b) => {
                const sa = a.blindSpotScore + a.weaknessScore * 0.42;
                const sb = b.blindSpotScore + b.weaknessScore * 0.42;
                return (sb - sa) || a.topic.id.localeCompare(b.topic.id);
            })[0];

            // ⭐ 보너스 +1 (탄력 도전): 1·2번과 다른 과목 우선, 종합 우선순위 1위
            const usedIds = new Set([slot1?.topic.id, slot2?.topic.id].filter(Boolean));
            const usedSubjs = new Set([slot1?.topic.subject, slot2?.topic.subject].filter(Boolean));
            const restAfter2 = pool.filter(c => !usedIds.has(c.topic.id));
            const diffSubj3 = restAfter2.filter(c => !usedSubjs.has(c.topic.subject));
            const slot3Pool = diffSubj3.length > 0 ? diffSubj3 : restAfter2;
            const slot3 = [...slot3Pool].sort((a, b) => {
                const sa = Math.max(a.weaknessScore, a.blindSpotScore);
                const sb = Math.max(b.weaknessScore, b.blindSpotScore);
                return (sb - sa) || a.topic.id.localeCompare(b.topic.id);
            })[0];

            return [slot1, slot2, slot3].filter(Boolean);
        }

        function pickDailyWorkbookSlots(analyzed, opts = {}) {
            const dateStr = opts.dateStr || getLocalDateStr(new Date());
            const rotationOffset = Math.max(0, Number(opts.rotationOffset) || 0);
            const yesterdayExcludeSet = new Set(Array.isArray(opts.yesterdayIds) ? opts.yesterdayIds : []);
            const currentExcludeSet = new Set(Array.isArray(opts.currentIds) ? opts.currentIds : []);

            // 어제 이전에 이미 정복한 주제는 제외하고, 미정복 + 오늘 정복한 주제 후보군에서 선정
            let baseCandidates = analyzed.filter(a => !a.isCompleted || a.completedToday);
            if (baseCandidates.length < 3) {
                baseCandidates = [...analyzed];
            }

            // 후보군을 3개씩 겹치지 않는 우선순위 세트(Wave)로 분할
            const waves = [];
            let remaining = [...baseCandidates];
            while (remaining.length >= 3) {
                const set = pickOneWorkbookSet(remaining);
                if (set.length < 3) break;
                waves.push(set);
                const pickedSet = new Set(set.map(x => x.topic.id));
                remaining = remaining.filter(x => !pickedSet.has(x.topic.id));
            }
            if (remaining.length > 0 && baseCandidates.length >= 3) {
                const remIds = new Set(remaining.map(x => x.topic.id));
                const fillers = baseCandidates.filter(x => !remIds.has(x.topic.id));
                const extra = pickOneWorkbookSet(fillers);
                const combined = [...remaining, ...extra].slice(0, 3);
                if (combined.length >= 2) waves.push(combined);
            }
            if (waves.length === 0) {
                return { picked: pickOneWorkbookSet(baseCandidates), waveIdx: 0, totalWaves: 1 };
            }

            // 날짜별 자동 순환 인덱스 (이미 완료된 세트 수만큼 보정하여 완료한 경우 건너뛰기 방지)
            const completedBeforeToday = analyzed.filter(a => a.isCompleted && !a.completedToday).length;
            const dayIdx = getWorkbookDayIndex(dateStr);
            const autoWaveIdx = Math.max(0, dayIdx - Math.floor(completedBeforeToday / 3)) % waves.length;

            let chosenIdx = (autoWaveIdx + rotationOffset) % waves.length;

            // 수동 교체(rotationOffset > 0) 시 현재 화면과 동일한 세트면 다음 세트로 이동
            if (rotationOffset > 0 && currentExcludeSet.size > 0 && waves.length > 1) {
                const overlapsAll = waves[chosenIdx].every(x => currentExcludeSet.has(x.topic.id));
                if (overlapsAll) {
                    chosenIdx = (chosenIdx + 1) % waves.length;
                }
            } else if (rotationOffset === 0 && yesterdayExcludeSet.size > 0 && waves.length > 1) {
                // 자동 선정 시 어제 추천했던 주제와 겹치면 겹침이 가장 적은 다음 세트를 선택
                const overlapCount = idx => waves[idx].filter(x => yesterdayExcludeSet.has(x.topic.id)).length;
                if (overlapCount(chosenIdx) > 0) {
                    let bestIdx = chosenIdx;
                    let bestOverlap = overlapCount(chosenIdx);
                    for (let step = 1; step < waves.length; step++) {
                        const candIdx = (chosenIdx + step) % waves.length;
                        const ov = overlapCount(candIdx);
                        if (ov < bestOverlap) {
                            bestOverlap = ov;
                            bestIdx = candIdx;
                            if (ov === 0) break;
                        }
                    }
                    chosenIdx = bestIdx;
                }
            }

            return {
                picked: waves[chosenIdx],
                waveIdx: chosenIdx,
                totalWaves: waves.length
            };
        }

        function getWorkbookTopicPool(topic) {
            if (!topic || typeof EXAM_QUIZ_POOL === 'undefined' || !Array.isArray(EXAM_QUIZ_POOL)) return [];
            if (Array.isArray(topic.quizIds) && topic.quizIds.length > 0) {
                const idSet = new Set(topic.quizIds);
                return EXAM_QUIZ_POOL.filter(q => idSet.has(q.id));
            }
            const unitSet = new Set(topic.units || []);
            return EXAM_QUIZ_POOL.filter(q => q.subject === topic.subject && unitSet.has(q.unit));
        }

        function getWorkbookExamDayUrgency(examDay) {
            const now = new Date();
            const dStr = getLocalDateStr(now);
            const hour = now.getHours();

            // 2일차 직전 (12/14 오후 ~ 12/15 오전): 1일차(국어·과학) 종료, 2일차(역사·영어) 최우선
            if ((dStr === '2026-12-14' && hour >= 11) || (dStr === '2026-12-15' && hour < 11)) {
                if (examDay === 2) return 45;
                if (examDay === 3) return 18;
                return -60;
            }
            // 3일차 직전 (12/15 오후 ~ 12/16 오전): 1·2일차 종료, 3일차(수학·한문) 최우선
            if ((dStr === '2026-12-15' && hour >= 11) || (dStr === '2026-12-16' && hour < 11)) {
                if (examDay === 3) return 55;
                return -70;
            }
            // 시험 전 (12/8 ~ 12/14 오전): 1일차(국어·과학) > 2일차(역사·영어) > 3일차(수학·한문)
            if (examDay === 1) return 26;
            if (examDay === 2) return 15;
            return 7;
        }

        function analyzeWorkbookTopics() {
            const topics = (typeof EXAM_WORKBOOK_TOPICS !== 'undefined' && Array.isArray(EXAM_WORKBOOK_TOPICS))
                ? EXAM_WORKBOOK_TOPICS : [];
            const activeUser = userNickname || '아람';
            const records = (typeof UniversalReviewManager !== 'undefined')
                ? UniversalReviewManager.loadRecords(activeUser)
                : {};
            const completedIds = Array.isArray(quizBankState.completedWorkbookIds) ? quizBankState.completedWorkbookIds : [];
            const completedDates = (quizBankState.workbookCompletedDates && typeof quizBankState.workbookCompletedDates === 'object')
                ? quizBankState.workbookCompletedDates : {};
            const todayStr = getLocalDateStr(new Date());

            return topics.map((topic, idx) => {
                const qPool = getWorkbookTopicPool(topic);
                let attempted = 0;
                let correctAttempts = 0;
                let wrongAttempts = 0;
                let unsolvedWrongCount = 0;
                let wrongQCount = 0;

                qPool.forEach(q => {
                    const rec = records[q.id];
                    if (rec && ((rec.correctCount || 0) + (rec.wrongCount || 0) > 0)) {
                        attempted++;
                        correctAttempts += (rec.correctCount || 0);
                        wrongAttempts += (rec.wrongCount || 0);
                        if ((rec.wrongCount || 0) > 0) wrongQCount++;
                        if (!rec.isCorrect) unsolvedWrongCount++;
                    }
                });

                const total = qPool.length;
                const totalTries = correctAttempts + wrongAttempts;
                const accuracy = totalTries > 0 ? Math.round((correctAttempts / totalTries) * 100) : null;
                const unseenRatio = total > 0 ? (total - attempted) / total : 0;
                const urgency = getWorkbookExamDayUrgency(topic.examDay);
                const isCompleted = completedIds.includes(topic.id);
                const completedDate = completedDates[topic.id] || '';
                const completedToday = isCompleted && completedDate === todayStr;

                // 약점 격파 점수: 최근 미해결 오답 + 누적 오답 + 저정답률 + 시험 임박도
                const weaknessScore =
                    unsolvedWrongCount * 38 +
                    wrongAttempts * 11 +
                    (accuracy !== null ? (100 - accuracy) * 0.65 : 0) +
                    urgency;

                // 사각지대/임박 공략 점수: 미시도 비율 + 시험 임박도 + 오답 보정
                const blindSpotScore =
                    unseenRatio * 52 +
                    urgency * 1.45 +
                    unsolvedWrongCount * 22 +
                    wrongAttempts * 4;

                // 사람이 한눈에 이해할 AI 선정 근거 문구
                let reasonBadge = '';
                let reasonDetail = '';
                if (wrongAttempts >= 5 || unsolvedWrongCount > 0) {
                    reasonBadge = `💥 오답 ${wrongAttempts}회${accuracy !== null ? ` · 정답률 ${accuracy}%` : ''}`;
                    reasonDetail = unsolvedWrongCount > 0
                        ? `최근 틀린 미해결 문항(${unsolvedWrongCount}개) 포함 오답이 집중된 최우선 약점 단원이에요.`
                        : `지금까지 오답 ${wrongAttempts}회가 누적되어 개념을 한 번 제대로 잡아야 해요.`;
                } else if (attempted <= 1 && total > 0) {
                    reasonBadge = `🧭 미시도 사각지대 (${attempted}/${total}문제)`;
                    reasonDetail = `${topic.examDay}일차 시험 범위인데 아직 거의 안 풀어본 사각지대예요. 미리 정복해 두면 D-1이 편해져요!`;
                } else if (wrongAttempts > 0) {
                    reasonBadge = `⚡ 오답 ${wrongAttempts}회 · 진도 ${attempted}/${total}`;
                    reasonDetail = `틀린 흔적이 남아 있는 단원이에요. 워크북 5분이면 완벽하게 굳힐 수 있어요.`;
                } else {
                    reasonBadge = `📘 ${topic.examDay}일차 핵심 (${attempted}/${total} 진행)`;
                    reasonDetail = `시험 전 꼭 한 번 정리해 두면 든든한 출제 1순위 단원이에요.`;
                }

                return {
                    topic,
                    index: idx,
                    total,
                    attempted,
                    correctAttempts,
                    wrongAttempts,
                    wrongQCount,
                    unsolvedWrongCount,
                    accuracy,
                    unseenRatio,
                    urgency,
                    weaknessScore,
                    blindSpotScore,
                    isCompleted,
                    completedDate,
                    completedToday,
                    reasonBadge,
                    reasonDetail
                };
            });
        }

        function getDailyWorkbookPlan(forceRefresh = false, rotateNext = false) {
            const analyzed = analyzeWorkbookTopics();
            const byId = {};
            analyzed.forEach(item => { byId[item.topic.id] = item; });

            const activeUser = userNickname || '아람';
            const todayStr = getLocalDateStr(new Date());
            const yesterdayStr = getOffsetDateStr(todayStr, -1);
            const key = getWorkbookDailyPlanStorageKey(activeUser, todayStr);

            let prevSaved = null;
            try {
                const raw = localStorage.getItem(key);
                if (raw) prevSaved = JSON.parse(raw);
            } catch (e) {}

            let pickedIds = null;
            let rotationOffset = (prevSaved && Number.isFinite(prevSaved.rotationOffset)) ? prevSaved.rotationOffset : 0;

            if (!forceRefresh && !rotateNext && prevSaved && prevSaved.planVersion === WB_DAILY_PLAN_VERSION) {
                if (Array.isArray(prevSaved.ids) && prevSaved.ids.length >= 2 && prevSaved.ids.every(id => byId[id])) {
                    const hasCompletedBeforeToday = prevSaved.ids.some(id => byId[id].isCompleted && !byId[id].completedToday);
                    if (!hasCompletedBeforeToday) {
                        pickedIds = prevSaved.ids;
                    }
                }
            }

            if (!pickedIds) {
                if (rotateNext) {
                    rotationOffset = rotationOffset + 1;
                }

                // 어제 추천됐던 주제 ID 수집 (로컬 캐시 + 클라우드 동기화 기록)
                const yesterdayIdSet = new Set();
                try {
                    const yRaw = localStorage.getItem(getWorkbookDailyPlanStorageKey(activeUser, yesterdayStr));
                    if (yRaw) {
                        const yParsed = JSON.parse(yRaw);
                        if (yParsed && Array.isArray(yParsed.ids)) yParsed.ids.forEach(id => yesterdayIdSet.add(id));
                    }
                } catch (e) {}
                if (quizBankState.workbookDailyPlans && Array.isArray(quizBankState.workbookDailyPlans[yesterdayStr])) {
                    quizBankState.workbookDailyPlans[yesterdayStr].forEach(id => yesterdayIdSet.add(id));
                }

                const prevIds = (prevSaved && Array.isArray(prevSaved.ids)) ? prevSaved.ids : [];
                const pickRes = pickDailyWorkbookSlots(analyzed, {
                    dateStr: todayStr,
                    yesterdayIds: Array.from(yesterdayIdSet),
                    currentIds: rotateNext ? prevIds : [],
                    rotationOffset
                });

                pickedIds = pickRes.picked.map(x => x.topic.id);
                try {
                    localStorage.setItem(key, JSON.stringify({
                        planVersion: WB_DAILY_PLAN_VERSION,
                        ids: pickedIds,
                        synced: !!hasReviewSynced,
                        rotationOffset,
                        createdAt: new Date().toISOString()
                    }));
                } catch (e) {}

                // 클라우드 동기화용 일별 추천 이력 갱신 (다른 기기·아빠 인쇄와 일치)
                if (activeUser && activeUser !== '아빠' && activeUser !== '희진부모') {
                    if (!quizBankState.workbookDailyPlans || typeof quizBankState.workbookDailyPlans !== 'object') {
                        quizBankState.workbookDailyPlans = {};
                    }
                    const prevCloud = quizBankState.workbookDailyPlans[todayStr];
                    const planChanged = !Array.isArray(prevCloud) || prevCloud.join(',') !== pickedIds.join(',');
                    if (planChanged) {
                        quizBankState.workbookDailyPlans[todayStr] = pickedIds;
                        quizBankState.workbookDailyPlans = pruneWorkbookDailyPlans(quizBankState.workbookDailyPlans);
                        try {
                            localStorage.setItem('studyQuizState_' + activeUser, JSON.stringify(quizBankState));
                        } catch (e) {}
                        if (hasReviewSynced) {
                            if (quizBankSyncTimer) clearTimeout(quizBankSyncTimer);
                            quizBankSyncTimer = setTimeout(() => { saveQuizBankToSupabase(); }, 800);
                        }
                    }
                }
            }

            const slots = pickedIds.map((id, idx) => {
                const info = byId[id];
                const roleLabel = idx === 0
                    ? '🔥 필수 1 · 약점 격파'
                    : (idx === 1 ? '🧭 필수 2 · 사각지대/임박' : '⭐ 보너스 +1 · 탄력 도전');
                const roleType = idx < 2 ? 'required' : 'bonus';
                return { ...info, slotIdx: idx, roleLabel, roleType };
            });

            const requiredSlots = slots.slice(0, 2);
            const requiredDoneCount = requiredSlots.filter(s => s.isCompleted).length;
            const bonusDone = slots[2] ? slots[2].isCompleted : false;
            const totalConquered = analyzed.filter(a => a.isCompleted).length;
            const totalTopics = analyzed.length;
            const d1ReliefPct = totalTopics > 0 ? Math.round((totalConquered / totalTopics) * 100) : 0;

            return {
                slots,
                analyzed,
                requiredDoneCount,
                bonusDone,
                totalConquered,
                totalTopics,
                d1ReliefPct,
                rotationOffset
            };
        }

        function refreshDailyWorkbookPlan() {
            getDailyWorkbookPlan(true, true);
            renderCard();
        }

        function toggleWbAllMap() {
            wbShowAllMap = !wbShowAllMap;
            renderCard();
        }

        function setWbMapSubjectFilter(subj) {
            wbMapSubjectFilter = subj;
            wbShowAllMap = true;
            renderCard();
        }

        function pickWorkbookCheckQuizzes(topic) {
            const qPool = getWorkbookTopicPool(topic);
            if (qPool.length === 0) return [];
            const activeUser = userNickname || '아람';
            const records = (typeof UniversalReviewManager !== 'undefined')
                ? UniversalReviewManager.loadRecords(activeUser)
                : {};

            // 1순위: 틀린 적 있는 문제 (미해결 우선) → 2순위: 아직 안 푼 문제 → 3순위: 나머지
            const ranked = qPool.map((q, idx) => {
                const rec = records[q.id];
                let score = 0;
                if (rec) {
                    if (!rec.isCorrect) score += 200;
                    score += (rec.wrongCount || 0) * 40;
                    if (rec.isCorrect && (rec.wrongCount || 0) === 0) score -= 50;
                } else {
                    score += 80; // 안 푼 새 문제 우선
                }
                return { q, score, idx };
            }).sort((a, b) => (b.score - a.score) || (a.idx - b.idx));

            return ranked.slice(0, 2).map(item => createExamDisplayItem(item.q, false, '', true));
        }

        function openWorkbookTopic(topicId) {
            const topics = (typeof EXAM_WORKBOOK_TOPICS !== 'undefined') ? EXAM_WORKBOOK_TOPICS : [];
            const topic = topics.find(t => t.id === topicId);
            if (!topic) return;
            wbActiveTopicId = topicId;
            wbSession = {
                topicId: topic.id,
                step: 1, // 1:개념, 2:빈칸, 3:OX, 4:실전2문제, 5:정복완료
                blanksFilled: {},
                blankWrong: {},
                oxAnswered: {},
                checkItems: pickWorkbookCheckQuizzes(topic),
                checkSelected: {},
                checkPassed: {},
                checkLogged: {},
                rewardWon: 0,
                rewardStatus: 'none'
            };
            renderCard();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function closeWorkbookTopic() {
            wbActiveTopicId = null;
            wbSession = null;
            renderCard();
        }

        function goWorkbookStep(stepNum) {
            if (!wbSession) return;
            wbSession.step = stepNum;
            renderCard();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function selectWbBlankChoice(blankIdx, choiceText) {
            if (!wbSession || wbSession.blanksFilled[blankIdx]) return;
            const topic = EXAM_WORKBOOK_TOPICS.find(t => t.id === wbSession.topicId);
            if (!topic || !topic.blanks[blankIdx]) return;
            const blank = topic.blanks[blankIdx];
            if (choiceText === blank.answer) {
                wbSession.blanksFilled[blankIdx] = choiceText;
                delete wbSession.blankWrong[blankIdx];
            } else {
                wbSession.blankWrong[blankIdx] = choiceText;
            }
            renderCard();
        }

        function answerWbOx(oxIdx, choice) {
            if (!wbSession || wbSession.oxAnswered[oxIdx]) return;
            const topic = EXAM_WORKBOOK_TOPICS.find(t => t.id === wbSession.topicId);
            if (!topic || !topic.oxList[oxIdx]) return;
            const ox = topic.oxList[oxIdx];
            wbSession.oxAnswered[oxIdx] = {
                chosen: choice,
                isCorrect: choice === ox.answer
            };
            renderCard();
        }

        async function selectWbCheckOption(qIdx, optIdx) {
            if (!wbSession || !wbSession.checkItems[qIdx]) return;
            if (wbSession.checkPassed[qIdx]) return;

            const disp = wbSession.checkItems[qIdx];
            const quiz = disp.quiz;
            const isCorrect = (optIdx === disp.answer);
            wbSession.checkSelected[qIdx] = optIdx;
            if (isCorrect) {
                wbSession.checkPassed[qIdx] = true;
            }

            // 최초 선택 1회만 UniversalReviewManager & study_logs에 기록해 실제 약점 분석도 실시간 갱신!
            if (!wbSession.checkLogged[qIdx]) {
                wbSession.checkLogged[qIdx] = true;
                const chosenText = disp.options[optIdx] || '';
                const answerText = disp.options[disp.answer] || '';

                if (typeof UniversalReviewManager !== 'undefined') {
                    UniversalReviewManager.recordAttempt({
                        id: quiz.id,
                        quizType: 'EXAM',
                        subject: quiz.subject,
                        unit: quiz.unit,
                        category: quiz.category,
                        question: quiz.question,
                        options: quiz.options,
                        answer: quiz.answer,
                        explanation: quiz.explanation,
                        chosen: chosenText,
                        isCorrect: isCorrect,
                        user: userNickname || '아람'
                    });
                }

                try {
                    const logDetail = JSON.stringify({
                        quizType: 'EXAM',
                        source: 'WORKBOOK_CHECK',
                        questionId: quiz.id,
                        subject: quiz.subject,
                        unit: quiz.unit,
                        category: quiz.category,
                        question: quiz.question,
                        chosen: chosenText,
                        answer: answerText,
                        isCorrect: isCorrect,
                        explanation: quiz.explanation
                    });
                    const { error: wbCheckLogErr } = await supabaseClient.from('study_logs').insert([{
                        subject: 'EXAM_QUIZ',
                        content: `[워크북:${quiz.subject}] ${(quiz.question || '').substring(0, 42)}`,
                        detail: logDetail,
                        creator: userNickname || '아람'
                    }]);
                    if (wbCheckLogErr) console.error('[selectWbCheckOption log error]', wbCheckLogErr);
                } catch (e) {
                    console.error('[selectWbCheckOption log error]', e);
                }
            }

            renderCard();
        }

        async function completeWorkbookTopic() {
            if (!wbSession) return;
            const topic = EXAM_WORKBOOK_TOPICS.find(t => t.id === wbSession.topicId);
            if (!topic) return;

            if (!Array.isArray(quizBankState.completedWorkbookIds)) {
                quizBankState.completedWorkbookIds = [];
            }
            if (!quizBankState.workbookCompletedDates || typeof quizBankState.workbookCompletedDates !== 'object') {
                quizBankState.workbookCompletedDates = {};
            }
            if (Array.isArray(quizBankState.wbRemovedIds)) {
                quizBankState.wbRemovedIds = quizBankState.wbRemovedIds.filter(id => id !== topic.id);
            }

            const alreadyConquered = quizBankState.completedWorkbookIds.includes(topic.id);
            const todayStr = getLocalDateStr(new Date());

            if (!alreadyConquered) {
                quizBankState.completedWorkbookIds.push(topic.id);
                quizBankState.workbookCompletedDates[topic.id] = todayStr;

                if (isExamRewardEnabled()) {
                    quizBankState.currentPoints = (quizBankState.currentPoints || 0) + 100;
                    dailyProgress += 2;
                    wbSession.rewardWon = 100;
                    if (quizBankState.currentPoints >= 2000) {
                        await grantQuizRewardCoupon();
                        quizBankState.currentPoints = Math.max(0, quizBankState.currentPoints - 2000);
                        wbSession.rewardStatus = 'coupon';
                    } else {
                        wbSession.rewardStatus = 'earned';
                    }
                } else {
                    wbSession.rewardStatus = 'done_no_reward';
                }
                saveStats();
                // 디바운스 대기 중 탭 종료로 유실되지 않도록 클라우드 즉시 동기화
                if (quizBankSyncTimer) {
                    clearTimeout(quizBankSyncTimer);
                    quizBankSyncTimer = null;
                }
                saveQuizBankToSupabase();

                // 클라우드 기록은 비동기 백그라운드로 저장 (축하 화면 즉시 표시!)
                supabaseClient.from('study_logs').insert([{
                    subject: 'WORKBOOK_DONE',
                    content: `[워크북 정복] ${topic.subject} · ${topic.title}`,
                    detail: JSON.stringify({
                        topicId: topic.id,
                        subject: topic.subject,
                        title: topic.title,
                        date: todayStr,
                        rewardWon: wbSession.rewardWon
                    }),
                    creator: userNickname || '아람'
                }]).then(({ error }) => {
                    if (error) console.error('[completeWorkbookTopic log error]', error);
                }).catch(e => {
                    console.error('[completeWorkbookTopic log error]', e);
                });
            } else {
                wbSession.rewardStatus = 'already_conquered';
            }

            wbSession.step = 5;
            renderCard();
            window.scrollTo({ top: 0, behavior: 'smooth' });

            if (typeof confetti === 'function') {
                confetti({
                    particleCount: 120,
                    spread: 75,
                    origin: { y: 0.6 },
                    colors: ['#10b981', '#fbbf24', '#8b5cf6', '#38bdf8', '#f472b6']
                });
            }
        }

        function printDailyWorkbook() {
            const plan = getDailyWorkbookPlan(false);
            const studentLabel = userNickname || '아람';
            const todayStr = getLocalDateStr(new Date());

            const topicsHtml = plan.slots.map((slot, sIdx) => {
                const t = slot.topic;
                const conceptsHtml = t.concepts.map(c => `
                    <div class="c-box">
                        <div class="c-head">${c.heading}</div>
                        <ul>${c.points.map(p => `<li>${p}</li>`).join('')}</ul>
                    </div>
                `).join('');

                const blanksHtml = t.blanks.map((b, i) => `
                    <div class="q-line"><strong>${i + 1}.</strong> ${escapeHtml(b.sentence).replace('___', '<span class="blank-line">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>')} <span class="choices">[보기: ${b.choices.map(escapeHtml).join(' / ')}]</span></div>
                `).join('');

                const oxHtml = t.oxList.map((o, i) => `
                    <div class="q-line"><strong>${i + 1}.</strong> ${escapeHtml(o.statement)} <span class="ox-mark">( &nbsp;O &nbsp;/&nbsp; X&nbsp; )</span></div>
                `).join('');

                return `
                    <div class="topic-sheet">
                        <div class="topic-head ${slot.roleType}">
                            <div>
                                <span class="role-pill">${escapeHtml(slot.roleLabel)}</span>
                                <span class="reason-pill">${escapeHtml(slot.reasonBadge)}</span>
                                <h2>${t.icon} [${escapeHtml(t.subject)}] ${escapeHtml(t.title)}</h2>
                            </div>
                            <div class="stamp-box">정복 도장<br>☐</div>
                        </div>
                        <div class="sec-title">1️⃣ 30초 핵심 개념</div>
                        <div class="c-grid">${conceptsHtml}</div>
                        <div class="sec-title">2️⃣ 손으로 빈칸 채우기</div>
                        <div class="q-box">${blanksHtml}</div>
                        <div class="sec-title">3️⃣ 시험 단골 함정 OX</div>
                        <div class="q-box">${oxHtml}</div>
                    </div>
                `;
            }).join('');

            const answersHtml = plan.slots.map((slot, sIdx) => {
                const t = slot.topic;
                const bAns = t.blanks.map((b, i) => `${i + 1}) ${b.answer}`).join(' · ');
                const oAns = t.oxList.map((o, i) => `${i + 1}) ${o.answer}`).join(' · ');
                return `<div><strong>[${sIdx + 1}. ${escapeHtml(t.subject)} - ${escapeHtml(t.title)}]</strong> 빈칸: ${escapeHtml(bAns)} | OX: ${escapeHtml(oAns)}</div>`;
            }).join('');

            const win = window.open('', '_blank', 'width=920,height=1080');
            if (!win) {
                alert('팝업이 차단되어 있습니다. 브라우저 팝업 허용 후 다시 눌러 주세요!');
                return;
            }
            win.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>오늘 꼭 알자! 2+1 맞춤 워크북 (${todayStr})</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"><\/script>
            <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false});"><\/script>
            <style>
                @page { size: A4 portrait; margin: 10mm; }
                * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; margin: 0; padding: 14px; color: #1e293b; background: #f1f5f9; font-size: 9pt; line-height: 1.5; }
                .bar { max-width: 210mm; margin: 0 auto 10px; background: #0f766e; color: #fff; padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
                .bar button { background: #fbbf24; color: #1e293b; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 800; cursor: pointer; }
                .sheet { max-width: 210mm; margin: 0 auto; background: #fff; padding: 10mm 11mm; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.1); }
                .hero { background: linear-gradient(135deg, #0f766e, #0d9488); color: #fff; padding: 10px 14px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
                .hero h1 { margin: 0; font-size: 13.5pt; }
                .hero .sub { font-size: 8.3pt; opacity: .94; margin-top: 2px; }
                .topic-sheet { border: 1.4px solid #cbd5e1; border-radius: 9px; padding: 9px 11px; margin-bottom: 10px; break-inside: avoid; }
                .topic-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1.8px solid #0d9488; padding-bottom: 6px; margin-bottom: 7px; }
                .topic-head.bonus { border-bottom-color: #7c3aed; }
                .topic-head h2 { margin: 4px 0 0; font-size: 10.8pt; color: #0f172a; }
                .role-pill { display: inline-block; background: #ccfbf1; color: #0f766e; font-size: 7.5pt; font-weight: 800; padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
                .topic-head.bonus .role-pill { background: #ede9fe; color: #6d28d9; }
                .reason-pill { display: inline-block; background: #fff7ed; color: #c2410c; font-size: 7.5pt; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
                .stamp-box { border: 1.4px dashed #94a3b8; border-radius: 6px; padding: 4px 8px; text-align: center; font-size: 7.5pt; color: #64748b; flex-shrink: 0; }
                .sec-title { font-size: 8.6pt; font-weight: 800; color: #0f766e; margin: 6px 0 4px; }
                .c-grid { display: grid; grid-template-columns: 1fr; gap: 4px; }
                .c-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 8px; }
                .c-head { font-weight: 800; font-size: 8.4pt; color: #1e293b; margin-bottom: 2px; }
                .c-box ul { margin: 0; padding-left: 16px; font-size: 8.1pt; }
                .c-box li { margin-bottom: 1px; }
                .q-box { background: #fff; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 6px 8px; }
                .q-line { font-size: 8.3pt; margin-bottom: 4px; }
                .q-line:last-child { margin-bottom: 0; }
                .blank-line { display: inline-block; border-bottom: 1.4px solid #0f766e; min-width: 56px; }
                .choices { color: #64748b; font-size: 7.6pt; margin-left: 4px; }
                .ox-mark { float: right; font-weight: 800; color: #0f766e; }
                .ans-box { margin-top: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 7px; padding: 7px 9px; font-size: 7.8pt; color: #475569; line-height: 1.55; }
                @media print { body { background: #fff; padding: 0; } .bar { display: none; } .sheet { box-shadow: none; padding: 0; max-width: none; } }
            </style></head><body>
            <div class="bar"><span>📓 오늘 꼭 알자! AI 맞춤 2+1 워크북 (${escapeHtml(studentLabel)} · ${todayStr})</span><button onclick="window.print()">🖨️ A4 인쇄 / PDF 저장</button></div>
            <div class="sheet">
                <div class="hero">
                    <div>
                        <h1>📓 오늘 꼭 알자! 2+1 맞춤 워크북 (${todayStr})</h1>
                        <div class="sub">${escapeHtml(studentLabel)}의 실제 오답·진도 기록을 AI가 분석해 선정 · 전체 16대 핵심 중 ${plan.totalConquered}개 정복 완료!</div>
                    </div>
                    <div style="font-weight:800; font-size:9pt; background:rgba(255,255,255,.2); padding:4px 10px; border-radius:999px;">필수 2 + 보너스 1</div>
                </div>
                ${topicsHtml}
                <div class="ans-box"><strong>🔑 빠른 정답 확인</strong>${answersHtml}</div>
            </div></body></html>`);
            win.document.close();
        }

        // ===================================================
        // 📊 전 과목 학습 데이터 정밀 분석 리포트 & A4 1장 인쇄 엔진
        // ===================================================
        function buildFullExamReportFromRecords(studentName, qStats, dateCounts = {}, totalLogs = 0, wbDoneIds = [], wbMeta = {}) {
            const pool = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL : [];
            const subjectOrder = ['국어', '과학', '역사', '영어', '수학', '한문'];
            const subjectDayMap = { '국어': '1일차(12/14)', '과학': '1일차(12/14)', '역사': '2일차(12/15)', '영어': '2일차(12/15)', '수학': '3일차(12/16)', '한문': '3일차(12/16)' };
            const subjectIconMap = { '국어': '📖', '과학': '🔬', '역사': '📜', '영어': '🔤', '수학': '📐', '한문': '漢' };

            const subjMap = {};
            const unitMap = {};
            const catWrongMap = {};

            let overallAttempted = 0;
            let overallCorrect = 0;
            let overallWrong = 0;
            let overallUnsolved = 0;

            pool.forEach(q => {
                if (!subjMap[q.subject]) {
                    subjMap[q.subject] = {
                        subject: q.subject,
                        icon: subjectIconMap[q.subject] || '📘',
                        examDayLabel: subjectDayMap[q.subject] || '',
                        total: 0,
                        attempted: 0,
                        correctTotal: 0,
                        wrongTotal: 0,
                        wrongQs: 0,
                        stillWrong: 0,
                        suspectTotal: 0,
                        units: [],
                        catWrongs: {}
                    };
                }
                const sm = subjMap[q.subject];
                sm.total++;

                const uKey = `${q.subject}|||${q.unit}`;
                if (!unitMap[uKey]) {
                    unitMap[uKey] = {
                        subject: q.subject,
                        unit: q.unit,
                        total: 0,
                        attempted: 0,
                        correctTotal: 0,
                        wrongTotal: 0,
                        stillWrong: 0,
                        catWrongs: {}
                    };
                }
                const um = unitMap[uKey];
                um.total++;

                const st = qStats[q.id];
                if (st && ((st.correct || 0) + (st.wrong || 0) > 0)) {
                    overallAttempted++;
                    overallCorrect += (st.correct || 0);
                    overallWrong += (st.wrong || 0);

                    sm.attempted++;
                    sm.correctTotal += (st.correct || 0);
                    sm.wrongTotal += (st.wrong || 0);
                    sm.suspectTotal += (st.suspect || 0);

                    um.attempted++;
                    um.correctTotal += (st.correct || 0);
                    um.wrongTotal += (st.wrong || 0);

                    if ((st.wrong || 0) > 0) {
                        sm.wrongQs++;
                        const cat = q.category || q.unit;
                        sm.catWrongs[cat] = (sm.catWrongs[cat] || 0) + st.wrong;
                        um.catWrongs[cat] = (um.catWrongs[cat] || 0) + st.wrong;
                        const ck = `${q.subject} · ${cat}`;
                        if (!catWrongMap[ck]) {
                            catWrongMap[ck] = { subject: q.subject, unit: q.unit, category: cat, wrong: 0, stillWrong: false };
                        }
                        catWrongMap[ck].wrong += st.wrong;
                        if (!st.lastCorrect) catWrongMap[ck].stillWrong = true;
                    }
                    if (!st.lastCorrect) {
                        overallUnsolved++;
                        sm.stillWrong++;
                        um.stillWrong++;
                    }
                }
            });

            // 단원을 과목에 붙이고 취약 단원 + 미시도 사각지대 단원 정리
            const allBlindUnits = [];
            Object.values(unitMap).forEach(u => {
                const tries = u.correctTotal + u.wrongTotal;
                u.accuracy = tries > 0 ? Math.round((u.correctTotal / tries) * 100) : null;
                u.unseenCount = u.total - u.attempted;
                u.isBlindSpot = (u.attempted === 0 || (u.total >= 6 && u.attempted / u.total <= 0.15));
                if (subjMap[u.subject]) {
                    subjMap[u.subject].units.push(u);
                }
                if (u.isBlindSpot) {
                    allBlindUnits.push(u);
                }
            });

            const subjects = subjectOrder
                .filter(s => subjMap[s])
                .concat(Object.keys(subjMap).filter(s => !subjectOrder.includes(s)))
                .map(s => {
                    const sm = subjMap[s];
                    const tries = sm.correctTotal + sm.wrongTotal;
                    const accuracy = tries > 0 ? Math.round((sm.correctTotal / tries) * 100) : null;
                    const coverage = sm.total > 0 ? Math.round((sm.attempted / sm.total) * 100) : 0;

                    const topWeakUnits = [...sm.units]
                        .filter(u => u.wrongTotal > 0)
                        .sort((a, b) => (b.stillWrong * 10 + b.wrongTotal) - (a.stillWrong * 10 + a.wrongTotal));

                    const topCats = Object.entries(sm.catWrongs)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 3)
                        .map(([cat, cnt]) => ({ cat, cnt }));

                    const blindUnits = sm.units
                        .filter(u => u.isBlindSpot)
                        .sort((a, b) => b.total - a.total);

                    return {
                        ...sm,
                        tries,
                        accuracy,
                        coverage,
                        topWeakUnits,
                        topCats,
                        blindUnits
                    };
                });

            // 최저/최고 정답률 표시용 계산
            const withAcc = subjects.filter(s => s.accuracy !== null);
            const minAcc = withAcc.length > 0 ? Math.min(...withAcc.map(s => s.accuracy)) : null;
            const maxAcc = withAcc.length > 0 ? Math.max(...withAcc.map(s => s.accuracy)) : null;
            subjects.forEach(s => {
                s.isLowestAcc = (minAcc !== null && s.accuracy === minAcc && minAcc < maxAcc);
                s.isHighestAcc = (maxAcc !== null && s.accuracy === maxAcc && minAcc < maxAcc);
            });

            // 16대 워크북 기준 실시간 AI 2+1 추천 계산 (날짜별 자동 순환 + 어제 추천 제외 + 수동 세트 전환 지원)
            const topics = (typeof EXAM_WORKBOOK_TOPICS !== 'undefined' && Array.isArray(EXAM_WORKBOOK_TOPICS))
                ? EXAM_WORKBOOK_TOPICS : [];
            const todayStr = getLocalDateStr(new Date());
            const yesterdayStr = getOffsetDateStr(todayStr, -1);
            const wbDoneSet = new Set(Array.isArray(wbDoneIds) ? wbDoneIds : []);
            const wbCompletedDates = (wbMeta && wbMeta.completedDates && typeof wbMeta.completedDates === 'object') ? wbMeta.completedDates : {};
            const wbDailyPlans = (wbMeta && wbMeta.dailyPlans && typeof wbMeta.dailyPlans === 'object') ? wbMeta.dailyPlans : {};
            const rotationOffset = Math.max(0, Number(wbMeta && wbMeta.rotationOffset) || 0);

            const analyzedTopics = topics.map(topic => {
                const qPool = getWorkbookTopicPool(topic);
                let attempted = 0, correct = 0, wrong = 0, unsolved = 0;
                qPool.forEach(q => {
                    const st = qStats[q.id];
                    if (st && ((st.correct || 0) + (st.wrong || 0) > 0)) {
                        attempted++;
                        correct += (st.correct || 0);
                        wrong += (st.wrong || 0);
                        if (!st.lastCorrect) unsolved++;
                    }
                });
                const total = qPool.length;
                const tries = correct + wrong;
                const accuracy = tries > 0 ? Math.round((correct / tries) * 100) : null;
                const unseenRatio = total > 0 ? (total - attempted) / total : 0;
                const urgency = getWorkbookExamDayUrgency(topic.examDay);
                const isCompleted = wbDoneSet.has(topic.id);
                const completedDate = wbCompletedDates[topic.id] || '';
                const completedToday = isCompleted && completedDate === todayStr;
                const weaknessScore = unsolved * 38 + wrong * 11 + (accuracy !== null ? (100 - accuracy) * 0.65 : 0) + urgency;
                const blindSpotScore = unseenRatio * 52 + urgency * 1.45 + unsolved * 22 + wrong * 4;
                const badge = (wrong >= 5 || unsolved > 0)
                    ? `💥 오답 ${wrong}회${accuracy !== null ? ` · 정답률 ${accuracy}%` : ''}${unsolved > 0 ? ' · 미해결' : ''}`
                    : (attempted <= 1 && total > 0
                        ? `🧭 미시도 사각지대 (${attempted}/${total})`
                        : `📘 ${topic.examDay}일차 핵심 (진도 ${attempted}/${total})`);
                return {
                    topic, total, attempted, wrong, unsolved, accuracy,
                    weaknessScore, blindSpotScore, isCompleted, completedDate, completedToday, badge
                };
            });

            const analyzedById = {};
            analyzedTopics.forEach(a => { analyzedById[a.topic.id] = a; });

            let chosenItems = null;
            let setWaveIdx = 0;
            let setTotalWaves = 1;

            // 수동 세트 전환이 아니고 학생 앱에서 오늘 생성된 최신 계획이 있으면 그대로 일치시킴
            const savedTodayPlan = wbDailyPlans[todayStr];
            if (rotationOffset === 0 && Array.isArray(savedTodayPlan) && savedTodayPlan.length >= 2 && savedTodayPlan.every(id => analyzedById[id])) {
                const hasCompletedBeforeToday = savedTodayPlan.some(id => analyzedById[id].isCompleted && !analyzedById[id].completedToday);
                if (!hasCompletedBeforeToday) {
                    chosenItems = savedTodayPlan.map(id => analyzedById[id]);
                }
            }

            if (!chosenItems) {
                const yesterdayIds = Array.isArray(wbDailyPlans[yesterdayStr]) ? wbDailyPlans[yesterdayStr] : [];
                const pickRes = pickDailyWorkbookSlots(analyzedTopics, {
                    dateStr: todayStr,
                    yesterdayIds,
                    rotationOffset
                });
                chosenItems = pickRes.picked;
                setWaveIdx = pickRes.waveIdx;
                setTotalWaves = pickRes.totalWaves;
            }

            const recommendedSlots = chosenItems.filter(Boolean).map((item, idx) => ({
                ...item,
                roleLabel: idx === 0 ? '🔥 필수 1 · 약점 격파' : (idx === 1 ? '🧭 필수 2 · 사각지대/임박' : '⭐ 보너스 +1 · 탄력 도전'),
                roleType: idx < 2 ? 'required' : 'bonus'
            }));

            const topWrongCategories = Object.values(catWrongMap)
                .sort((a, b) => (b.wrong - a.wrong) || (b.stillWrong ? 1 : 0) - (a.stillWrong ? 1 : 0))
                .slice(0, 8);

            const dailyActivity = Object.entries(dateCounts)
                .sort((a, b) => a[0].localeCompare(b[0]))
                .slice(-7)
                .map(([date, count]) => ({ date, count }));

            const overallTries = overallCorrect + overallWrong;
            const overallAccuracy = overallTries > 0 ? Math.round((overallCorrect / overallTries) * 100) : null;
            const overallCoverage = pool.length > 0 ? Math.round((overallAttempted / pool.length) * 100) : 0;

            return {
                studentName,
                generatedAt: todayStr,
                ddayText: getExamDdayText(),
                totalPool: pool.length,
                totalLogs: totalLogs || overallTries,
                overallAttempted,
                overallCoverage,
                overallCorrect,
                overallWrong,
                overallAccuracy,
                overallUnsolved,
                wbConquered: wbDoneSet.size,
                wbTotal: topics.length,
                wbWaveIdx: setWaveIdx,
                wbTotalWaves: setTotalWaves,
                wbRotationOffset: rotationOffset,
                analyzedTopics,
                subjects,
                allBlindUnits: allBlindUnits.sort((a, b) => {
                    const orderA = subjectOrder.indexOf(a.subject);
                    const orderB = subjectOrder.indexOf(b.subject);
                    if (orderA !== orderB) return orderA - orderB;
                    return b.total - a.total;
                }),
                topWrongCategories,
                recommendedSlots,
                dailyActivity
            };
        }

        async function fetchLiveExamReportData(studentName, opts = {}) {
            const target = studentName || userNickname || '아람';
            const pool = (typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL)) ? EXAM_QUIZ_POOL : [];
            const poolById = {};
            pool.forEach(q => { poolById[q.id] = q; });

            const qStats = {};
            const dateCounts = {};
            let totalLogs = 0;
            const wbDoneSet = new Set();
            const wbCompletedDates = {};
            let wbDailyPlans = {};
            const wbRemovedSet = new Set();

            try {
                const [logsRes, wbDoneLogsRes, wbSyncRes] = await Promise.all([
                    supabaseClient
                        .from('study_logs')
                        .select('id,subject,detail,created_at')
                        .eq('creator', target)
                        .in('subject', ['EXAM_QUIZ', 'REVIEW_QUIZ'])
                        .order('created_at', { ascending: false })
                        .limit(1000),
                    supabaseClient
                        .from('study_logs')
                        .select('id,subject,detail,created_at')
                        .eq('creator', target)
                        .eq('subject', 'WORKBOOK_DONE')
                        .order('created_at', { ascending: true })
                        .limit(100),
                    supabaseClient
                        .from('study_words')
                        .select('meaning')
                        .eq('subject', 'QUIZ_BANK_SYNC')
                        .eq('word', `QUIZ_BANK_SYNC_${target}`)
                        .limit(1)
                ]);

                if (!wbSyncRes.error && Array.isArray(wbSyncRes.data) && wbSyncRes.data.length > 0) {
                    try {
                        const parsed = typeof wbSyncRes.data[0].meaning === 'string'
                            ? JSON.parse(wbSyncRes.data[0].meaning) : wbSyncRes.data[0].meaning;
                        if (parsed) {
                            if (Array.isArray(parsed.wbRemovedIds)) {
                                parsed.wbRemovedIds.forEach(id => wbRemovedSet.add(id));
                            }
                            if (Array.isArray(parsed.completedWorkbookIds)) {
                                parsed.completedWorkbookIds.forEach(id => wbDoneSet.add(id));
                            }
                            if (parsed.workbookCompletedDates && typeof parsed.workbookCompletedDates === 'object') {
                                Object.assign(wbCompletedDates, parsed.workbookCompletedDates);
                            }
                            if (parsed.workbookDailyPlans && typeof parsed.workbookDailyPlans === 'object') {
                                wbDailyPlans = pruneWorkbookDailyPlans(parsed.workbookDailyPlans);
                            }
                        }
                    } catch (e) {}
                }

                if (!wbDoneLogsRes.error && Array.isArray(wbDoneLogsRes.data) && wbDoneLogsRes.data.length > 0) {
                    wbDoneLogsRes.data.forEach(row => {
                        try {
                            const d = typeof row.detail === 'string' ? JSON.parse(row.detail) : row.detail;
                            if (d && d.topicId && !wbRemovedSet.has(d.topicId)) {
                                wbDoneSet.add(d.topicId);
                                if (!wbCompletedDates[d.topicId]) {
                                    wbCompletedDates[d.topicId] = d.date || (row.created_at ? getLocalDateStr(new Date(row.created_at)) : '');
                                }
                            }
                        } catch (e) {}
                    });
                }

                if (!logsRes.error && Array.isArray(logsRes.data) && logsRes.data.length > 0) {
                    // 최신순 1000건을 가져온 뒤 시간순(오래된→최신)으로 정렬하여 lastCorrect를 정확히 계산
                    const chronoLogs = [...logsRes.data].reverse();
                    chronoLogs.forEach(row => {
                        let d = null;
                        try { d = typeof row.detail === 'string' ? JSON.parse(row.detail) : row.detail; } catch (e) {}
                        if (!d) return;

                        totalLogs++;
                        if (row.created_at) {
                            const dayStr = getLocalDateStr(new Date(row.created_at));
                            dateCounts[dayStr] = (dateCounts[dayStr] || 0) + 1;
                        }

                        let matched = d.questionId ? poolById[d.questionId] : null;
                        if (!matched && d.question) {
                            const qStr = String(d.question).trim();
                            matched = pool.find(pq => pq.question === qStr || qStr.includes(pq.question.substring(0, 28)));
                        }
                        if (!matched) return;

                        if (!qStats[matched.id]) {
                            qStats[matched.id] = { correct: 0, wrong: 0, suspect: 0, lastCorrect: false };
                        }
                        const st = qStats[matched.id];
                        if (d.isCorrect) st.correct++; else st.wrong++;
                        if (d.suspectGuess || (d.elapsedSec !== undefined && Number(d.elapsedSec) < 3)) st.suspect++;
                        st.lastCorrect = !!d.isCorrect;
                    });
                }
            } catch (e) {
                console.error('[fetchLiveExamReportData] Supabase fetch fallback:', e);
            }

            // 로컬 기록도 합산/보완 (오프라인이거나 방금 푼 경우)
            if (target === userNickname && typeof UniversalReviewManager !== 'undefined') {
                const localRecs = UniversalReviewManager.loadRecords(target);
                if (Object.keys(qStats).length === 0) {
                    Object.values(localRecs).forEach(rec => {
                        if (!poolById[rec.id]) return;
                        qStats[rec.id] = {
                            correct: rec.correctCount || 0,
                            wrong: rec.wrongCount || 0,
                            suspect: 0,
                            lastCorrect: !!rec.isCorrect
                        };
                    });
                }
                if (Array.isArray(quizBankState.completedWorkbookIds)) {
                    quizBankState.completedWorkbookIds.forEach(id => {
                        if (!wbRemovedSet.has(id)) wbDoneSet.add(id);
                    });
                }
                if (quizBankState.workbookCompletedDates && typeof quizBankState.workbookCompletedDates === 'object') {
                    Object.entries(quizBankState.workbookCompletedDates).forEach(([id, dt]) => {
                        if (!wbCompletedDates[id]) wbCompletedDates[id] = dt;
                    });
                }
                if (quizBankState.workbookDailyPlans && typeof quizBankState.workbookDailyPlans === 'object') {
                    wbDailyPlans = pruneWorkbookDailyPlans({ ...quizBankState.workbookDailyPlans, ...wbDailyPlans });
                }
            }

            return buildFullExamReportFromRecords(target, qStats, dateCounts, totalLogs, Array.from(wbDoneSet), {
                completedDates: wbCompletedDates,
                dailyPlans: wbDailyPlans,
                rotationOffset: opts.rotationOffset || 0
            });
        }

        function buildExamAnalysisReportHtml(report) {
            const rowsHtml = report.subjects.map(s => {
                const accText = s.accuracy !== null ? `${s.accuracy}%` : '미시도';
                const accBadge = s.isLowestAcc
                    ? `<span class="pill red">최저</span>`
                    : (s.isHighestAcc ? `<span class="pill green">최고</span>` : '');
                const accCls = s.accuracy === null ? 'muted' : (s.accuracy < 55 ? 'bad' : (s.accuracy >= 70 ? 'good' : 'mid'));

                let weakHtml = '<span class="muted">오답 없음 (안정적)</span>';
                if (s.topWeakUnits.length > 0) {
                    const topU = s.topWeakUnits[0];
                    const catTags = s.topCats.map(c => `<span class="mini-tag">${escapeHtml(c.cat)} (${c.cnt}회)</span>`).join(' ');
                    weakHtml = `
                        <div><strong>${escapeHtml(topU.unit)}</strong>: 오답 <strong>${topU.wrongTotal}회</strong>${topU.accuracy !== null ? ` (${topU.accuracy}%)` : ''}${s.stillWrong > 0 ? ` <span class="pill orange">미해결 ${s.stillWrong}</span>` : ''}</div>
                        <div class="sub-line">${catTags}${s.suspectTotal >= 4 ? ` · <span class="warn-txt">찍기의심 ${s.suspectTotal}회</span>` : ''}</div>
                    `;
                }

                const blindHtml = s.blindUnits.length > 0
                    ? s.blindUnits.map(u => `<span class="blind-chip">${escapeHtml(u.unit)} <strong>(${u.attempted}/${u.total})</strong></span>`).join(' ')
                    : '<span class="good-txt">전 단원 학습 시작 ✅</span>';

                return `
                    <tr>
                        <td class="col-subj">
                            <div class="subj-name">${s.icon} ${escapeHtml(s.subject)}</div>
                            <div class="subj-day">${escapeHtml(s.examDayLabel)}</div>
                        </td>
                        <td class="col-num">
                            <strong>${s.attempted}/${s.total}</strong>
                            <div class="bar-wrap"><div class="bar-fill" style="width:${s.coverage}%;"></div></div>
                            <div class="pct">${s.coverage}%</div>
                        </td>
                        <td class="col-acc ${accCls}">
                            <div class="acc-val">${accText}</div>
                            ${accBadge}
                            ${s.tries > 0 ? `<div class="pct">${s.correctTotal}/${s.tries}</div>` : ''}
                        </td>
                        <td class="col-weak">${weakHtml}</td>
                        <td class="col-blind">${blindHtml}</td>
                    </tr>
                `;
            }).join('');

            const rxCardsHtml = report.recommendedSlots.map(slot => `
                <div class="rx-card ${slot.roleType}">
                    <div class="rx-role">${escapeHtml(slot.roleLabel)}</div>
                    <div class="rx-title">${slot.topic.icon} [${escapeHtml(slot.topic.subject)}] ${escapeHtml(slot.topic.title)}</div>
                    <div class="rx-badge">${escapeHtml(slot.badge)}</div>
                </div>
            `).join('');

            const topCatHtml = report.topWrongCategories.length > 0
                ? report.topWrongCategories.map((c, idx) => `
                    <div class="cat-row">
                        <span class="cat-rank">${idx + 1}</span>
                        <span class="cat-name"><strong>[${escapeHtml(c.subject)}]</strong> ${escapeHtml(c.category)}${c.stillWrong ? ' <span class="pill orange">미해결</span>' : ''}</span>
                        <span class="cat-cnt">오답 ${c.wrong}회</span>
                    </div>
                `).join('')
                : '<div class="muted" style="padding:6px;">누적된 오답 유형이 없습니다.</div>';

            const blindCheckHtml = report.allBlindUnits.length > 0
                ? report.allBlindUnits.map(u => `
                    <div class="chk-row">☐ <strong>[${escapeHtml(u.subject)}]</strong> ${escapeHtml(u.unit)} <span class="muted">(${u.attempted}/${u.total}문제)</span></div>
                `).join('')
                : '<div class="good-txt" style="padding:6px;">🎉 모든 단원을 고르게 풀고 있어요!</div>';

            const activityStr = report.dailyActivity.length > 0
                ? report.dailyActivity.map(d => `${d.date.slice(5)}: <strong>${d.count}회</strong>`).join(' · ')
                : '최근 기록 없음';

            return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>학습 데이터 정밀 분석 리포트 (${escapeHtml(report.studentName)} · ${report.generatedAt})</title>
            <style>
                @page { size: A4 portrait; margin: 9mm; }
                * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; margin: 0; padding: 14px; color: #0f172a; background: #e2e8f0; font-size: 8.6pt; line-height: 1.42; }
                .bar { max-width: 210mm; margin: 0 auto 10px; background: #1e293b; color: #fff; padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
                .bar button { background: #38bdf8; color: #0f172a; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 800; cursor: pointer; }
                .sheet { max-width: 210mm; margin: 0 auto; background: #fff; padding: 9mm 10mm; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.12); }
                .hero { background: linear-gradient(135deg, #1e3a8a, #4338ca); color: #fff; padding: 10px 14px; border-radius: 9px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 9px; }
                .hero h1 { margin: 0; font-size: 13pt; }
                .hero .sub { font-size: 8pt; opacity: .92; margin-top: 2px; }
                .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-bottom: 10px; }
                .kpi { background: #f8fafc; border: 1.2px solid #cbd5e1; border-radius: 8px; padding: 6px 8px; text-align: center; }
                .kpi .v { font-size: 12pt; font-weight: 800; color: #1e3a8a; }
                .kpi .l { font-size: 7.4pt; color: #64748b; }
                .sec-title { font-size: 9.5pt; font-weight: 800; color: #1e293b; margin: 8px 0 5px; display: flex; align-items: center; gap: 5px; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 8pt; }
                th { background: #eef2ff; color: #1e3a8a; font-weight: 800; border: 1px solid #c7d2fe; padding: 5px 6px; text-align: center; }
                td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: middle; }
                tr:nth-child(even) td { background: #fcfdff; }
                .col-subj { width: 12%; text-align: center; }
                .subj-name { font-weight: 800; font-size: 8.8pt; }
                .subj-day { font-size: 7pt; color: #64748b; }
                .col-num { width: 11%; text-align: center; }
                .bar-wrap { height: 5px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin: 2px 0; }
                .bar-fill { height: 100%; background: #4f46e5; }
                .pct { font-size: 7pt; color: #64748b; }
                .col-acc { width: 11%; text-align: center; }
                .acc-val { font-size: 9.5pt; font-weight: 800; }
                .col-acc.bad .acc-val { color: #dc2626; }
                .col-acc.mid .acc-val { color: #d97706; }
                .col-acc.good .acc-val { color: #16a34a; }
                .col-weak { width: 35%; }
                .col-blind { width: 31%; }
                .sub-line { margin-top: 2px; font-size: 7.4pt; color: #475569; line-height: 1.45; }
                .pill { display: inline-block; font-size: 6.8pt; font-weight: 800; padding: 1px 5px; border-radius: 4px; }
                .pill.red { background: #fee2e2; color: #b91c1c; }
                .pill.green { background: #dcfce7; color: #15803d; }
                .pill.orange { background: #ffedd5; color: #c2410c; }
                .mini-tag { display: inline-block; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; border-radius: 4px; padding: 0 4px; font-size: 7.2pt; margin: 1px 2px 1px 0; }
                .blind-chip { display: inline-block; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 4px; padding: 1px 5px; font-size: 7.3pt; margin: 1px 2px 2px 0; }
                .warn-txt { color: #c2410c; font-weight: 700; }
                .good-txt { color: #15803d; font-weight: 700; font-size: 7.8pt; }
                .muted { color: #94a3b8; font-size: 7.6pt; }
                .rx-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 10px; }
                .rx-card { border: 1.4px solid #5eead4; background: #f0fdfa; border-radius: 8px; padding: 7px 8px; }
                .rx-card.bonus { border-color: #c4b5fd; background: #f5f3ff; }
                .rx-role { font-size: 7.3pt; font-weight: 800; color: #0f766e; margin-bottom: 3px; }
                .rx-card.bonus .rx-role { color: #6d28d9; }
                .rx-title { font-size: 8.4pt; font-weight: 800; color: #0f172a; margin-bottom: 4px; line-height: 1.3; }
                .rx-badge { font-size: 7.3pt; color: #c2410c; font-weight: 700; }
                .bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
                .panel { border: 1.2px solid #cbd5e1; border-radius: 8px; padding: 7px 9px; background: #fff; }
                .panel-head { font-size: 8.6pt; font-weight: 800; color: #1e293b; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 5px; }
                .cat-row { display: flex; align-items: center; gap: 5px; font-size: 7.7pt; padding: 2.5px 0; border-bottom: 1px dashed #f1f5f9; }
                .cat-row:last-child { border-bottom: none; }
                .cat-rank { width: 15px; height: 15px; border-radius: 50%; background: #fee2e2; color: #b91c1c; font-size: 7pt; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
                .cat-name { flex: 1; }
                .cat-cnt { font-weight: 800; color: #dc2626; white-space: nowrap; }
                .chk-row { font-size: 7.7pt; padding: 2px 0; border-bottom: 1px dashed #f1f5f9; }
                .chk-row:last-child { border-bottom: none; }
                .pace-bar { margin-top: 8px; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 7px; padding: 5px 9px; font-size: 7.6pt; color: #475569; }
                @media print { body { background: #fff; padding: 0; } .bar { display: none; } .sheet { box-shadow: none; padding: 0; max-width: none; } }
            </style></head><body>
            <div class="bar"><span>📊 ${escapeHtml(report.studentName)} 기말고사 학습 데이터 정밀 분석 리포트 (${report.generatedAt})</span><button onclick="window.print()">🖨️ A4 인쇄 / PDF 저장</button></div>
            <div class="sheet">
                <div class="hero">
                    <div>
                        <h1>📊 ${escapeHtml(report.studentName)} 기말고사 학습 데이터 정밀 분석표</h1>
                        <div class="sub">기준일: ${report.generatedAt} (${escapeHtml(report.ddayText)}) · 실제 풀이 로그 ${report.totalLogs}건 실시간 집계</div>
                    </div>
                    <div style="font-weight:800; font-size:8.5pt; background:rgba(255,255,255,.2); padding:4px 10px; border-radius:999px;">약점 + 사각지대 한눈에 보기</div>
                </div>
                <div class="kpi-row">
                    <div class="kpi"><div class="v">${report.overallAttempted}/${report.totalPool} (${report.overallCoverage}%)</div><div class="l">전체 진도율</div></div>
                    <div class="kpi"><div class="v" style="color:${report.overallAccuracy !== null && report.overallAccuracy < 60 ? '#dc2626' : '#059669'};">${report.overallAccuracy !== null ? report.overallAccuracy + '%' : '-'}</div><div class="l">누적 정답률 (${report.overallCorrect}/${report.overallCorrect + report.overallWrong})</div></div>
                    <div class="kpi"><div class="v" style="color:#ea580c;">${report.allBlindUnits.length}개 단원</div><div class="l">아직 안 푼 사각지대</div></div>
                    <div class="kpi"><div class="v" style="color:#0f766e;">${report.wbConquered}/${report.wbTotal}</div><div class="l">16대 핵심 워크북 정복</div></div>
                </div>

                <div class="sec-title">📋 1. 전 6과목 진도 · 정답률 · 핵심 취약 포인트 · 사각지대 정밀 진단</div>
                <table>
                    <thead>
                        <tr><th>과목</th><th>진도</th><th>정답률</th><th>💥 핵심 취약 포인트 (오답 집중)</th><th>🧭 아직 안 푼 사각지대</th></tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>

                <div class="sec-title">🎯 2. AI 분석 처방 — 오늘 꼭 알자! 2+1 맞춤 워크북</div>
                <div class="rx-grid">${rxCardsHtml}</div>

                <div class="bottom-grid">
                    <div class="panel">
                        <div class="panel-head">💥 세부 유형별 오답 TOP ${report.topWrongCategories.length}</div>
                        ${topCatHtml}
                    </div>
                    <div class="panel">
                        <div class="panel-head">🧭 사각지대 단원 체크리스트 (풀고 체크하기!)</div>
                        ${blindCheckHtml}
                    </div>
                </div>

                <div class="pace-bar">📅 <strong>최근 일별 풀이 페이스:</strong> ${activityStr}</div>
            </div></body></html>`;
        }

        async function printExamAnalysisReport(fromDadView = false) {
            const targetStudent = fromDadView ? (typeof getTargetChild === 'function' ? getTargetChild() : '아람') : (userNickname || '아람');
            const win = window.open('', '_blank', 'width=940,height=1080');
            if (!win) {
                alert('팝업이 차단되어 있습니다. 브라우저 팝업 허용 후 다시 눌러 주세요!');
                return;
            }
            win.document.write('<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>분석 중...</title></head><body style="font-family:Malgun Gothic,sans-serif;text-align:center;padding:60px;color:#334155;"><h2>⏳ ' + escapeHtml(targetStudent) + '의 최신 학습 데이터를 분석하고 있습니다...</h2><p>잠시만 기다려 주세요 (1~2초)</p></body></html>');
            win.document.close();

            try {
                const report = await fetchLiveExamReportData(targetStudent);
                const html = buildExamAnalysisReportHtml(report);
                win.document.open();
                win.document.write(html);
                win.document.close();
            } catch (e) {
                console.error('[printExamAnalysisReport] error:', e);
                win.document.open();
                win.document.write('<p style="padding:30px;color:#dc2626;">리포트 생성 중 오류가 발생했습니다. 다시 시도해 주세요.</p>');
                win.document.close();
            }
        }

        async function updateStudentWorkbookSyncFromDad(targetStudent, mutatorFn) {
            const syncWordKey = `QUIZ_BANK_SYNC_${targetStudent}`;
            const { data: existing, error: selErr } = await supabaseClient
                .from('study_words')
                .select('id,meaning')
                .eq('subject', 'QUIZ_BANK_SYNC')
                .eq('word', syncWordKey)
                .limit(1);
            if (selErr) throw selErr;

            let payloadObj = {
                totalAnswered: 0,
                currentPoints: 0,
                todayAnswered: 0,
                todayDate: getLocalDateStr(new Date()),
                rewardedExamIds: [],
                completedWorkbookIds: [],
                workbookCompletedDates: {},
                workbookDailyPlans: {},
                wbRemovedIds: []
            };
            let existingRowId = null;
            if (existing && existing.length > 0) {
                existingRowId = existing[0].id;
                try {
                    const parsed = typeof existing[0].meaning === 'string'
                        ? JSON.parse(existing[0].meaning) : existing[0].meaning;
                    if (parsed && typeof parsed === 'object') {
                        payloadObj = { ...payloadObj, ...parsed };
                    }
                } catch (e) {}
            }

            mutatorFn(payloadObj);
            payloadObj.workbookDailyPlans = pruneWorkbookDailyPlans(payloadObj.workbookDailyPlans);
            payloadObj.updatedAt = new Date().toISOString();

            const payloadStr = JSON.stringify(payloadObj);
            if (existingRowId) {
                const { error: updErr } = await supabaseClient
                    .from('study_words')
                    .update({ meaning: payloadStr })
                    .eq('id', existingRowId);
                if (updErr) throw updErr;
            } else {
                const { error: insErr } = await supabaseClient
                    .from('study_words')
                    .insert([{
                        word: syncWordKey,
                        meaning: payloadStr,
                        subject: 'QUIZ_BANK_SYNC',
                        category: targetStudent,
                        example: targetStudent
                    }]);
                if (insErr) throw insErr;
            }
            return payloadObj;
        }

        async function printDailyWorkbookFromDad(mode = 'today') {
            const targetStudent = (typeof getTargetChild === 'function' ? getTargetChild() : '아람');
            if (mode === 'next') {
                dadWbRotationOffset = (dadWbRotationOffset || 0) + 1;
            } else {
                dadWbRotationOffset = 0;
            }
            const win = window.open('', '_blank', 'width=920,height=1080');
            if (!win) {
                alert('팝업이 차단되어 있습니다. 브라우저 팝업 허용 후 다시 눌러 주세요!');
                return;
            }
            win.document.write('<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>워크북 생성 중...</title></head><body style="font-family:Malgun Gothic,sans-serif;text-align:center;padding:60px;color:#0f766e;"><h2>⏳ ' + escapeHtml(targetStudent) + '의 실제 풀이 기록으로 오늘 2+1 워크북을 생성 중입니다...</h2></body></html>');
            win.document.close();

            try {
                const report = await fetchLiveExamReportData(targetStudent, { rotationOffset: dadWbRotationOffset });
                const todayStr = report.generatedAt;
                const pickedIds = report.recommendedSlots.map(s => s.topic.id);

                // 오늘 출력한 2+1 조합을 클라우드에 기록해 두어 내일 중복 출제를 방지
                if (pickedIds.length >= 2) {
                    updateStudentWorkbookSyncFromDad(targetStudent, obj => {
                        if (!obj.workbookDailyPlans || typeof obj.workbookDailyPlans !== 'object') obj.workbookDailyPlans = {};
                        obj.workbookDailyPlans[todayStr] = pickedIds;
                    }).catch(e => console.error('[printDailyWorkbookFromDad plan sync error]', e));
                }

                const setLabel = dadWbRotationOffset > 0
                    ? ` · 추가 세트 #${dadWbRotationOffset + 1}`
                    : '';
                const topicsHtml = report.recommendedSlots.map(slot => {
                    const t = slot.topic;
                    const conceptsHtml = t.concepts.map(c => `<div class="c-box"><div class="c-head">${c.heading}</div><ul>${c.points.map(p => `<li>${p}</li>`).join('')}</ul></div>`).join('');
                    const blanksHtml = t.blanks.map((b, i) => `<div class="q-line"><strong>${i + 1}.</strong> ${escapeHtml(b.sentence).replace('___', '<span class="blank-line">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>')} <span class="choices">[보기: ${b.choices.map(escapeHtml).join(' / ')}]</span></div>`).join('');
                    const oxHtml = t.oxList.map((o, i) => `<div class="q-line"><strong>${i + 1}.</strong> ${escapeHtml(o.statement)} <span class="ox-mark">( &nbsp;O &nbsp;/&nbsp; X&nbsp; )</span></div>`).join('');
                    return `
                        <div class="topic-sheet">
                            <div class="topic-head ${slot.roleType}">
                                <div>
                                    <span class="role-pill">${escapeHtml(slot.roleLabel)}</span>
                                    <span class="reason-pill">${escapeHtml(slot.badge)}</span>
                                    <h2>${t.icon} [${escapeHtml(t.subject)}] ${escapeHtml(t.title)}</h2>
                                </div>
                                <div class="stamp-box">정복 도장<br>☐</div>
                            </div>
                            <div class="sec-title">1️⃣ 30초 핵심 개념</div>
                            <div class="c-grid">${conceptsHtml}</div>
                            <div class="sec-title">2️⃣ 손으로 빈칸 채우기</div>
                            <div class="q-box">${blanksHtml}</div>
                            <div class="sec-title">3️⃣ 시험 단골 함정 OX</div>
                            <div class="q-box">${oxHtml}</div>
                        </div>
                    `;
                }).join('');
                const answersHtml = report.recommendedSlots.map((slot, sIdx) => {
                    const t = slot.topic;
                    const bAns = t.blanks.map((b, i) => `${i + 1}) ${b.answer}`).join(' · ');
                    const oAns = t.oxList.map((o, i) => `${i + 1}) ${o.answer}`).join(' · ');
                    return `<div><strong>[${sIdx + 1}. ${escapeHtml(t.subject)} - ${escapeHtml(t.title)}]</strong> 빈칸: ${escapeHtml(bAns)} | OX: ${escapeHtml(oAns)}</div>`;
                }).join('');

                win.document.open();
                win.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>${escapeHtml(targetStudent)} 오늘 2+1 맞춤 워크북 (${todayStr}${setLabel})</title>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
                <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"><\/script>
                <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false});"><\/script>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; margin: 0; padding: 14px; color: #1e293b; background: #f1f5f9; font-size: 9pt; line-height: 1.5; }
                    .bar { max-width: 210mm; margin: 0 auto 10px; background: #0f766e; color: #fff; padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
                    .bar button { background: #fbbf24; color: #1e293b; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 800; cursor: pointer; }
                    .sheet { max-width: 210mm; margin: 0 auto; background: #fff; padding: 10mm 11mm; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.1); }
                    .hero { background: linear-gradient(135deg, #0f766e, #0d9488); color: #fff; padding: 10px 14px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
                    .hero h1 { margin: 0; font-size: 13.5pt; }
                    .hero .sub { font-size: 8.3pt; opacity: .94; margin-top: 2px; }
                    .topic-sheet { border: 1.4px solid #cbd5e1; border-radius: 9px; padding: 9px 11px; margin-bottom: 10px; break-inside: avoid; }
                    .topic-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1.8px solid #0d9488; padding-bottom: 6px; margin-bottom: 7px; }
                    .topic-head.bonus { border-bottom-color: #7c3aed; }
                    .topic-head h2 { margin: 4px 0 0; font-size: 10.8pt; color: #0f172a; }
                    .role-pill { display: inline-block; background: #ccfbf1; color: #0f766e; font-size: 7.5pt; font-weight: 800; padding: 1px 6px; border-radius: 4px; margin-right: 4px; }
                    .topic-head.bonus .role-pill { background: #ede9fe; color: #6d28d9; }
                    .reason-pill { display: inline-block; background: #fff7ed; color: #c2410c; font-size: 7.5pt; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
                    .stamp-box { border: 1.4px dashed #94a3b8; border-radius: 6px; padding: 4px 8px; text-align: center; font-size: 7.5pt; color: #64748b; flex-shrink: 0; }
                    .sec-title { font-size: 8.6pt; font-weight: 800; color: #0f766e; margin: 6px 0 4px; }
                    .c-grid { display: grid; grid-template-columns: 1fr; gap: 4px; }
                    .c-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 8px; }
                    .c-head { font-weight: 800; font-size: 8.4pt; color: #1e293b; margin-bottom: 2px; }
                    .c-box ul { margin: 0; padding-left: 16px; font-size: 8.1pt; }
                    .c-box li { margin-bottom: 1px; }
                    .q-box { background: #fff; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 6px 8px; }
                    .q-line { font-size: 8.3pt; margin-bottom: 4px; }
                    .q-line:last-child { margin-bottom: 0; }
                    .blank-line { display: inline-block; border-bottom: 1.4px solid #0f766e; min-width: 56px; }
                    .choices { color: #64748b; font-size: 7.6pt; margin-left: 4px; }
                    .ox-mark { float: right; font-weight: 800; color: #0f766e; }
                    .ans-box { margin-top: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 7px; padding: 7px 9px; font-size: 7.8pt; color: #475569; line-height: 1.55; }
                    @media print { body { background: #fff; padding: 0; } .bar { display: none; } .sheet { box-shadow: none; padding: 0; max-width: none; } }
                </style></head><body>
                <div class="bar"><span>📓 ${escapeHtml(targetStudent)} 오늘 꼭 알자! 2+1 맞춤 워크북 (${todayStr}${setLabel})</span><button onclick="window.print()">🖨️ A4 인쇄 / PDF 저장</button></div>
                <div class="sheet">
                    <div class="hero">
                        <div>
                            <h1>📓 오늘 꼭 알자! 2+1 맞춤 워크북 (${todayStr}${setLabel})</h1>
                            <div class="sub">${escapeHtml(targetStudent)}의 실제 오답·진도 로그(${report.totalLogs}건) 기반 실시간 처방 · 16대 핵심 중 ${report.wbConquered}개 정복!</div>
                        </div>
                        <div style="font-weight:800; font-size:9pt; background:rgba(255,255,255,.2); padding:4px 10px; border-radius:999px;">필수 2 + 보너스 1</div>
                    </div>
                    ${topicsHtml}
                    <div class="ans-box"><strong>🔑 빠른 정답 확인</strong>${answersHtml}</div>
                </div></body></html>`);
                win.document.close();
            } catch (e) {
                console.error('[printDailyWorkbookFromDad] error:', e);
            }
        }

        let dadWbManagerState = null;

        function closeDadWorkbookManager() {
            const el = document.getElementById('dad-wb-manager-overlay');
            if (el) el.remove();
            dadWbManagerState = null;
        }

        async function openDadWorkbookManager() {
            const targetStudent = (typeof getTargetChild === 'function' ? getTargetChild() : '아람');
            closeDadWorkbookManager();

            const overlay = document.createElement('div');
            overlay.id = 'dad-wb-manager-overlay';
            overlay.className = 'modal-overlay';
            overlay.onclick = (e) => { if (e.target === overlay) closeDadWorkbookManager(); };
            overlay.innerHTML = `
                <div class="name-modal" style="max-width:480px; width:94%; max-height:86vh; overflow-y:auto; text-align:left; padding:18px 20px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom:1.5px dashed #cbd5e1; padding-bottom:8px;">
                        <h2 style="font-size:18px; margin:0; color:#0f766e;">✅ ${escapeHtml(targetStudent)} 종이 워크북 정복 체크</h2>
                        <button type="button" onclick="closeDadWorkbookManager()" style="background:none; border:none; font-size:20px; cursor:pointer; color:#94a3b8;">✕</button>
                    </div>
                    <div id="dad-wb-manager-body" style="text-align:center; padding:26px 0; color:#64748b; font-size:13px;">⏳ 최신 워크북 정복 현황을 불러오는 중...</div>
                </div>
            `;
            document.body.appendChild(overlay);

            try {
                const report = await fetchLiveExamReportData(targetStudent, { rotationOffset: 0 });
                const initialDone = new Set(report.analyzedTopics.filter(a => a.isCompleted).map(a => a.topic.id));
                const todayIds = new Set(report.recommendedSlots.map(s => s.topic.id));
                dadWbManagerState = {
                    targetStudent,
                    report,
                    initialDone,
                    checkedSet: new Set(initialDone)
                };
                renderDadWorkbookManagerBody(todayIds);
            } catch (e) {
                console.error('[openDadWorkbookManager] error:', e);
                const body = document.getElementById('dad-wb-manager-body');
                if (body) body.innerHTML = '<div style="color:#dc2626;">불러오기 실패. 다시 시도해 주세요.</div>';
            }
        }

        function renderDadWorkbookManagerBody(todayIds) {
            const body = document.getElementById('dad-wb-manager-body');
            if (!body || !dadWbManagerState) return;
            const { targetStudent, report, checkedSet } = dadWbManagerState;
            const rowsHtml = report.analyzedTopics.map(a => {
                const checked = checkedSet.has(a.topic.id);
                const isToday = todayIds && todayIds.has(a.topic.id);
                const dt = a.completedDate ? ` (${a.completedDate.slice(5)})` : '';
                return `
                    <label style="display:flex; align-items:flex-start; gap:8px; padding:8px 10px; border:1.2px solid ${checked ? '#86efac' : '#e2e8f0'}; background:${checked ? '#f0fdf4' : '#fff'}; border-radius:10px; margin-bottom:6px; cursor:pointer;">
                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleDadWbCheck('${a.topic.id}', this.checked)" style="margin-top:3px; width:16px; height:16px; accent-color:#0f766e;">
                        <div style="flex:1; font-size:12.5px; line-height:1.35;">
                            <div style="font-weight:700; color:#0f172a;">
                                ${a.topic.icon} [${escapeHtml(a.topic.subject)}] ${escapeHtml(a.topic.title)}
                                ${isToday ? '<span style="background:#ccfbf1; color:#0f766e; font-size:10px; padding:1px 5px; border-radius:4px; margin-left:4px;">오늘 추천</span>' : ''}
                            </div>
                            <div style="font-size:11px; color:#64748b; margin-top:2px;">
                                ${a.topic.examDay}일차 · ${escapeHtml(a.badge)}${checked && dt ? ` · 완료${dt}` : ''}
                            </div>
                        </div>
                    </label>
                `;
            }).join('');

            body.style.textAlign = 'left';
            body.style.padding = '0';
            body.innerHTML = `
                <p style="font-size:12px; color:#475569; margin:0 0 10px; line-height:1.45;">
                    종이(A4)로 푼 주제를 체크해 저장하면 <strong>${escapeHtml(targetStudent)} 앱과 아빠 인쇄 목록에 모두 정복 완료로 반영</strong>되어 다음 2+1 추천에서 자동으로 제외됩니다.
                </p>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:12px; color:#0f766e; font-weight:700;">
                    <span id="dad-wb-count-label">선택 완료: ${checkedSet.size} / ${report.analyzedTopics.length}개</span>
                    <button type="button" onclick="saveDadWorkbookChecks()" id="dad-wb-save-btn" style="background:#0f766e; color:#fff; border:none; padding:7px 14px; border-radius:9px; font-weight:800; font-size:12.5px; cursor:pointer;">💾 클라우드 저장</button>
                </div>
                <div style="max-height:52vh; overflow-y:auto; padding-right:2px;">${rowsHtml}</div>
            `;
        }

        function toggleDadWbCheck(topicId, isChecked) {
            if (!dadWbManagerState) return;
            if (isChecked) dadWbManagerState.checkedSet.add(topicId);
            else dadWbManagerState.checkedSet.delete(topicId);
            const lbl = document.getElementById('dad-wb-count-label');
            if (lbl) lbl.textContent = `선택 완료: ${dadWbManagerState.checkedSet.size} / ${dadWbManagerState.report.analyzedTopics.length}개`;
        }

        async function saveDadWorkbookChecks() {
            if (!dadWbManagerState) return;
            const btn = document.getElementById('dad-wb-save-btn');
            if (btn) { btn.disabled = true; btn.textContent = '⏳ 저장 중...'; }
            const { targetStudent, report, initialDone, checkedSet } = dadWbManagerState;
            const todayStr = getLocalDateStr(new Date());
            const yesterdayStr = getOffsetDateStr(todayStr, -1);

            const newlyAdded = Array.from(checkedSet).filter(id => !initialDone.has(id));
            const newlyRemoved = Array.from(initialDone).filter(id => !checkedSet.has(id));

            try {
                await updateStudentWorkbookSyncFromDad(targetStudent, obj => {
                    obj.completedWorkbookIds = Array.from(checkedSet);
                    if (!obj.workbookCompletedDates || typeof obj.workbookCompletedDates !== 'object') obj.workbookCompletedDates = {};
                    // 아빠가 체크한 종이 워크북은 어제 날짜 기준으로 기록해 오늘 바로 새 주제가 추천되도록 함
                    newlyAdded.forEach(id => {
                        if (!obj.workbookCompletedDates[id]) obj.workbookCompletedDates[id] = yesterdayStr;
                    });
                    newlyRemoved.forEach(id => {
                        delete obj.workbookCompletedDates[id];
                    });
                    const removedSet = new Set(Array.isArray(obj.wbRemovedIds) ? obj.wbRemovedIds : []);
                    newlyRemoved.forEach(id => removedSet.add(id));
                    newlyAdded.forEach(id => removedSet.delete(id));
                    obj.wbRemovedIds = Array.from(removedSet);
                    // 체크 상태가 바뀌면 오늘 추천 캐시도 초기화해 새 조합이 바로 반영되게 함
                    if (obj.workbookDailyPlans && obj.workbookDailyPlans[todayStr]) {
                        delete obj.workbookDailyPlans[todayStr];
                    }
                });

                if (newlyAdded.length > 0) {
                    const topicMap = {};
                    report.analyzedTopics.forEach(a => { topicMap[a.topic.id] = a.topic; });
                    const rows = newlyAdded.map(id => {
                        const t = topicMap[id];
                        return {
                            subject: 'WORKBOOK_DONE',
                            content: `[종이 워크북 정복] ${t ? `${t.subject} · ${t.title}` : id}`,
                            detail: JSON.stringify({
                                topicId: id,
                                subject: t ? t.subject : '',
                                title: t ? t.title : '',
                                date: yesterdayStr,
                                source: 'DAD_PAPER_CHECK'
                            }),
                            creator: targetStudent
                        };
                    });
                    await supabaseClient.from('study_logs').insert(rows);
                }

                dadWbRotationOffset = 0;
                closeDadWorkbookManager();
                alert(`✅ ${targetStudent}의 워크북 정복 목록(${checkedSet.size}개)이 저장되었습니다!\n이제 [오늘 2+1 맞춤 워크북 A4]를 누르면 완료된 주제를 제외하고 새로 추천됩니다.`);
            } catch (e) {
                console.error('[saveDadWorkbookChecks] error:', e);
                alert('저장 중 오류가 발생했습니다. 다시 시도해 주세요.');
                if (btn) { btn.disabled = false; btn.textContent = '💾 클라우드 저장'; }
            }
        }

        function renderExamWorkbookRunner(container, scheduleBannerHtml, submodeTabsHtml, plan) {
            const topic = EXAM_WORKBOOK_TOPICS.find(t => t.id === wbActiveTopicId);
            if (!topic || !wbSession) {
                wbActiveTopicId = null;
                renderExamWorkbookBlock(container, getExamAnalysisData(), scheduleBannerHtml, submodeTabsHtml);
                return;
            }
            const info = plan.analyzed.find(a => a.topic.id === topic.id);
            const step = wbSession.step;

            const stepsNav = [
                { num: 1, label: '1. 개념' },
                { num: 2, label: '2. 빈칸' },
                { num: 3, label: '3. 함정 OX' },
                { num: 4, label: '4. 실전 확인' }
            ].map(s => `
                <div class="wb-step-pill ${step === s.num ? 'current' : (step > s.num ? 'done' : '')}">
                    ${step > s.num ? '✅' : ''} ${s.label}
                </div>
            `).join('');

            let bodyHtml = '';

            if (step === 1) {
                const conceptCards = topic.concepts.map(c => `
                    <div class="wb-concept-card">
                        <div class="wb-concept-head">${c.heading}</div>
                        <ul class="wb-concept-list">
                            ${c.points.map(p => `<li>${p}</li>`).join('')}
                        </ul>
                    </div>
                `).join('');

                bodyHtml = `
                    <div class="wb-step-intro">💡 <strong>Step 1. 30초 핵심 개념</strong> — 소리 내어 한 번씩 읽고 머릿속에 사진을 찍어 두세요!</div>
                    ${conceptCards}
                    <button type="button" class="wb-primary-btn" onclick="goWorkbookStep(2)">핵심 읽었어요! Step 2 빈칸 채우기 ▶</button>
                `;
            } else if (step === 2) {
                const totalBlanks = topic.blanks.length;
                const filledCount = Object.keys(wbSession.blanksFilled).length;
                const allFilled = filledCount >= totalBlanks;

                const blanksHtml = topic.blanks.map((b, bIdx) => {
                    const filledVal = wbSession.blanksFilled[bIdx];
                    const wrongVal = wbSession.blankWrong[bIdx];
                    const parts = b.sentence.split('___');
                    const renderedSentence = parts.length === 2
                        ? `${escapeHtml(parts[0])}<span class="wb-blank-slot ${filledVal ? 'filled' : ''}">${filledVal ? escapeHtml(filledVal) : '_____'}</span>${escapeHtml(parts[1])}`
                        : escapeHtml(b.sentence);

                    const chipsHtml = b.choices.map(ch => {
                        const isChosenRight = filledVal === ch;
                        const isChosenWrong = !filledVal && wrongVal === ch;
                        const safeArg = ch.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                        return `
                            <button type="button"
                                class="wb-chip-btn ${isChosenRight ? 'correct' : ''} ${isChosenWrong ? 'wrong' : ''}"
                                ${filledVal ? 'disabled' : ''}
                                onclick="selectWbBlankChoice(${bIdx}, '${safeArg}')">
                                ${escapeHtml(ch)}
                            </button>
                        `;
                    }).join('');

                    return `
                        <div class="wb-blank-card ${filledVal ? 'solved' : ''}">
                            <div class="wb-blank-q"><span class="wb-q-num">Q${bIdx + 1}</span> ${renderedSentence}</div>
                            <div class="wb-chip-row">${chipsHtml}</div>
                            ${wrongVal && !filledVal ? `<div class="wb-hint-line">💡 힌트: ${escapeHtml(b.hint)}</div>` : ''}
                        </div>
                    `;
                }).join('');

                bodyHtml = `
                    <div class="wb-step-intro">✏️ <strong>Step 2. 핵심 빈칸 채우기 (${filledCount}/${totalBlanks})</strong> — 알맞은 키워드를 톡 눌러 문장을 완성해 봐요!</div>
                    ${blanksHtml}
                    <div class="wb-nav-row">
                        <button type="button" class="wb-sub-btn" onclick="goWorkbookStep(1)">◀ 개념 다시 보기</button>
                        <button type="button" class="wb-primary-btn" ${allFilled ? '' : 'disabled'} onclick="goWorkbookStep(3)">
                            ${allFilled ? '빈칸 완성! Step 3 함정 OX ▶' : `남은 빈칸 ${totalBlanks - filledCount}개 채우기`}
                        </button>
                    </div>
                `;
            } else if (step === 3) {
                const totalOx = topic.oxList.length;
                const answeredCount = Object.keys(wbSession.oxAnswered).length;
                const allAnswered = answeredCount >= totalOx;

                const oxHtml = topic.oxList.map((ox, oIdx) => {
                    const ans = wbSession.oxAnswered[oIdx];
                    return `
                        <div class="wb-ox-card ${ans ? (ans.isCorrect ? 'right' : 'wrong') : ''}">
                            <div class="wb-ox-q"><span class="wb-q-num">함정 ${oIdx + 1}</span> ${escapeHtml(ox.statement)}</div>
                            <div class="wb-ox-btn-row">
                                <button type="button" class="wb-ox-btn o-btn ${ans && ans.chosen === 'O' ? (ans.isCorrect ? 'selected-right' : 'selected-wrong') : ''}" ${ans ? 'disabled' : ''} onclick="answerWbOx(${oIdx}, 'O')">⭕ 맞다 (O)</button>
                                <button type="button" class="wb-ox-btn x-btn ${ans && ans.chosen === 'X' ? (ans.isCorrect ? 'selected-right' : 'selected-wrong') : ''}" ${ans ? 'disabled' : ''} onclick="answerWbOx(${oIdx}, 'X')">❌ 함정이다 (X)</button>
                            </div>
                            ${ans ? `
                                <div class="wb-ox-exp ${ans.isCorrect ? 'right' : 'wrong'}">
                                    <strong>${ans.isCorrect ? '🎯 정확해요!' : `👀 함정에 걸렸어요! 정답은 ${ox.answer}`}</strong><br>
                                    ${escapeHtml(ox.explanation)}
                                </div>
                            ` : ''}
                        </div>
                    `;
                }).join('');

                bodyHtml = `
                    <div class="wb-step-intro">⚠️ <strong>Step 3. 시험 단골 함정 OX (${answeredCount}/${totalOx})</strong> — 선생님이 자주 파는 함정을 피해보세요!</div>
                    ${oxHtml}
                    <div class="wb-nav-row">
                        <button type="button" class="wb-sub-btn" onclick="goWorkbookStep(2)">◀ 빈칸으로</button>
                        <button type="button" class="wb-primary-btn" ${allAnswered ? '' : 'disabled'} onclick="goWorkbookStep(4)">
                            ${allAnswered ? '함정 돌파! Step 4 실전 2문제 ▶' : `OX ${totalOx - answeredCount}개 더 풀기`}
                        </button>
                    </div>
                `;
            } else if (step === 4) {
                const items = wbSession.checkItems || [];
                const passedCount = Object.keys(wbSession.checkPassed).length;
                const allPassed = items.length === 0 || passedCount >= items.length;

                const checkCards = items.map((disp, qIdx) => {
                    const q = disp.quiz;
                    const sel = wbSession.checkSelected[qIdx];
                    const passed = !!wbSession.checkPassed[qIdx];
                    const hasTriedWrong = sel !== undefined && !passed;

                    const optsHtml = disp.options.map((optText, optIdx) => {
                        let cls = 'wb-check-opt';
                        if (passed && optIdx === disp.answer) cls += ' correct';
                        else if (hasTriedWrong && optIdx === sel) cls += ' wrong';
                        return `
                            <button type="button" class="${cls}" ${passed ? 'disabled' : ''} onclick="selectWbCheckOption(${qIdx}, ${optIdx})">
                                <span class="wb-opt-num">${optIdx + 1}</span>
                                <span>${escapeHtml(optText)}</span>
                            </button>
                        `;
                    }).join('');

                    return `
                        <div class="wb-check-card ${passed ? 'passed' : ''}">
                            <div class="wb-check-meta">실전 확인 ${qIdx + 1} · ${escapeHtml(q.category || q.unit)}</div>
                            <div class="wb-check-q">${escapeHtml(q.question).replace(/\n/g, '<br>')}</div>
                            <div class="wb-check-opts">${optsHtml}</div>
                            ${passed ? `
                                <div class="wb-ox-exp right">
                                    <strong>🎉 정답 통과!</strong><br>${escapeHtml(q.explanation || '')}
                                </div>
                            ` : (hasTriedWrong ? `
                                <div class="wb-ox-exp wrong">
                                    <strong>💡 아깝네요! 아래 핵심을 보고 정답을 다시 골라보세요:</strong><br>${escapeHtml(q.explanation || '')}
                                </div>
                            ` : '')}
                        </div>
                    `;
                }).join('');

                bodyHtml = `
                    <div class="wb-step-intro">🎯 <strong>Step 4. 실전 기출 확인 (${passedCount}/${items.length})</strong> — 방금 익힌 개념을 실제 문제로 완벽 확인!</div>
                    ${checkCards}
                    <div class="wb-nav-row">
                        <button type="button" class="wb-sub-btn" onclick="goWorkbookStep(3)">◀ 함정 OX</button>
                        <button type="button" class="wb-finish-btn" ${allPassed ? '' : 'disabled'} onclick="completeWorkbookTopic()">
                            ${allPassed
                                ? ((isExamRewardEnabled() && !(Array.isArray(quizBankState.completedWorkbookIds) && quizBankState.completedWorkbookIds.includes(topic.id)))
                                    ? '🏆 주제 정복 도장 찍기! (+100원)'
                                    : '🏆 주제 정복 도장 찍기!')
                                : `실전 문제 ${items.length - passedCount}개 통과하기`}
                        </button>
                    </div>
                `;
            } else if (step === 5) {
                const updatedPlan = getDailyWorkbookPlan(false);
                const nextSlot = updatedPlan.slots.find(s => !s.isCompleted);
                const rewardBanner = wbSession.rewardStatus === 'coupon'
                    ? `<div class="wb-reward-pill coupon">🎊 +100원 보너스 적립 & 2,000원 저금통 쿠폰 달성!!</div>`
                    : (wbSession.rewardStatus === 'earned'
                        ? `<div class="wb-reward-pill">🪙 워크북 최초 정복 보너스 +100원 저금통 적립!</div>`
                        : (wbSession.rewardStatus === 'already_conquered'
                            ? `<div class="wb-reward-pill sub">✨ 이미 정복한 주제를 한 번 더 완벽 복습했어요!</div>`
                            : `<div class="wb-reward-pill sub">✨ 오늘의 핵심 주제 1개를 완벽하게 정복했어요!</div>`));

                bodyHtml = `
                    <div class="wb-complete-box">
                        <div class="wb-complete-emoji">🏆</div>
                        <div class="wb-complete-title">[${escapeHtml(topic.subject)}] 주제 정복 완료!</div>
                        <div class="wb-complete-sub">${escapeHtml(topic.title)}</div>
                        ${rewardBanner}
                        <div class="wb-relief-card">
                            <div>📊 전체 16대 핵심 중 <strong>${updatedPlan.totalConquered} / ${updatedPlan.totalTopics}개</strong> 정복 (${updatedPlan.d1ReliefPct}%)</div>
                            <div class="wb-relief-sub">
                                ${updatedPlan.requiredDoneCount >= 2
                                    ? '🎉 오늘 필수 2개 목표 달성 완료! 시험 전날(D-1) 부담이 확 줄어들었어요!'
                                    : `🔥 오늘 필수 목표까지 딱 ${2 - updatedPlan.requiredDoneCount}개 남았어요!`}
                            </div>
                        </div>
                        ${nextSlot ? `
                            <button type="button" class="wb-primary-btn" onclick="openWorkbookTopic('${nextSlot.topic.id}')">
                                ${nextSlot.slotIdx < 2 ? '🔥 다음 필수 주제로 바로 이동 ▶' : '⭐ 탄력 붙었다! 보너스 +1 도전하기 ▶'}
                                <div style="font-size:11.5px; font-weight:400; opacity:.95; margin-top:2px;">${nextSlot.topic.icon} [${escapeHtml(nextSlot.topic.subject)}] ${escapeHtml(nextSlot.topic.title)}</div>
                            </button>
                        ` : ''}
                        <button type="button" class="wb-sub-btn" style="width:100%; margin-top:8px;" onclick="closeWorkbookTopic()">📓 오늘 2+1 보드로 돌아가기</button>
                    </div>
                `;
            }

            container.innerHTML = `
                <section class="exam-quiz-card wb-card">
                    <div class="wb-runner-topbar">
                        <button type="button" class="wb-back-link" onclick="closeWorkbookTopic()">← 오늘 2+1 목록</button>
                        <span class="wb-runner-subj">${topic.icon} ${escapeHtml(topic.subject)} · 약 ${topic.estMinutes}분</span>
                    </div>
                    <div class="wb-runner-title">${escapeHtml(topic.title)}</div>
                    ${info ? `<div class="wb-runner-reason">${escapeHtml(info.reasonBadge)}</div>` : ''}
                    <div class="wb-stepper">${stepsNav}</div>
                    ${bodyHtml}
                </section>
            `;
            renderExamMath(container);
        }

        function renderExamWorkbookBlock(container, analysis, scheduleBannerHtml, submodeTabsHtml) {
            stopExamTimer();
            const plan = getDailyWorkbookPlan(false);

            if (wbActiveTopicId && wbSession) {
                renderExamWorkbookRunner(container, scheduleBannerHtml, submodeTabsHtml, plan);
                return;
            }

            const studentLabel = userNickname || '아람';
            const todayStr = getLocalDateStr(new Date());
            const reqDone = plan.requiredDoneCount;
            const dailyPct = Math.min(100, Math.round((reqDone / 2) * 100));

            const slotCardsHtml = plan.slots.map(slot => {
                const t = slot.topic;
                const isDone = slot.isCompleted;
                const isBonus = slot.roleType === 'bonus';
                return `
                    <div class="wb-slot-card ${isBonus ? 'bonus' : 'required'} ${isDone ? 'done' : ''}">
                        <div class="wb-slot-top">
                            <span class="wb-role-badge ${isBonus ? 'bonus' : 'required'}">${escapeHtml(slot.roleLabel)}</span>
                            <span class="wb-day-pill">${t.examDay}일차 시험</span>
                        </div>
                        <div class="wb-slot-title">${t.icon} [${escapeHtml(t.subject)}] ${escapeHtml(t.title)}</div>
                        <div class="wb-slot-reason">
                            <span class="wb-reason-tag">${escapeHtml(slot.reasonBadge)}</span>
                            <div class="wb-reason-desc">${escapeHtml(slot.reasonDetail)}</div>
                        </div>
                        <div class="wb-slot-footer">
                            <span class="wb-est">⏱️ 약 ${t.estMinutes}분 · 4단계 완성${isDone ? '' : (isExamRewardEnabled() ? ' · 🪙 +100원' : '')}</span>
                            <button type="button" class="wb-start-btn ${isDone ? 'done' : (isBonus ? 'bonus' : '')}" onclick="openWorkbookTopic('${t.id}')">
                                ${isDone ? '🏆 정복 완료 (복습)' : '워크북 시작 ▶'}
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            // 전체 16개 워크북 지도 (과목별 필터)
            const mapSubjects = ['전체', '국어', '과학', '역사', '영어', '수학', '한문'];
            const mapFilterHtml = mapSubjects.map(s => `
                <button type="button" class="wb-map-chip ${wbMapSubjectFilter === s ? 'active' : ''}" onclick="setWbMapSubjectFilter('${s}')">${s}</button>
            `).join('');

            const filteredMap = plan.analyzed.filter(a => wbMapSubjectFilter === '전체' || a.topic.subject === wbMapSubjectFilter);
            const mapItemsHtml = filteredMap.map(a => `
                <div class="wb-map-row ${a.isCompleted ? 'done' : ''}" onclick="openWorkbookTopic('${a.topic.id}')">
                    <div class="wb-map-left">
                        <div class="wb-map-head">
                            <span>${a.isCompleted ? '✅' : '📘'}</span>
                            <strong>[${escapeHtml(a.topic.subject)}]</strong>
                            <span>${escapeHtml(a.topic.title)}</span>
                        </div>
                        <div class="wb-map-meta">${escapeHtml(a.reasonBadge)} · ${a.topic.examDay}일차</div>
                    </div>
                    <span class="wb-map-go">${a.isCompleted ? '복습' : '풀기 ▶'}</span>
                </div>
            `).join('');

            container.innerHTML = `
                <section class="exam-quiz-card wb-card">
                    <div class="exam-heading">📓 오늘 꼭 알자! 2+1 워크북</div>
                    <p class="exam-subtitle">${escapeHtml(studentLabel)}의 실제 풀이 기록을 분석해 매일 딱 2개(+보너스 1개)만 뽑아드려요!</p>
                    ${scheduleBannerHtml}
                    ${submodeTabsHtml}

                    <div class="wb-hero-box">
                        <div class="wb-hero-row">
                            <span class="wb-hero-label">🎯 오늘의 필수 미션 (${todayStr})</span>
                            <span class="wb-hero-count ${reqDone >= 2 ? 'clear' : ''}">${reqDone} / 2 완료${plan.bonusDone ? ' + ⭐보너스' : ''}</span>
                        </div>
                        <div class="wb-progress-track">
                            <div class="wb-progress-fill ${reqDone >= 2 ? 'clear' : ''}" style="width:${dailyPct}%;"></div>
                        </div>
                        <div class="wb-hero-stats">
                            <span>🏆 전체 16대 핵심 정복: <strong>${plan.totalConquered}/${plan.totalTopics}</strong></span>
                            <span>😌 D-1 부담 감소: <strong>${plan.d1ReliefPct}%</strong></span>
                        </div>
                        <div class="wb-hero-actions three-cols">
                            <button type="button" class="wb-mini-action" onclick="printDailyWorkbook()">🖨️ 2+1 인쇄</button>
                            <button type="button" class="wb-mini-action report" onclick="printExamAnalysisReport(false)">📊 분석표 인쇄</button>
                            <button type="button" class="wb-mini-action ghost" onclick="refreshDailyWorkbookPlan()">🔄 다른 세트</button>
                        </div>
                    </div>

                    ${reqDone >= 2 ? `
                        <div class="wb-allclear-banner">
                            🎉 오늘 필수 2개 완벽 달성! ${plan.bonusDone ? '보너스까지 3개 올클리어 최고예요! 👑' : '탄력 붙었으면 아래 ⭐보너스 +1도 도전하거나 실전 풀기로 넘어가요!'}
                        </div>
                    ` : ''}

                    <div class="wb-slots-wrap">
                        ${slotCardsHtml}
                    </div>

                    <div class="wb-map-toggle-wrap">
                        <button type="button" class="wb-map-toggle-btn" onclick="toggleWbAllMap()">
                            🗺️ 전 과목 16대 핵심 워크북 전체 지도 (${plan.totalConquered}/${plan.totalTopics} 정복) ${wbShowAllMap ? '▲' : '▼'}
                        </button>
                        ${wbShowAllMap ? `
                            <div class="wb-map-panel">
                                <div class="wb-map-filters">${mapFilterHtml}</div>
                                <div class="wb-map-list">${mapItemsHtml}</div>
                            </div>
                        ` : ''}
                    </div>
                </section>
            `;
            renderExamMath(container);
        }

        function renderExamQuiz(container) {
            // 기말고사 탭 진입 시에도 과거 Supabase 기록 1회 동기화하여 취약점 분석에 반영
            if (!hasReviewSynced && !isReviewSyncing) {
                syncReviewHistoryFromSupabase();
            }

            const analysis = getExamAnalysisData();
            const needReviewCount = analysis.needReviewItems.length;
            const unseenCount = Math.max(0, analysis.totalPool - analysis.attemptedCount);
            const wbPlanQuick = (typeof getDailyWorkbookPlan === 'function') ? getDailyWorkbookPlan(false) : null;
            const wbBadgeTxt = wbPlanQuick
                ? (wbPlanQuick.requiredDoneCount >= 2 ? '✅' : `${wbPlanQuick.requiredDoneCount}/2`)
                : '2+1';
            const scheduleBannerHtml = buildExamScheduleBannerHtml();
            const submodeTabsHtml = `
                <div class="exam-submode-tabs five-tabs">
                    <button type="button" class="exam-submode-btn wb-tab ${examSubMode === 'workbook' ? 'active' : ''}" onclick="setExamSubMode('workbook')">📓 오늘 (${wbBadgeTxt})</button>
                    <button type="button" class="exam-submode-btn ${examSubMode === 'practice' ? 'active' : ''}" onclick="setExamSubMode('practice')">📝 실전</button>
                    <button type="button" class="exam-submode-btn ${examSubMode === 'mock' ? 'active' : ''}" onclick="setExamSubMode('mock')">⏱️ 모의</button>
                    <button type="button" class="exam-submode-btn ${examSubMode === 'analysis' || examSubMode === 'wrong_drill' ? 'active' : ''}" onclick="setExamSubMode('analysis')">📊 약점(${needReviewCount})</button>
                    <button type="button" class="exam-submode-btn d1-tab ${examSubMode === 'd1' ? 'active' : ''}" onclick="setExamSubMode('d1')">🔥 D-1</button>
                </div>
            `;

            // 📓 오늘 꼭 알자! AI 분석 2+1 맞춤 워크북 모드
            if (examSubMode === 'workbook') {
                renderExamWorkbookBlock(container, analysis, scheduleBannerHtml, submodeTabsHtml);
                return;
            }

            // 🔥 시험 전날(D-1) "정말 이것만은 보고 가자!" 필승 모드 화면
            if (examSubMode === 'd1') {
                renderExamD1Block(container, analysis, scheduleBannerHtml, submodeTabsHtml);
                return;
            }

            // ⏱️ 실전 모의고사 모드 화면
            if (examSubMode === 'mock') {
                renderMockExamBlock(container, scheduleBannerHtml, submodeTabsHtml);
                return;
            }

            // 📊 취약점 분석 & 오답 복습 블록 화면
            if (examSubMode === 'analysis') {
                renderExamAnalysisBlock(container, analysis, scheduleBannerHtml, submodeTabsHtml);
                return;
            }

            // 🔥 기말 오답 집중 복습 완료 화면
            if (examSubMode === 'wrong_drill' && examWrongDrillDone) {
                stopExamTimer();
                container.innerHTML = `
                    <section class="exam-quiz-card">
                        <div class="exam-heading">📚 기말고사 대비</div>
                        <p class="exam-subtitle">기말 오답 집중 복습 완료!</p>
                        ${scheduleBannerHtml}
                        ${submodeTabsHtml}
                        <div style="text-align:center; padding:26px 12px; background:#f0fdf4; border:1.5px solid #86efac; border-radius:18px; margin-bottom:14px;">
                            <div style="font-size:38px; margin-bottom:8px;">🎉</div>
                            <div style="font:20px 'Jua',sans-serif; color:#166534; margin-bottom:6px;">[${escapeHtml(examWrongDrillLabel)}] 복습 완료!</div>
                            <p style="font-size:13px; color:#15803d; margin:0 0 14px; line-height:1.55;">
                                틀렸던 문제를 끝까지 다시 풀어냈어요! 👏<br>
                                분석 화면에서 남은 약점을 확인하거나 새 문제에 도전해 봐요.
                            </p>
                            <button type="button" class="exam-check-btn" style="margin-top:0;" onclick="setExamSubMode('analysis')">📊 취약점 분석 다시 보기</button>
                            <button type="button" class="exam-next-btn" style="margin-top:8px;" onclick="setExamSubMode('practice')">🤖 AI 통합 실전 풀기 계속하기</button>
                        </div>
                    </section>
                `;
                return;
            }

            const isWrongDrill = (examSubMode === 'wrong_drill');
            const display = isWrongDrill ? currentExamDisplay : ensureCurrentExamDisplay();
            if (!display) {
                stopExamTimer();
                container.innerHTML = `<section class="exam-quiz-card"><div class="exam-heading">📚 기말고사 대비</div><p class="exam-subtitle">중2 2학기 전 과목 통합 · AI 맞춤 출제</p>${scheduleBannerHtml}${submodeTabsHtml}<div style="text-align:center; padding:30px 10px; color:#64748b; font-size:15px; font-weight:bold;">아직 등록된 문제가 없습니다.</div><p class="exam-note">※ 기말고사 퀴즈는 일반상식 퀴즈의 50원 적립과 별도로 기록됩니다.</p></section>`;
                return;
            }

            const quiz = display.quiz;
            const adaptiveMetrics = isWrongDrill ? null : getExamAdaptiveMetrics();
            const now = Date.now();
            const elapsedSec = isExamAnswerSubmitted
                ? examLastElapsedSec
                : Math.max(0, Math.floor((now - examQuestionShownAt) / 1000));
            const readRem = Math.max(0, Math.ceil((examQuestionShownAt + EXAM_MIN_READ_SEC * 1000 - now) / 1000));
            const reviewRem = Math.max(0, Math.ceil((examNextUnlockAt - now) / 1000));
            const cooldownRem = Math.max(0, Math.ceil((examCooldownUntil - now) / 1000));

            // 상단 영역: 오답 복습 헤더 OR 전 과목 통합 AI 자동 밸런싱 현황 박스 (과목 선택 버튼 제거)
            let topControlsHtml = '';
            if (isWrongDrill) {
                topControlsHtml = `
                    <div class="exam-drill-header">
                        <span>🔥 기말 오답 집중 복습: ${escapeHtml(examWrongDrillLabel)}</span>
                        <button type="button" class="exam-back-btn" onclick="setExamSubMode('analysis')">← 분석 보기</button>
                    </div>
                `;
            } else {
                const focusSubj = adaptiveMetrics && adaptiveMetrics.focusSubject;
                const imm = adaptiveMetrics && adaptiveMetrics.imminentBoost;
                const focusBadgeHtml = (imm && imm.active)
                    ? `<span class="exam-adaptive-focus-pill" style="background:#ea580c;">🔥 ${escapeHtml(imm.label)}</span>`
                    : (focusSubj
                        ? `<span class="exam-adaptive-focus-pill">🎯 집중: ${escapeHtml(focusSubj.subject)} (${escapeHtml(focusSubj.focusTag)})</span>`
                        : `<span class="exam-adaptive-focus-pill">✨ 전 과목 균형</span>`);

                const subjChipsHtml = (adaptiveMetrics ? adaptiveMetrics.subjects : []).map(s => {
                    const isCurrent = (s.subject === quiz.subject);
                    let cls = 'exam-adaptive-chip';
                    if (isCurrent) cls += ' current';
                    else if (s.focusLevel === 'weak' || s.focusLevel === 'behind') cls += ' focus';
                    else if (s.focusLevel === 'good') cls += ' good';
                    const accTxt = s.accuracy !== null ? `${s.accuracy}%` : '미풀이';
                    return `<span class="${cls}"><strong>${escapeHtml(s.subject)}</strong> ${s.weightPct}%<small> · ${s.attempted}/${s.total} (${accTxt})</small></span>`;
                }).join('');

                const reasonLine = display.isRetry
                    ? '방금 틀린 문제 즉시 재도전 (보기 순서 변경)'
                    : (display.adaptiveReason || `${quiz.subject} AI 맞춤 출제`);

                topControlsHtml = `
                    <div class="exam-adaptive-box">
                        <div class="exam-adaptive-top">
                            <span class="exam-adaptive-title">🤖 전 과목 통합 AI 자동 조절</span>
                            ${focusBadgeHtml}
                        </div>
                        <div class="exam-adaptive-chips">${subjChipsHtml}</div>
                        <div class="exam-adaptive-reason">💡 이번 출제: <strong>${escapeHtml(reasonLine)}</strong></div>
                    </div>
                `;
            }

            const retryBannerHtml = (!isWrongDrill && display.isRetry)
                ? `<div class="exam-retry-banner">🔁 방금 틀린 문제 다시 풀기! (보기 순서가 바뀌었어요)</div>`
                : '';

            const optionsHtml = display.options.map((opt, idx) => {
                let cls = 'exam-option-btn';
                if (isExamAnswerSubmitted && idx === display.answer) cls += ' correct';
                else if (isExamAnswerSubmitted && idx === selectedExamOption) cls += ' wrong';
                else if (!isExamAnswerSubmitted && idx === selectedExamOption) cls += ' selected';
                return `<button type="button" class="${cls}" onclick="selectExamOption(${idx})" ${isExamAnswerSubmitted ? 'disabled' : ''}><span>${idx + 1}</span>${escapeHtml(opt)}</button>`;
            }).join('');

            let actionHtml = '';
            if (isExamAnswerSubmitted) {
                const isCorrect = selectedExamOption === display.answer;
                const waitRem = Math.max(reviewRem, cooldownRem);
                const nextBtnText = waitRem > 0
                    ? (cooldownRem >= reviewRem && cooldownRem > 0
                        ? `👀 잠깐 숨 고르기 (${cooldownRem}초 후 다음 문제)`
                        : `💡 해설을 꼼꼼히 읽어보세요 (${reviewRem}초 후 이동)`)
                    : '다음 문제 ▶';
                const retryNotice = !isCorrect
                    ? `<p style="font-size:12px; color:#c2410c; font-weight:bold;">🔁 이 문제는 잠시 뒤 보기 순서를 바꿔 한 번 더 출제돼요!</p>`
                    : '';
                let rewardNotice = '';
                if (isCorrect) {
                    if (examLastRewardStatus === 'coupon') {
                        rewardNotice = `<div class="exam-reward-line">🎉 +50원 적립! 저금통 2,000원 달성으로 쿠폰이 자동 발급됐어요! 🏪</div>`;
                    } else if (examLastRewardStatus === 'earned') {
                        const nowWon = (quizBankState && quizBankState.currentPoints) ? quizBankState.currentPoints : 0;
                        rewardNotice = `<div class="exam-reward-line">🪙 +50원 적립됐어요! (현재 저금통 ${nowWon.toLocaleString()}원 / 2,000원)</div>`;
                    } else if (examLastRewardStatus === 'already_rewarded') {
                        rewardNotice = `<p style="font-size:12px; color:#059669; font-weight:bold;">✅ 이미 +50원을 적립받은 문제예요 (복습 완료!)</p>`;
                    } else if (examLastRewardStatus === 'guess_blocked') {
                        rewardNotice = `<p style="font-size:12px; color:#b91c1c; font-weight:bold;">⚠️ 너무 빨리 찍어서 이번엔 50원 적립 제외 (다음에 천천히 맞히면 지급!)</p>`;
                    }
                }
                const speedBadge = examLastSuspectGuess
                    ? `<p style="font-size:12px; color:#b91c1c; font-weight:bold;">⚠️ 풀이 시간 ${examLastElapsedSec}초 (너무 빨리 찍은 기록으로 표시됐어요)</p>`
                    : `<p style="font-size:12px; color:#475569;">⏱️ 풀이 시간: ${examLastElapsedSec}초</p>`;
                const cooldownHtml = cooldownRem > 0
                    ? `<div id="exam-cooldown-box" class="exam-cooldown-box"><strong>👀 잠깐! 너무 빨리 넘기거나 연속으로 틀리고 있어요.</strong><span id="exam-cooldown-msg">문제를 끝까지 천천히 읽고 풀어볼까요? (${cooldownRem}초 후 계속할 수 있어요)</span></div>`
                    : '';

                actionHtml = `
                    <div class="exam-feedback ${isCorrect ? 'correct' : 'wrong'}">
                        <strong>${isCorrect ? '정답이에요! 🎉' : '아쉬워요. 해설을 꼭 읽어봐요!'}</strong>
                        <p>정답: ${escapeHtml(display.options[display.answer])}</p>
                        <p>${escapeHtml(quiz.explanation)}</p>
                        ${rewardNotice}
                        ${retryNotice}
                        ${speedBadge}
                        ${cooldownHtml}
                        <button type="button" id="exam-next-btn" class="exam-next-btn" onclick="nextExamQuiz()" ${waitRem > 0 ? 'disabled' : ''}>${nextBtnText}</button>
                    </div>
                `;
            } else {
                let checkDisabled = false;
                let checkText = '정답 확인하기';
                if (cooldownRem > 0) {
                    checkDisabled = true;
                    checkText = `👀 잠깐 쉬어가기 (${cooldownRem}초 후 제출 가능)`;
                } else if (readRem > 0) {
                    checkDisabled = true;
                    checkText = selectedExamOption !== null
                        ? `⏳ 조금 더 생각해 봐요! (${readRem}초 후 정답 확인)`
                        : `📖 문제를 꼼꼼히 읽어봐요 (${readRem}초)`;
                } else if (selectedExamOption === null) {
                    checkDisabled = true;
                    checkText = '보기를 선택한 뒤 정답 확인하기';
                }
                const cooldownHtml = cooldownRem > 0
                    ? `<div id="exam-cooldown-box" class="exam-cooldown-box"><strong>👀 잠깐! 숨 한 번 고르고 천천히 읽어볼까요?</strong><span id="exam-cooldown-msg">문제를 끝까지 천천히 읽고 풀어볼까요? (${cooldownRem}초 후 계속할 수 있어요)</span></div>`
                    : '';
                actionHtml = `${cooldownHtml}<button type="button" id="exam-check-btn" class="exam-check-btn" onclick="submitExamAnswer()" ${checkDisabled ? 'disabled' : ''}>${checkText}</button>`;
            }

            const progressText = isWrongDrill
                ? `오답 ${examWrongDrillIndex + 1} / ${examWrongDrillQueue.length}`
                : (display.isRetry ? '오답 재도전 🔁' : `누적 ${analysis.attemptedCount} / ${analysis.totalPool}문제`);

            container.innerHTML = `
                <section class="exam-quiz-card">
                    <div class="exam-heading">📚 기말고사 대비</div>
                    <p class="exam-subtitle">전 과목 통합 · AI가 정오답·진도를 보고 자동 조절</p>
                    ${buildExamPiggyBankStripHtml()}
                    ${scheduleBannerHtml}
                    ${submodeTabsHtml}
                    ${topControlsHtml}
                    <div class="exam-status-bar">
                        <span id="exam-live-timer" class="exam-timer-badge">⏱️ ${String(elapsedSec).padStart(2, '0')}초</span>
                        <span class="exam-unseen-pill">${unseenCount > 0 ? `✨ 새 문제 ${unseenCount}개 남음` : '🎉 전 문제 1회독 완료!'}</span>
                    </div>
                    ${retryBannerHtml}
                    <div class="exam-meta">
                        <span>${escapeHtml(quiz.subject)} · ${escapeHtml(quiz.unit)}</span>
                        <span>${progressText}</span>
                    </div>
                    <div class="exam-category">${escapeHtml(quiz.category)}</div>
                    <div class="exam-question">${escapeHtml(quiz.question)}</div>
                    <div class="exam-options">${optionsHtml}</div>
                    ${actionHtml}
                    ${isExamRewardEnabled() ? `<p class="exam-note">※ 기말고사 문제는 처음 맞힐 때마다 하루 한도 없이 +50원씩 저금통에 합산 적립됩니다! (찍기 의심 풀이는 제외)</p>` : `<p class="exam-note">※ 전 6과목(국·영·수·과·역·한문) 기말고사 대비 문제 풀이 기록이 자동으로 저장됩니다.</p>`}
                </section>
            `;

            renderExamMath(container);
            startExamTimer();
        }

        function setExamSubject() {
            currentExamSubject = '전체';
            examSubMode = 'practice';
            examRetryQueue = [];
            currentExamDisplay = null;
            selectedExamOption = null;
            isExamAnswerSubmitted = false;
            examNextUnlockAt = 0;
            examLastRewardStatus = 'none';
            examLastRewardWon = 0;
            renderCard();
        }

        function selectExamOption(idx) {
            if (isExamAnswerSubmitted) return;
            selectedExamOption = idx;
            renderCard();
        }

        async function submitExamAnswer() {
            const now = Date.now();
            if (selectedExamOption === null || isExamAnswerSubmitted) return;
            if (now < examQuestionShownAt + EXAM_MIN_READ_SEC * 1000) return;
            if (now < examCooldownUntil) return;

            const isWrongDrill = (examSubMode === 'wrong_drill');
            const display = isWrongDrill ? currentExamDisplay : ensureCurrentExamDisplay();
            if (!display) return;
            const quiz = display.quiz;

            isExamAnswerSubmitted = true;
            const isCorrect = selectedExamOption === display.answer;
            const elapsedSec = Math.max(1, Math.round((now - examQuestionShownAt) / 1000));
            examLastElapsedSec = elapsedSec;
            examLastRewardStatus = 'none';
            examLastRewardWon = 0;

            // 고속 찍기 및 연속 오답 감지
            const isFast = elapsedSec <= EXAM_FAST_THRESHOLD_SEC;
            examFastStreak = isFast ? (examFastStreak + 1) : 0;
            examWrongStreak = isCorrect ? 0 : (examWrongStreak + 1);
            const suspectGuess = (!isCorrect && isFast) || (examFastStreak >= 3);
            examLastSuspectGuess = suspectGuess;

            if (!isCorrect) {
                // ② 오답 시 해설 강제 확인 5초 + 재출제 예약
                examNextUnlockAt = now + EXAM_MIN_WRONG_REVIEW_SEC * 1000;
                if (isWrongDrill) {
                    const remainingHasIt = examWrongDrillQueue.slice(examWrongDrillIndex + 1).some(q => q.id === quiz.id);
                    if (!remainingHasIt) {
                        examWrongDrillQueue.push(quiz);
                    }
                } else {
                    const alreadyQueued = examRetryQueue.some(item => item.quiz.id === quiz.id);
                    if (!alreadyQueued) {
                        examRetryQueue.push({ quiz, waitSteps: 2 });
                    }
                }
            } else {
                examNextUnlockAt = 0;

                // 🪙 기말고사 정답 시 기존 저금통에 +50원 적립 (아람 계정 전용 · 하루 금액 제한 없음 · 문제당 최초 정답 1회 · 찍기 의심 제외)
                if (isExamRewardEnabled()) {
                    if (!Array.isArray(quizBankState.rewardedExamIds)) {
                        quizBankState.rewardedExamIds = [];
                    }
                    if (suspectGuess) {
                        examLastRewardStatus = 'guess_blocked';
                    } else if (quizBankState.rewardedExamIds.includes(quiz.id)) {
                        examLastRewardStatus = 'already_rewarded';
                    } else {
                        quizBankState.currentPoints = (quizBankState.currentPoints || 0) + 50;
                        quizBankState.totalAnswered = (quizBankState.totalAnswered || 0) + 1;
                        quizBankState.rewardedExamIds.push(quiz.id);
                        dailyProgress++;
                        examLastRewardWon = 50;

                        if (quizBankState.currentPoints >= 2000) {
                            await grantQuizRewardCoupon();
                            quizBankState.currentPoints = Math.max(0, quizBankState.currentPoints - 2000);
                            examLastRewardStatus = 'coupon';
                        } else {
                            examLastRewardStatus = 'earned';
                        }
                        saveStats();

                        if (typeof confetti === 'function') {
                            confetti({
                                particleCount: 85,
                                spread: 65,
                                origin: { y: 0.65 },
                                colors: ['#fbbf24', '#8b5cf6', '#10b981', '#60a5fa']
                            });
                        }
                    }
                }
            }

            // ③ 연속 3회 고속 찍기 또는 연속 3오답 시 10초 쿨다운 경고
            if (examFastStreak >= 3 || examWrongStreak >= 3) {
                examCooldownUntil = now + EXAM_COOLDOWN_SEC * 1000;
                examFastStreak = 0;
                examWrongStreak = 0;
            }

            const chosenText = display.options[selectedExamOption];
            const answerText = display.options[display.answer];

            // 🧠 UniversalReviewManager에 시험 퀴즈 오답/정답 상태 기록
            if (typeof UniversalReviewManager !== 'undefined') {
                UniversalReviewManager.recordAttempt({
                    id: quiz.id || `EXAM_${quiz.subject}_${currentExamIndex}`,
                    quizType: 'EXAM',
                    subject: quiz.subject,
                    unit: quiz.unit,
                    category: quiz.category,
                    question: quiz.question,
                    options: quiz.options,
                    answer: quiz.answer,
                    explanation: quiz.explanation,
                    chosen: chosenText,
                    isCorrect: isCorrect,
                    user: userNickname || '아람'
                });
            }
            try {
                const detail = JSON.stringify({
                    questionId: quiz.id,
                    term: quiz.term || (typeof EXAM_ACTIVE_TERM !== 'undefined' ? EXAM_ACTIVE_TERM : '2026-2-기말'),
                    category: quiz.category,
                    subject: quiz.subject,
                    unit: quiz.unit,
                    question: quiz.question,
                    chosen: chosenText,
                    answer: answerText,
                    isCorrect,
                    elapsedSec,
                    suspectGuess,
                    rewardedWon: examLastRewardWon,
                    isRetry: !!display.isRetry,
                    isExamWrongDrill: isWrongDrill,
                    explanation: quiz.explanation,
                    user: userNickname || '아람',
                    source: isWrongDrill ? '기말고사 오답 집중 복습' : '기말고사 대비 워크북'
                });
                const { error } = await supabaseClient.from('study_logs').insert([{
                    subject: 'EXAM_QUIZ',
                    content: `[${quiz.subject}/${quiz.unit}] ${quiz.question.substring(0, 50)}`,
                    detail,
                    creator: userNickname || '아람'
                }]);
                if (error) console.error('시험 퀴즈 기록 저장 실패:', error);
            } catch (e) {
                console.error('시험 퀴즈 기록 저장 오류:', e);
            }
            renderCard();
        }

        function nextExamQuiz() {
            const now = Date.now();
            if (now < examNextUnlockAt || now < examCooldownUntil) return;

            if (examSubMode === 'wrong_drill') {
                examWrongDrillIndex++;
                if (examWrongDrillIndex >= examWrongDrillQueue.length) {
                    examWrongDrillDone = true;
                    currentExamDisplay = null;
                } else {
                    currentExamDisplay = createExamDisplayItem(examWrongDrillQueue[examWrongDrillIndex], true);
                }
                selectedExamOption = null;
                isExamAnswerSubmitted = false;
                examQuestionShownAt = Date.now();
                examNextUnlockAt = 0;
                examLastElapsedSec = 0;
                examLastSuspectGuess = false;
                renderCard();
                return;
            }

            if (typeof EXAM_QUIZ_POOL === 'undefined' || !Array.isArray(EXAM_QUIZ_POOL) || EXAM_QUIZ_POOL.length === 0) return;

            // 대기 중인 오답 재출제 카운트 감소
            examRetryQueue.forEach(item => {
                if (item.waitSteps > 0) item.waitSteps--;
            });

            const readyIdx = examRetryQueue.findIndex(item => item.waitSteps <= 0);
            if (readyIdx >= 0) {
                const retryItem = examRetryQueue.splice(readyIdx, 1)[0];
                recordExamAskedHistory(retryItem.quiz);
                currentExamDisplay = createExamDisplayItem(retryItem.quiz, true, '방금 틀린 문제 즉시 재도전', true);
            } else {
                // 🤖 방금 제출한 정오답까지 즉시 반영하여 다음 최적의 문제를 동적 선정!
                const picked = pickNextAdaptiveExamQuiz();
                if (!picked || !picked.quiz) return;
                recordExamAskedHistory(picked.quiz);
                examSessionSolvedCount++;
                currentExamDisplay = createExamDisplayItem(picked.quiz, false, picked.reason, picked.isShuffleOptions);
            }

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


