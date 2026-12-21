// [js/quiz-common.js] Common knowledge quiz & 50-won piggy bank UI
        // ===================================================
        // 🧠 중학생 맞춤 상식 퀴즈 & 50원 저금통 뷰 로직
        // ===================================================
        function renderCommonKnowledgeQuiz(container) {
            if (!hasPickedInitialCommonQuiz && typeof COMMON_QUIZ_POOL !== 'undefined' && COMMON_QUIZ_POOL.length > 0) {
                hasPickedInitialCommonQuiz = true;
                currentQuizIndex = pickNextAdaptiveCommonQuizIndex();
            }
            const quiz = COMMON_QUIZ_POOL[currentQuizIndex % COMMON_QUIZ_POOL.length];
            const currentWon = quizBankState.currentPoints || 0;
            const progressCount = Math.floor(currentWon / 50);
            const remainingToCoupon = Math.max(0, 40 - progressCount);
            const percent = Math.min(100, Math.round((currentWon / 2000) * 100));
            const todayCount = quizBankState.todayAnswered || 0;
            const isTodayCapReached = todayCount >= 10;

            // 저금통 게이지 HTML
            const piggyBankHtml = `
                <div class="piggy-bank-container">
                    <div class="piggy-bank-header">
                        <div class="piggy-bank-title">🪙 ${(userNickname || "학생")}의 상식 저금통 (1문제 = 50원!)</div>
                        <div class="piggy-bank-badge">${currentWon.toLocaleString()}원 / 2,000원</div>
                    </div>
                    <div class="piggy-bar-bg">
                        <div class="piggy-bar-fill" style="width: ${percent}%;"></div>
                    </div>
                    <div class="piggy-bank-meta">
                        <span>오늘 적립 문제: <strong>${Math.min(10, todayCount)} / 10개</strong> ${isTodayCapReached ? '<span style="color:#10b981; font-weight:bold;">(오늘 저금 완료! 500원 달성 👏)</span>' : '(하루 최대 500원)'}</span>
                        <span style="color:#e11d48; font-weight:bold;">${remainingToCoupon > 0 ? remainingToCoupon + '문제 더 풀면 2,000원 쿠폰 지급!' : '🎉 2,000원 쿠폰 발급 완료!'}</span>
                    </div>
                </div>
            `;

            // 4지선다 옵션 버튼 HTML
            const optionsHtml = quiz.options.map((opt, idx) => {
                let btnClass = 'quiz-opt-btn';
                if (isQuizAnswerSubmitted) {
                    if (idx === quiz.answer) {
                        btnClass += ' correct';
                    } else if (selectedQuizOption === idx) {
                        btnClass += ' wrong';
                    }
                } else if (selectedQuizOption === idx) {
                    btnClass += ' selected';
                }

                return `
                    <button type="button" class="${btnClass}" onclick="selectQuizOption(${idx})" ${isQuizAnswerSubmitted ? 'disabled' : ''}>
                        <span class="quiz-opt-num">${idx + 1}</span>
                        <span class="quiz-opt-text">${escapeHtml(opt)}</span>
                    </button>
                `;
            }).join('');

            // 하단 액션 버튼 및 해설 HTML
            let actionHtml = '';
            if (!isQuizAnswerSubmitted) {
                actionHtml = `
                    <div style="margin-top:16px;">
                        <button type="button" class="quiz-submit-btn" onclick="submitQuizAnswer()" ${selectedQuizOption === null ? 'disabled' : ''}>
                            정답 확인하기 (맞히면 +50원! 🪙)
                        </button>
                    </div>
                `;
            } else {
                const isCorrect = (selectedQuizOption === quiz.answer);
                let rewardText = '';
                if (isCorrect) {
                    if (todayCount <= 10) {
                        rewardText = '🎉 딩동댕! 정답입니다! (+50원 적립 🪙)';
                    } else {
                        rewardText = '🎉 딩동댕! 정답입니다! (오늘 500원 적립 완료 ✨)';
                    }
                } else {
                    rewardText = '앗! 아쉽지만 오답이에요! 💡';
                }

                actionHtml = `
                    <div class="quiz-feedback-box ${isCorrect ? 'correct' : 'wrong'}">
                        <div class="feedback-title">${rewardText}</div>
                        <div class="feedback-desc">${escapeHtml(quiz.explanation)}</div>
                        <button type="button" class="quiz-next-btn" onclick="nextCommonQuiz()">
                            다음 문제 풀기 ▶
                        </button>
                    </div>
                `;
            }

            container.innerHTML = `
                ${piggyBankHtml}
                <div class="quiz-card">
                    <div class="quiz-card-top">
                        <span class="quiz-cat-tag">${escapeHtml(quiz.category)}</span>
                        <span class="quiz-num-tag">${commonAdaptiveReason ? `🤖 ${escapeHtml(commonAdaptiveReason)}` : `Q. 문제 ${ (currentQuizIndex % COMMON_QUIZ_POOL.length) + 1 }`}</span>
                    </div>
                    <div class="quiz-question-text">
                        ${escapeHtml(quiz.question)}
                    </div>
                    <div class="quiz-options-list">
                        ${optionsHtml}
                    </div>
                    ${actionHtml}
                </div>
            `;
        }

        function selectQuizOption(idx) {
            if (isQuizAnswerSubmitted) return;
            selectedQuizOption = idx;
            renderCard();
        }

        async function submitQuizAnswer() {
            if (selectedQuizOption === null || isQuizAnswerSubmitted) return;
            isQuizAnswerSubmitted = true;
            const quiz = COMMON_QUIZ_POOL[currentQuizIndex % COMMON_QUIZ_POOL.length];
            const isCorrect = (selectedQuizOption === quiz.answer);

            const currentTodayAnsweredBefore = quizBankState.todayAnswered || 0;
            const commonRewardedWon = (isCorrect && currentTodayAnsweredBefore < 10) ? 50 : 0;

            // 풀이 기록을 Supabase study_logs에 실시간 저장 (아빠 리포트 및 오답노트용)
            logQuizAnswerToDb(quiz, selectedQuizOption, isCorrect, commonRewardedWon);

            // 🧠 UniversalReviewManager에 오답/정답 상태 기록 (망각곡선 복습 큐에 등록)
            if (typeof UniversalReviewManager !== 'undefined') {
                UniversalReviewManager.recordAttempt({
                    id: quiz.id || `COMMON_${currentQuizIndex % COMMON_QUIZ_POOL.length}`,
                    quizType: 'COMMON',
                    subject: '상식',
                    category: quiz.category,
                    question: quiz.question,
                    options: quiz.options,
                    answer: quiz.answer,
                    explanation: quiz.explanation,
                    chosen: quiz.options[selectedQuizOption],
                    isCorrect: isCorrect,
                    user: userNickname || '아람'
                });
            }

            if (isCorrect) {
                const currentTodayAnswered = quizBankState.todayAnswered || 0;
                
                // 하루 최대 10개(=500원, 1문제=50원)까지만 포인트 적립!
                if (currentTodayAnswered < 10) {
                    quizBankState.currentPoints = (quizBankState.currentPoints || 0) + 50;
                }
                
                quizBankState.totalAnswered = (quizBankState.totalAnswered || 0) + 1;
                quizBankState.todayAnswered = currentTodayAnswered + 1;
                dailyProgress++;

                // 2000원(40개) 달성 시 2000원 쿠폰 자동 발급!
                if (quizBankState.currentPoints >= 2000) {
                    await grantQuizRewardCoupon();
                    quizBankState.currentPoints = 0; // 리셋 후 다음 2000원 저금 시작
                }

                saveStats();

                confetti({
                    particleCount: 120,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: ['#fbbf24', '#f59e0b', '#10b981', '#60a5fa']
                });
            } else {
                saveStats();
            }

            renderCard();
        }

        async function logQuizAnswerToDb(quiz, chosenOptionIdx, isCorrect, rewardedWon = 0) {
            try {
                const logDetail = JSON.stringify({
                    category: quiz.category,
                    question: quiz.question,
                    chosen: quiz.options[chosenOptionIdx],
                    answer: quiz.options[quiz.answer],
                    isCorrect: isCorrect,
                    rewardedWon: rewardedWon,
                    explanation: quiz.explanation,
                    user: userNickname || '아람'
                });

                await supabaseClient.from('study_logs').insert([{
                    subject: 'COMMON_QUIZ',
                    content: `[${quiz.category}] ${quiz.question.substring(0, 50)}...`,
                    detail: logDetail,
                    creator: userNickname || '아람'
                }]);
            } catch(e) {
                console.error("logQuizAnswerToDb error:", e);
            }
        }


        let commonRecentCategories = [];
        let commonRecentIndices = [];
        let commonAdaptiveReason = '';
        let hasPickedInitialCommonQuiz = false;

        function pickNextAdaptiveCommonQuizIndex() {
            const pool = (typeof COMMON_QUIZ_POOL !== 'undefined' && Array.isArray(COMMON_QUIZ_POOL)) ? COMMON_QUIZ_POOL : [];
            if (pool.length === 0) return 0;

            const records = (typeof UniversalReviewManager !== 'undefined')
                ? UniversalReviewManager.loadRecords(userNickname || '아람')
                : {};

            const catMap = {};
            const events = [];

            pool.forEach((q, idx) => {
                const cat = q.category || '일반상식';
                if (!catMap[cat]) {
                    catMap[cat] = {
                        cat,
                        total: 0,
                        attempted: 0,
                        correctAttempts: 0,
                        wrongAttempts: 0,
                        needReviewCount: 0,
                        unseenList: [],
                        needsReviewList: [],
                        masteredList: []
                    };
                }
                const cm = catMap[cat];
                cm.total++;

                const qId = q.id || `COMMON_${idx}`;
                const rec = records[qId];
                const tries = rec ? ((rec.correctCount || 0) + (rec.wrongCount || 0)) : 0;

                if (!rec || tries === 0) {
                    cm.unseenList.push({ q, idx });
                } else {
                    cm.attempted++;
                    cm.correctAttempts += (rec.correctCount || 0);
                    cm.wrongAttempts += (rec.wrongCount || 0);
                    const lastMs = rec.lastAttemptAt ? new Date(rec.lastAttemptAt).getTime() : 0;
                    if (lastMs > 0) events.push({ cat, idx, lastMs });

                    const needsReview = (rec.wrongCount || 0) > 0 && (!rec.isCorrect || (rec.streak || 0) < 2);
                    if (needsReview) {
                        cm.needReviewCount++;
                        cm.needsReviewList.push({ q, idx, rec });
                    } else {
                        cm.masteredList.push({ q, idx, rec });
                    }
                }
            });

            events.sort((a, b) => a.lastMs - b.lastMs);
            if (commonRecentCategories.length < 6 && events.length > 0) {
                commonRecentCategories = [...events.slice(-6).map(e => e.cat), ...commonRecentCategories].slice(-10);
                commonRecentIndices = Array.from(new Set([...events.slice(-10).map(e => e.idx), ...commonRecentIndices])).slice(-14);
            }

            const cats = Object.values(catMap);
            const avgProg = cats.length > 0
                ? cats.reduce((sum, c) => sum + (c.total > 0 ? c.attempted / c.total : 0), 0) / cats.length
                : 0;
            const recentCats = commonRecentCategories.slice(-6);
            const lastCat = recentCats.length > 0 ? recentCats[recentCats.length - 1] : null;
            const prev2Cat = recentCats.length > 1 ? recentCats[recentCats.length - 2] : null;
            const excludeIdx = new Set(commonRecentIndices.slice(-10));

            cats.forEach(c => {
                const tries = c.correctAttempts + c.wrongAttempts;
                const prog = c.total > 0 ? c.attempted / c.total : 0;
                const acc = tries > 0 ? (c.correctAttempts / tries) : null;
                const progGap = Math.max(0, avgProg - prog);
                const recentCnt = recentCats.filter(x => x === c.cat).length;

                const need = (1 - prog) * 40 + progGap * 45 + (acc !== null ? (1 - acc) * 50 : 22) + (c.needReviewCount / Math.max(1, c.total)) * 35;
                let penalty = recentCnt * 18;
                if (lastCat === c.cat) penalty += 65;
                else if (prev2Cat === c.cat) penalty += 22;

                c.score = need - penalty;
                c.accPct = acc !== null ? Math.round(acc * 100) : null;
            });

            cats.sort((a, b) => b.score - a.score);

            for (let i = 0; i < cats.length; i++) {
                const c = cats[i];
                const availWrongs = c.needsReviewList.filter(x => !excludeIdx.has(x.idx));
                const availUnseen = c.unseenList.filter(x => !excludeIdx.has(x.idx));
                const availMastered = c.masteredList.filter(x => !excludeIdx.has(x.idx));

                const wrongs = availWrongs.length > 0 ? availWrongs : c.needsReviewList;
                const unseens = availUnseen.length > 0 ? availUnseen : c.unseenList;
                const mastereds = availMastered.length > 0 ? availMastered : c.masteredList;

                if (wrongs.length > 0 && (unseens.length === 0 || commonRecentIndices.length % 3 === 2)) {
                    wrongs.sort((a, b) => (b.rec.wrongCount || 0) - (a.rec.wrongCount || 0));
                    const picked = wrongs[0];
                    commonRecentCategories.push(c.cat);
                    commonRecentIndices.push(picked.idx);
                    commonAdaptiveReason = `[${c.cat}] 취약 오답 집중 복습`;
                    return picked.idx;
                }
                if (unseens.length > 0) {
                    const picked = unseens[0];
                    commonRecentCategories.push(c.cat);
                    commonRecentIndices.push(picked.idx);
                    commonAdaptiveReason = c.accPct !== null && c.accPct < 75
                        ? `[${c.cat}] 약점 영역 보강 (정답률 ${c.accPct}%)`
                        : `[${c.cat}] 영역 균형 새 문제`;
                    return picked.idx;
                }
                if (mastereds.length > 0) {
                    mastereds.sort((a, b) => new Date(a.rec.lastAttemptAt || 0) - new Date(b.rec.lastAttemptAt || 0));
                    const picked = mastereds[0];
                    commonRecentCategories.push(c.cat);
                    commonRecentIndices.push(picked.idx);
                    commonAdaptiveReason = `[${c.cat}] 망각 방지 복습`;
                    return picked.idx;
                }
            }
            return (currentQuizIndex + 1) % pool.length;
        }

        function nextCommonQuiz() {
            currentQuizIndex = pickNextAdaptiveCommonQuizIndex();
            selectedQuizOption = null;
            isQuizAnswerSubmitted = false;
            renderCard();
        }

        // 2,000원 상식 저금통 달성 시 쿠폰 발급 함수
        async function grantQuizRewardCoupon() {
            const couponId = `REWARD_QUIZ_2000_${Date.now()}`;
            const couponData = {
                title: questConfig.quizRewardTitle || '🏪 편의점 2,000원 상품권 (또는 현금 2,000원)',
                type: 'QUIZ_20_ANSWER',
                rewardDesc: questConfig.quizRewardDesc || '상식·기말고사 퀴즈 2,000원 적립(50원×40문제) 달성 축하 보상! 🪙',
                date: getLocalDateStr(new Date()),
                status: 'PENDING',
                created_at: new Date().toISOString()
            };

            try {
                await supabaseClient
                    .from('study_words')
                    .insert([{
                        word: couponId,
                        meaning: JSON.stringify(couponData),
                        subject: 'CHILD_REWARD',
                        category: '아람',
                        example: userNickname || '아람'
                    }]);

                rewardCoupons.unshift({ id: couponId, ...couponData });

                confetti({
                    particleCount: 200,
                    spread: 100,
                    origin: { y: 0.5 },
                    colors: ['#f59e0b', '#ef4444', '#10b981', '#8b5cf6']
                });

                alert("🎉 축하합니다! 상식 저금통 2,000원 달성! 🏪 편의점 2,000원 쿠폰이 보물상자에 발급되었습니다! 💖");
            } catch(e) {
                console.error("Grant quiz coupon error:", e);
            }
        }
