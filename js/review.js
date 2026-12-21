// [js/review.js] Universal Review Module (오늘의 복습)
        // ===================================================
        // 🔁 오늘의 복습 렌더링 로직 (Universal Review Module)
        // ===================================================
        let isReviewSyncing = false;
        let hasReviewSynced = false;

        function getStableQuestionKey(questionText) {
            const norm = (questionText || '').trim().replace(/\s+/g, ' ');
            let hash = 0;
            for (let i = 0; i < norm.length; i++) {
                hash = ((hash << 5) - hash) + norm.charCodeAt(i);
                hash |= 0;
            }
            return `Q_${Math.abs(hash)}`;
        }

        function pruneObsoleteExamReviewRecords(user) {
            if (typeof UniversalReviewManager === 'undefined' || typeof EXAM_QUIZ_POOL === 'undefined') return false;
            const validIds = new Set(EXAM_QUIZ_POOL.map(q => q.id));
            const validQuestions = new Set(EXAM_QUIZ_POOL.map(q => q.question));
            const records = UniversalReviewManager.loadRecords(user);
            let changed = false;

            // 1) 시험 범위 밖 구(舊) 기말고사 기록 제거 + 과거 버그(정답 후에도 nextReviewAt이 과거에 고정된 상태) 자동 복구
            Object.keys(records).forEach(key => {
                const rec = records[key];
                if (!rec) return;
                if (rec.quizType === 'EXAM') {
                    const isValid = validIds.has(rec.id) || validQuestions.has(rec.question);
                    if (!isValid) {
                        delete records[key];
                        changed = true;
                        return;
                    }
                }
                // 과거 ...quiz 스프레드 버그로 인해 정답을 맞혔는데도 nextReviewAt이 lastAttemptAt 이전으로 남아있던 항목 복구
                if (rec.isCorrect && rec.streak > 0 && rec.lastAttemptAt && rec.nextReviewAt) {
                    const lastMs = new Date(rec.lastAttemptAt).getTime();
                    const nextMs = new Date(rec.nextReviewAt).getTime();
                    if (!isNaN(lastMs) && !isNaN(nextMs) && nextMs <= lastMs) {
                        const days = UniversalReviewManager.calculateNextInterval(rec.streak, true);
                        rec.nextReviewAt = new Date(lastMs + days * 24 * 60 * 60 * 1000).toISOString();
                        changed = true;
                    }
                }
            });

            // 2) 동일 질문의 중복 키(SYNC_123 등) 정리: 정규 ID 우선, 최신 기록 유지
            const seenByQ = {};
            Object.keys(records).forEach(key => {
                const rec = records[key];
                if (!rec || !rec.question) return;
                const qKey = rec.question.trim();
                const isLegacySync = key.startsWith('SYNC_');
                if (!seenByQ[qKey]) {
                    seenByQ[qKey] = { key, isLegacySync, lastMs: new Date(rec.lastAttemptAt || 0).getTime() };
                } else {
                    const prev = seenByQ[qKey];
                    const curMs = new Date(rec.lastAttemptAt || 0).getTime();
                    const keepCurrent = (prev.isLegacySync && !isLegacySync) || (prev.isLegacySync === isLegacySync && curMs > prev.lastMs);
                    if (keepCurrent) {
                        delete records[prev.key];
                        seenByQ[qKey] = { key, isLegacySync, lastMs: curMs };
                    } else {
                        delete records[key];
                    }
                    changed = true;
                }
            });

            if (changed) {
                UniversalReviewManager.saveRecords(records, user);
            }
            return changed;
        }

        async function syncReviewHistoryFromSupabase() {
            if (isReviewSyncing || hasReviewSynced || !userNickname || typeof UniversalReviewManager === 'undefined') return;
            isReviewSyncing = true;
            try {
                // 시험 범위 밖 구(舊) 기말고사 오답 기록 및 중복/오류 데이터 정리
                pruneObsoleteExamReviewRecords(userNickname);
                // 기기 간 저금통·기말고사 적립 완료 문제 목록 동기화
                const bankSynced = await loadQuizBankFromSupabase();

                // Supabase study_logs에서 과거 퀴즈 기록 및 워크북 정복 기록 로드
                const [examLogsRes, commonLogsRes, wbDoneLogsRes] = await Promise.all([
                    supabaseClient
                        .from('study_logs')
                        .select('*')
                        .eq('creator', userNickname)
                        .eq('subject', 'EXAM_QUIZ')
                        .order('created_at', { ascending: false })
                        .limit(500),
                    supabaseClient
                        .from('study_logs')
                        .select('*')
                        .eq('creator', userNickname)
                        .in('subject', ['COMMON_QUIZ', 'REVIEW_QUIZ'])
                        .order('created_at', { ascending: false })
                        .limit(400),
                    supabaseClient
                        .from('study_logs')
                        .select('detail,created_at')
                        .eq('creator', userNickname)
                        .eq('subject', 'WORKBOOK_DONE')
                        .order('created_at', { ascending: true })
                        .limit(100)
                ]);

                let wbLogChanged = false;
                if (!wbDoneLogsRes.error && Array.isArray(wbDoneLogsRes.data) && wbDoneLogsRes.data.length > 0) {
                    const removedSet = new Set(Array.isArray(quizBankState.wbRemovedIds) ? quizBankState.wbRemovedIds : []);
                    const wbIdSet = new Set(Array.isArray(quizBankState.completedWorkbookIds) ? quizBankState.completedWorkbookIds : []);
                    if (!quizBankState.workbookCompletedDates || typeof quizBankState.workbookCompletedDates !== 'object') {
                        quizBankState.workbookCompletedDates = {};
                    }
                    wbDoneLogsRes.data.forEach(row => {
                        try {
                            const d = typeof row.detail === 'string' ? JSON.parse(row.detail) : row.detail;
                            if (d && d.topicId && !removedSet.has(d.topicId)) {
                                if (!wbIdSet.has(d.topicId)) {
                                    wbIdSet.add(d.topicId);
                                    wbLogChanged = true;
                                }
                                if (!quizBankState.workbookCompletedDates[d.topicId]) {
                                    quizBankState.workbookCompletedDates[d.topicId] = d.date || (row.created_at ? getLocalDateStr(new Date(row.created_at)) : '');
                                    wbLogChanged = true;
                                }
                            }
                        } catch (e) {}
                    });
                    if (wbLogChanged) {
                        quizBankState.completedWorkbookIds = Array.from(wbIdSet);
                        localStorage.setItem('studyQuizState_' + userNickname, JSON.stringify(quizBankState));
                    }
                }

                const error = examLogsRes.error && commonLogsRes.error ? examLogsRes.error : null;
                const combinedRows = [
                    ...(Array.isArray(examLogsRes.data) ? examLogsRes.data : []),
                    ...(Array.isArray(commonLogsRes.data) ? commonLogsRes.data : [])
                ].sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
                const data = combinedRows;

                if (!error && Array.isArray(data) && data.length > 0) {
                    const localRecords = UniversalReviewManager.loadRecords(userNickname);
                    const aggregated = {};
                    const rewardedFromLogs = new Set(Array.isArray(quizBankState.rewardedExamIds) ? quizBankState.rewardedExamIds : []);
                    let changed = !!bankSynced || wbLogChanged;

                    data.forEach(row => {
                        let detailObj = null;
                        if (row.detail) {
                            try {
                                detailObj = (typeof row.detail === 'string') ? JSON.parse(row.detail) : row.detail;
                            } catch (e) {}
                        }
                        if (!detailObj) return;

                        const question = (detailObj.question || '').trim();
                        if (!question) return;

                        // 기존 풀(COMMON_QUIZ_POOL, EXAM_QUIZ_POOL)에서 일치하는 원본 퀴즈 찾기
                        let matched = null;
                        let matchedType = null;
                        if (typeof EXAM_QUIZ_POOL !== 'undefined') {
                            matched = EXAM_QUIZ_POOL.find(q => (detailObj.questionId && q.id === detailObj.questionId) || q.question === question || question.includes(q.question.substring(0, 30)));
                            if (matched) matchedType = 'EXAM';
                        }
                        if (!matched && typeof COMMON_QUIZ_POOL !== 'undefined') {
                            matched = COMMON_QUIZ_POOL.find(q => (detailObj.questionId && q.id === detailObj.questionId) || q.question === question || question.includes(q.question.substring(0, 30)));
                            if (matched) matchedType = 'COMMON';
                        }

                        const inferredType = matchedType || detailObj.quizType || (row.subject === 'EXAM_QUIZ' ? 'EXAM' : 'COMMON');
                        // 기말고사 퀴즈인데 현재 시험 범위 풀(EXAM_QUIZ_POOL)에 없으면 제외
                        if (inferredType === 'EXAM' && !matched) return;

                        const quizId = matched ? matched.id : (detailObj.questionId || getStableQuestionKey(question));
                        const options = (matched && matched.options) ? matched.options : (detailObj.options || [detailObj.answer, detailObj.chosen].filter(Boolean));
                        const answerIdx = (matched && matched.answer !== undefined)
                            ? matched.answer
                            : (options.indexOf(detailObj.answer) >= 0 ? options.indexOf(detailObj.answer) : 0);
                        const isCorrect = !!detailObj.isCorrect;
                        const rowTimeIso = row.created_at || new Date().toISOString();

                        if (!aggregated[quizId]) {
                            aggregated[quizId] = {
                                id: quizId,
                                quizType: inferredType,
                                subject: (matched && matched.subject) ? matched.subject : (detailObj.subject || (inferredType === 'EXAM' ? '기말' : '상식')),
                                unit: (matched && matched.unit) ? matched.unit : (detailObj.unit || ''),
                                category: (matched && matched.category) ? matched.category : (detailObj.category || '기출'),
                                question: matched ? matched.question : question,
                                options: options,
                                answer: answerIdx,
                                explanation: (matched && matched.explanation) ? matched.explanation : (detailObj.explanation || ''),
                                lastChosen: detailObj.chosen || '',
                                wrongCount: 0,
                                correctCount: 0,
                                streak: 0,
                                isCorrect: isCorrect,
                                lastAttemptAt: rowTimeIso,
                                suspectGuessCount: 0,
                                elapsedSum: 0,
                                elapsedCount: 0
                            };
                        }

                        const agg = aggregated[quizId];
                        if (isCorrect) {
                            agg.correctCount++;
                            agg.streak++;
                        } else {
                            agg.wrongCount++;
                            agg.streak = 0;
                        }
                        agg.isCorrect = isCorrect;
                        agg.lastChosen = detailObj.chosen || agg.lastChosen;
                        agg.lastAttemptAt = rowTimeIso;
                        if (detailObj.suspectGuess) agg.suspectGuessCount++;
                        if (inferredType === 'EXAM' && ((detailObj.rewardedWon && detailObj.rewardedWon > 0) || (isCorrect && !detailObj.suspectGuess && row.subject === 'EXAM_QUIZ'))) {
                            rewardedFromLogs.add(quizId);
                        }
                        if (typeof detailObj.elapsedSec === 'number') {
                            agg.elapsedSum += detailObj.elapsedSec;
                            agg.elapsedCount++;
                        }
                    });

                    if (rewardedFromLogs.size > (Array.isArray(quizBankState.rewardedExamIds) ? quizBankState.rewardedExamIds.length : 0)) {
                        quizBankState.rewardedExamIds = Array.from(rewardedFromLogs);
                        localStorage.setItem('studyQuizState_' + userNickname, JSON.stringify(quizBankState));
                        changed = true;
                    }

                    // 집계 결과를 로컬 기록과 병합 (이미 로컬에 더 최신 풀이 기록이 있으면 덮어쓰지 않음!)
                    Object.values(aggregated).forEach(agg => {
                        const existing = localRecords[agg.id];
                        const existingMs = existing && existing.lastAttemptAt ? new Date(existing.lastAttemptAt).getTime() : 0;
                        const aggMs = new Date(agg.lastAttemptAt).getTime();

                        if (existing && existingMs >= aggMs) {
                            // 기존 로컬 기록이 더 최신이면 건드리지 않음 (이미 맞힌 복습 문제가 다시 살아나는 버그 차단!)
                            return;
                        }

                        const isMastered = agg.streak >= 4;
                        let nextReviewAt;
                        if (!agg.isCorrect) {
                            // 마지막 시도가 오답이면 바로 복습 대상
                            nextReviewAt = new Date(aggMs).toISOString();
                        } else {
                            const intervalDays = UniversalReviewManager.calculateNextInterval(agg.streak, true);
                            nextReviewAt = new Date(aggMs + intervalDays * 24 * 60 * 60 * 1000).toISOString();
                        }

                        localRecords[agg.id] = {
                            id: agg.id,
                            quizType: agg.quizType,
                            subject: agg.subject,
                            unit: agg.unit,
                            category: agg.category,
                            question: agg.question,
                            options: agg.options,
                            answer: agg.answer,
                            explanation: agg.explanation,
                            lastChosen: agg.lastChosen,
                            isCorrect: agg.isCorrect,
                            wrongCount: agg.wrongCount,
                            correctCount: agg.correctCount,
                            streak: agg.streak,
                            lastAttemptAt: agg.lastAttemptAt,
                            nextReviewAt: nextReviewAt,
                            isMastered: isMastered,
                            history: (existing && existing.history) ? existing.history : []
                        };
                        changed = true;
                    });

                    if (changed) {
                        UniversalReviewManager.saveRecords(localRecords, userNickname);
                    }

                    hasReviewSynced = true;
                    if (changed && currentMainTab === 'exam' && examSubMode === 'practice' && !isExamAnswerSubmitted && selectedExamOption === null) {
                        currentExamDisplay = null;
                    }
                    if (changed && typeof invalidateDailyWorkbookPlanIfFresh === 'function') {
                        invalidateDailyWorkbookPlanIfFresh();
                    }
                    if (changed && (currentMainTab === 'review' || currentMainTab === 'exam')) {
                        renderCard();
                    }
                } else {
                    hasReviewSynced = true;
                    if ((bankSynced || wbLogChanged) && typeof invalidateDailyWorkbookPlanIfFresh === 'function') {
                        invalidateDailyWorkbookPlanIfFresh();
                    }
                    if ((bankSynced || wbLogChanged) && (currentMainTab === 'review' || currentMainTab === 'exam')) {
                        renderCard();
                    }
                }
            } catch (err) {
                console.error('[syncReviewHistoryFromSupabase] error:', err);
            } finally {
                isReviewSyncing = false;
            }
        }

        let activeReviewQuiz = null;
        let reviewSessionSeenIds = new Set();

        function renderReviewQuiz(container) {
            // 과거 DB 기록 동기화 1회 자동 실행
            if (!hasReviewSynced && !isReviewSyncing) {
                syncReviewHistoryFromSupabase();
            }

            const summary = typeof UniversalReviewManager !== 'undefined'
                ? UniversalReviewManager.getReviewSummary(userNickname)
                : { dueCount: 0, totalWrongItems: 0, masteredCount: 0, subjectStats: {} };

            // 복습 대상 문제 추출 (현재 선택된 과목 필터 반영)
            const dueQuestions = typeof UniversalReviewManager !== 'undefined'
                ? UniversalReviewManager.getDueItems({ user: userNickname, subject: currentReviewSubject })
                : [];

            // 과목 필터 칩 목록 생성
            const availableSubjects = ['전체', ...Object.keys(summary.subjectStats || {})];
            const filterChipsHtml = availableSubjects.map(sub => {
                const count = (sub === '전체') ? summary.dueCount : (summary.subjectStats[sub]?.due || 0);
                const isActive = (currentReviewSubject === sub);
                return `<button type="button" class="review-filter-btn ${isActive ? 'active' : ''}" onclick="setReviewSubject('${escapeHtml(sub)}')">${escapeHtml(sub)} (${count})</button>`;
            }).join('');

            // 방금 제출한 문제는 피드백을 보여주기 위해 유지, 아니면 새 복습 문제 선택
            let quiz = isReviewAnswerSubmitted ? activeReviewQuiz : null;
            if (!quiz) {
                if (dueQuestions.length === 0) {
                    activeReviewQuiz = null;
                    container.innerHTML = `
                        <section class="review-quiz-card">
                            <div class="review-heading">🔁 오늘의 복습</div>
                            <p class="review-subtitle">에빙하우스 망각곡선 기반 맞춤 복습</p>
                            
                            <div class="review-stat-banner">
                                <div class="review-stat-item">
                                    <div class="val">${summary.dueCount}개</div>
                                    <div class="lbl">오늘 복습 대기</div>
                                </div>
                                <div class="review-stat-item">
                                    <div class="val">${summary.masteredCount}개</div>
                                    <div class="lbl">완벽 숙달 (졸업) 🎓</div>
                                </div>
                                <div class="review-stat-item">
                                    <div class="val">${summary.totalWrongItems}개</div>
                                    <div class="lbl">누적 관리 오답</div>
                                </div>
                            </div>

                            <div class="review-filters">${filterChipsHtml}</div>

                            <div class="review-empty-box">
                                <div class="icon">🎉</div>
                                <h3>오늘 복습할 문제가 없어요!</h3>
                                <p style="font-size:13px; line-height:1.6; margin:0;">
                                    ${currentReviewSubject === '전체' 
                                        ? (isExamModeActive()
                                            ? '틀렸던 모든 문제를 복습했거나 아직 복습 주기가 되지 않았어요.<br>새로운 상식 퀴즈나 기말고사 문제를 풀어보세요! ✨'
                                            : '틀렸던 모든 문제를 복습했거나 아직 복습 주기가 되지 않았어요.<br>새로운 상식 퀴즈를 풀어보세요! ✨')
                                        : `[${currentReviewSubject}] 과목의 오늘 복습 분량을 모두 완료했습니다! 👏`}
                                </p>
                            </div>
                        </section>
                    `;
                    return;
                }
                // 이번 세션에서 아직 안 본 문제를 우선 선택해 같은 문제가 반복 출제되지 않도록 처리
                const unseen = dueQuestions.filter(q => !reviewSessionSeenIds.has(q.id));
                const pickPool = unseen.length > 0 ? unseen : dueQuestions;
                if (unseen.length === 0) {
                    reviewSessionSeenIds.clear();
                }
                if (activeReviewQuiz && pickPool.some(q => q.id === activeReviewQuiz.id)) {
                    quiz = pickPool.find(q => q.id === activeReviewQuiz.id);
                } else {
                    quiz = pickPool[0];
                    activeReviewQuiz = quiz;
                }
            }

            const displayTotal = Math.max(dueQuestions.length, 1);
            const displayIdx = Math.max(0, dueQuestions.findIndex(q => q.id === quiz.id));

            const optionsHtml = (quiz.options || []).map((opt, idx) => {
                let cls = 'exam-option-btn';
                if (isReviewAnswerSubmitted && idx === quiz.answer) cls += ' correct';
                else if (isReviewAnswerSubmitted && idx === selectedReviewOption) cls += ' wrong';
                else if (!isReviewAnswerSubmitted && idx === selectedReviewOption) cls += ' selected';
                return `<button type="button" class="${cls}" onclick="selectReviewOption(${idx})" ${isReviewAnswerSubmitted ? 'disabled' : ''}><span>${idx+1}</span>${escapeHtml(opt)}</button>`;
            }).join('');

            const feedback = isReviewAnswerSubmitted ? `
                <div class="exam-feedback ${selectedReviewOption === quiz.answer ? 'correct' : 'wrong'}">
                    <strong>${selectedReviewOption === quiz.answer ? '정답입니다! 복습 주기가 늘어났어요! 👏' : '앗, 틀렸어요. 개념을 다시 짚어보세요!'}</strong>
                    <p>정답: ${escapeHtml(quiz.options[quiz.answer])}</p>
                    <p>${escapeHtml(quiz.explanation || '')}</p>
                    <button type="button" class="exam-next-btn" onclick="nextReviewQuiz()">다음 복습 문제 ▶</button>
                </div>
            ` : `
                <button type="button" class="exam-check-btn" onclick="submitReviewAnswer()" ${selectedReviewOption === null ? 'disabled' : ''}>
                    정답 확인하기
                </button>
            `;

            container.innerHTML = `
                <section class="review-quiz-card">
                    <div class="review-heading">🔁 오늘의 복습</div>
                    <p class="review-subtitle">오답 기억 및 에빙하우스 망각곡선 반복 학습</p>

                    <div class="review-stat-banner">
                        <div class="review-stat-item">
                            <div class="val">${summary.dueCount}개</div>
                            <div class="lbl">오늘 남은 복습</div>
                        </div>
                        <div class="review-stat-item">
                            <div class="val">${summary.masteredCount}개</div>
                            <div class="lbl">완벽 숙달 🎉</div>
                        </div>
                        <div class="review-stat-item">
                            <div class="val">${summary.totalWrongItems}개</div>
                            <div class="lbl">누적 관리 오답</div>
                        </div>
                    </div>

                    <div class="review-filters">${filterChipsHtml}</div>

                    <div class="exam-meta">
                        <div>
                            <span class="review-tag-origin">${quiz.quizType === 'COMMON' ? '상식' : '시험'} · ${escapeHtml(quiz.subject)}</span>
                            <span class="review-tag-streak">연속 정답: ${quiz.streak || 0}회 / 오답: ${quiz.wrongCount}회</span>
                        </div>
                        <span>${displayIdx + 1} / ${displayTotal}</span>
                    </div>

                    <div class="exam-question">${escapeHtml(quiz.question)}</div>
                    <div class="exam-options">${optionsHtml}</div>
                    ${feedback}
                    <p class="exam-note">※ 복습 문제 풀이는 정답을 맞혀도 포인트가 중복 지급되지 않고 오답 숙달도만 갱신됩니다.</p>
                </section>
            `;
        }

        function setReviewSubject(sub) {
            currentReviewSubject = sub;
            currentReviewIndex = 0;
            activeReviewQuiz = null;
            reviewSessionSeenIds.clear();
            selectedReviewOption = null;
            isReviewAnswerSubmitted = false;
            renderCard();
        }

        function selectReviewOption(idx) {
            if (isReviewAnswerSubmitted) return;
            selectedReviewOption = idx;
            renderCard();
        }

        async function submitReviewAnswer() {
            if (selectedReviewOption === null || isReviewAnswerSubmitted) return;
            const quiz = activeReviewQuiz;
            if (!quiz) return;

            isReviewAnswerSubmitted = true;
            const isCorrect = (selectedReviewOption === quiz.answer);
            reviewSessionSeenIds.add(quiz.id);

            // UniversalReviewManager에 복습 결과 갱신 (중요: 과거 nextReviewAt을 덮어쓰지 않고 새 복습 주기를 계산!)
            if (typeof UniversalReviewManager !== 'undefined') {
                UniversalReviewManager.recordAttempt({
                    id: quiz.id,
                    quizType: quiz.quizType,
                    subject: quiz.subject,
                    unit: quiz.unit,
                    category: quiz.category,
                    question: quiz.question,
                    options: quiz.options,
                    answer: quiz.answer,
                    explanation: quiz.explanation,
                    chosen: quiz.options[selectedReviewOption],
                    isCorrect: isCorrect,
                    user: userNickname || '아람'
                });
            }

            // Supabase study_logs에 복습 풀이 로그 기록
            try {
                const detail = JSON.stringify({
                    questionId: quiz.id,
                    quizType: quiz.quizType,
                    subject: quiz.subject,
                    unit: quiz.unit,
                    question: quiz.question,
                    chosen: quiz.options[selectedReviewOption],
                    answer: quiz.options[quiz.answer],
                    isCorrect: isCorrect,
                    explanation: quiz.explanation,
                    user: userNickname || '아람',
                    isReviewSession: true
                });
                await supabaseClient.from('study_logs').insert([{
                    subject: 'REVIEW_QUIZ',
                    content: `[복습/${quiz.subject}] ${quiz.question.substring(0, 50)}`,
                    detail: detail,
                    creator: userNickname || '아람'
                }]);
            } catch (e) {
                console.error("submitReviewAnswer log error:", e);
            }

            renderCard();
        }

        function nextReviewQuiz() {
            activeReviewQuiz = null;
            currentReviewIndex = 0;
            selectedReviewOption = null;
            isReviewAnswerSubmitted = false;
            renderCard();
        }