async function insertStudyLog(subject, content, detail) {
            await supabaseClient.from('study_logs').insert([{
                subject: subject,
                content: content,
                detail: detail,
                creator: userNickname
            }]);
        }

        async function markAsMemorizedManually() {
            if (isSubmitting) return;
            isSubmitting = true;
            await updateMemorizedState();
            await insertStudyLog(currentWord.subject || '기타', currentWord.word, '직접 완료 처리');
            finalizeTest();
            isSubmitting = false;
        }

        async function updateMemorizedState() {
            const newUsers = currentWord.memorized_users ? [...currentWord.memorized_users] : [];
            if (!newUsers.includes(userNickname)) {
                newUsers.push(userNickname);
            }

            const { error } = await supabaseClient
                .from('study_words')
                .update({ memorized_users: newUsers })
                .eq('id', currentWord.id);
                
            if (error) {
                console.error("DB 업데이트 에러:", error);
                alert("서버 저장 중 오류가 발생했어요. 다시 시도해주세요! 😥");
                return false;
            }
            return true;
        }

        function finalizeTest() {
            comboCount++;
            dailyProgress++;
            saveStats();

            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#ffc3a0', '#ffafbd', '#84fab0', '#8fd3f4', '#f6d365']
            });
            
            const memorizedWord = currentWord;
            words = words.filter(w => w.id !== currentWord.id);
            memorizedWords.push(memorizedWord);
            isTestMode = false;
            isIrregularTestMode = false;
            isMathAiMode = false;
            mathAiResult = null;
            setupSubjects();
            loadMyHistory();
        }

        function toggleMeaning() {
            meaningVisible = !meaningVisible
            renderCard()
        }
        
        function toggleTestMode() {
            isTestMode = true
            renderCard()
        }

        function toggleIrregularTestMode() {
            isIrregularTestMode = true
            renderCard()
        }
        
        function cancelTest() {
            isTestMode = false
            isIrregularTestMode = false
            isMathAiMode = false
            renderCard()
        }
        
        async function checkTest() {
            if (isSubmitting) return;
            const inputVal = document.getElementById('test-input').value.trim();
            if (inputVal.toLowerCase() === cleanWord(currentWord.word).toLowerCase()) {
                isSubmitting = true;
                const success = await updateMemorizedState();
                if(!success) { isSubmitting = false; return; }

                await insertStudyLog(currentWord.subject || '영어', cleanWord(currentWord.word), '스펠링 테스트 완료');
                finalizeTest();
                isSubmitting = false;
            } else {
                // Combo Breaks
                comboCount = 0;
                saveStats();

                alert("앗, 틀렸어요! 다시 한 번 시도해볼까요? 😉");
                const inputEl = document.getElementById('test-input');
                inputEl.value = '';
                inputEl.focus();
            }
        }

        async function checkIrregularTest() {
            if (isSubmitting) return;
            const inputVal = document.getElementById('irregular-test-input').value.trim();
            
            // 공백, 쉼표, 하이픈 등 기호 무시하고 소문자로 알파벳만 비교 (또는 한글도 포함)
            const normalizedInput = inputVal.toLowerCase().replace(/[\s\-\,\.]/g, '');
            const normalizedTarget = currentWord.irregular.toLowerCase().replace(/[\s\-\,\.]/g, '');

            if (normalizedInput === normalizedTarget) {
                isSubmitting = true;
                const success = await updateMemorizedState();
                if(!success) { isSubmitting = false; return; }

                await insertStudyLog(currentWord.subject || '영어', cleanWord(currentWord.word), '불규칙 변화 테스트 완료');
                finalizeTest();
                isSubmitting = false;
            } else {
                comboCount = 0;
                saveStats();

                alert("앗, 틀렸어요! 불규칙 형태를 다시 한 번 확인해볼까요? 😉");
                const inputEl = document.getElementById('irregular-test-input');
                inputEl.value = '';
                inputEl.focus();
            }
        }

        function startQuiz() {
            if (memorizedWords.length < 4) {
                alert("앗! 퀴즈를 풀려면 최소 4개의 단어를 암기해야 해요! (현재 암기완료: " + memorizedWords.length + "개)");
                return;
            }
            isQuizMode = true;
            
            // Pick 1 target from memorizedWords
            const targetIndex = Math.floor(Math.random() * memorizedWords.length);
            quizTargetWord = memorizedWords[targetIndex];
            
            // Pick 3 distractors
            let allAvailable = [...words, ...memorizedWords].filter(w => w.id !== quizTargetWord.id);
            allAvailable.sort(() => 0.5 - Math.random());
            
            const targetClean = cleanWord(quizTargetWord.word).toLowerCase();
            let uniqueDistractors = [];
            let seenCleanWords = new Set([targetClean]);
            
            for (let w of allAvailable) {
                const wClean = cleanWord(w.word).toLowerCase();
                if (!seenCleanWords.has(wClean)) {
                    uniqueDistractors.push(w);
                    seenCleanWords.add(wClean);
                    if (uniqueDistractors.length === 3) break;
                }
            }
            if (uniqueDistractors.length < 3) {
                uniqueDistractors = allAvailable.slice(0, 3);
            }
            
            quizOptions = [quizTargetWord, ...uniqueDistractors];
            quizOptions.sort(() => 0.5 - Math.random());
            
            renderCard();
        }

        async function submitQuiz(selectedWord) {
            if (isSubmitting) return;
            if (selectedWord === quizTargetWord.word) {
                isSubmitting = true;
                confetti({
                    particleCount: 100,
                    spread: 60,
                    origin: { y: 0.6 }
                });
                await insertStudyLog(quizTargetWord.subject || '복습', quizTargetWord.word, '복습 퀴즈 정답');
                alert("정답이에요! 🎉 멋져요!");
                setTimeout(() => {
                    isSubmitting = false;
                    startQuiz();
                }, 500);
            } else {
                alert(`앗, 틀렸어요! 😥 정답은 '${quizTargetWord.word}' 였어요.`);
            }
        }

        function cancelQuiz() {
            isQuizMode = false;
            renderCard();
        }

        function pickNextWord() {
            if (subjects.length === 0) return

            const subj = subjects[currentSubjectIndex]
            currentSubjectIndex++
            if (currentSubjectIndex >= subjects.length) {
                currentSubjectIndex = 0
            }

            const list = wordsBySubject[subj]
            const randomIndex = Math.floor(Math.random() * list.length)
            currentWord = list[randomIndex]
        }

        async function startMathAiMode() {
            isMathAiMode = true;
            isMathLoading = true;
            mathAiResult = null;
            renderCard();

            try {
                const response = await fetch('/api/math', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ word: currentWord.word })
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`상태 코드: ${response.status}, 내용: ${errorText}`);
                }

                mathAiResult = await response.json();
            } catch (err) {
                console.error(err);
                alert("AI 문제 생성에 실패했습니다.\n사유: " + err.message);
                isMathAiMode = false;
            } finally {
                isMathLoading = false;
                renderCard();
            }
        }

        async function finishMathAi() {
            if (isSubmitting) return;
            isSubmitting = true;
            const success = await updateMemorizedState();
            if(!success) { isSubmitting = false; return; }
            
            await insertStudyLog(currentWord.subject || '수학', cleanWord(currentWord.word), 'AI 맞춤 수학 문제 풀이 완료');
            finalizeTest();
            isSubmitting = false;
        }

        function nextWord() {
            meaningVisible = false
            isMathAiMode = false
            pickNextWord()
            renderCard()
        }

        function speakWord(text) {
            text = cleanWord(text);
            if ('speechSynthesis' in window) {
                // 기존 재생중인 음성 취소
                window.speechSynthesis.cancel();
                
                // 한글 제거 (영어 발음 기호나 기타 텍스트만 남김)
                const englishOnly = text.replace(/[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/g, '').trim();
                
                if (!englishOnly) return;
                
                const utterance = new SpeechSynthesisUtterance(englishOnly);
                
                // 중학생 학습용 추천 목소리 적용 (자동)
                const voices = window.speechSynthesis.getVoices();
                const recommendedVoices = ['Google US English', 'Samantha', 'Microsoft Zira - English (United States)', 'Microsoft Zira', 'Alex'];
                
                const bestVoice = voices.find(v => recommendedVoices.includes(v.name));
                if (bestVoice) {
                    utterance.voice = bestVoice;
                } else {
                    // 추천 목소리가 없으면 기본 영어 목소리
                    const fallbackVoice = voices.find(v => v.lang.startsWith('en') && v.default) || voices.find(v => v.lang.startsWith('en'));
                    if (fallbackVoice) {
                        utterance.voice = fallbackVoice;
                    } else {
                        utterance.lang = 'en-US';
                    }
                }

                utterance.rate = 0.85;    // 약간 천천히 (아이들이 듣기 편하게)
                utterance.pitch = 1.1;    // 살짝 높은 톤으로 밝게
                
                window.speechSynthesis.speak(utterance);
            } else {
                alert("앗! 지금 사용 중인 브라우저에서는 발음 듣기가 안 돼요. 😥 (크롬/사파리를 추천해요)");
            }
        }

        async function loadMyHistory() {
            if (!userNickname) return;
            
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() - 6);
            targetDate.setHours(0, 0, 0, 0);
            const targetIso = targetDate.toISOString();

            const { data, error } = await supabaseClient
                .from('study_logs')
                .select('*')
                .eq('creator', userNickname)
                .gte('created_at', targetIso)
                .order('created_at', { ascending: false });

            if (error) {
                console.error("DB 로드 에러:", error);
                return;
            }

            // DAILY_HABIT, CHILD_REWARD, APP_ACCESS 기록은 단어 암기/공부 그래프에 포함되지 않도록 필터링
            const wordLogs = (data || []).filter(log => log.subject !== 'DAILY_HABIT' && log.subject !== 'CHILD_REWARD' && log.subject !== 'APP_ACCESS');
            renderHistory(wordLogs);
        }

        function renderHistory(logs) {
            const container = document.getElementById('history-container');
            if (!container) return;
            
            if (logs.length === 0) {
                container.innerHTML = `
                    <div class="history-title">📈 나의 일주일 공부 기록</div>
                    <div style="text-align:center; color:#636e72; font-size:14px; padding: 20px 0; font-family:'Jua', sans-serif;">아직 최근 기록이 없어요. 오늘도 파이팅! 💖</div>
                `;
                container.classList.remove('hidden');
                return;
            }

            // Aggregate by date
            const countsByDate = {};
            // Initialize last 7 days to maintain order
            for(let i=6; i>=0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const dateStr = `${d.getMonth()+1}/${d.getDate()}`;
                countsByDate[dateStr] = { total: 0 };
            }

            logs.forEach(log => {
                const d = new Date(log.created_at);
                const dateStr = `${d.getMonth()+1}/${d.getDate()}`;
                if (countsByDate[dateStr]) {
                    countsByDate[dateStr].total++;
                }
            });

            let html = `<div class="history-title">📈 나의 일주일 공부 기록</div>`;
            html += `<div style="display:flex; flex-direction:column; gap:4px; margin-top: 15px;">`;

            // Max value for bar chart scaling (minimum 10)
            const maxTotal = Math.max(10, ...Object.values(countsByDate).map(c => c.total));

            Object.keys(countsByDate).reverse().forEach((dateStr, index) => {
                const count = countsByDate[dateStr];
                const barWidth = Math.min((count.total / maxTotal) * 100, 100);
                const isToday = index === 0;
                
                html += `
                    <div class="history-chart-row">
                        <div class="history-chart-date" style="${isToday ? 'color:#ff758c;' : ''}">${dateStr}</div>
                        <div class="history-chart-bar-bg">
                            <div class="history-chart-bar-fill" style="width: ${barWidth}%; ${isToday ? 'background: linear-gradient(90deg, #84fab0 0%, #8fd3f4 100%);' : ''}"></div>
                        </div>
                        <div class="history-chart-count" style="${isToday ? 'color:#ff758c;' : ''}">${count.total}개</div>
                    </div>
                `;
            });
            html += `</div>`;
            
            container.innerHTML = html;
            container.classList.remove('hidden');
        }

