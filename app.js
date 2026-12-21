const supabaseUrl = 'https://clzrbyplzjdrrscctcsl.supabase.co'
        const supabaseKey = 'sb_publishable_SqGXeBJseIB_4hjHB6GZ8g_rF_tv11k'

        const supabaseClient = window.supabase.createClient(
            supabaseUrl,
            supabaseKey
        )

        let words = []
        let currentWord = null

        function cleanWord(str) {
            return str ? str.replace(/_\d+$/, '') : '';
        }
        let meaningVisible = false
        let isTestMode = false

        // Multiple choice state & helpers
        let currentMc = null;
        let mcWrongClicked = false;

        function parseMultipleChoice(example) {
            if (!example) return null;
            
            // Check if there are choices like A. B. C. D. or A) B) C) D)
            if (!/([A-E]|[1-5])[\.\)]/i.test(example)) return null;

            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = example;
            
            let htmlContent = tempDiv.innerHTML
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/<\/p>/gi, '\n')
                .replace(/<p[^>]*>/gi, '');
                
            tempDiv.innerHTML = htmlContent;
            let plainText = tempDiv.textContent || tempDiv.innerText || '';
            
            let lines = plainText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
            
            let question = '';
            let options = [];
            let correctIndex = -1;
            
            for (let i = 0; i < lines.length; i++) {
                let line = lines[i];
                let match = line.match(/^([A-E]|[1-5])[\.\)]\s*(.*)$/i);
                if (match) {
                    let label = match[1];
                    let text = match[2];
                    let isCorrect = false;
                    
                    if (text.includes('(정답') || text.includes('정답!') || text.includes('정답')) {
                        isCorrect = true;
                        text = text.replace(/\(정답.*?\)/g, '').replace(/정답.*/g, '').trim();
                        text = text.replace(/[\(\)\!\s]+$/, '').trim();
                    }
                    
                    options.push({
                        label: label.toUpperCase(),
                        text: text,
                        isCorrect: isCorrect
                    });
                    
                    if (isCorrect) {
                        correctIndex = options.length - 1;
                    }
                } else {
                    if (question) {
                        question += '<br>' + line;
                    } else {
                        question = line;
                    }
                }
            }
            
            if (options.length > 0) {
                // If correct option is not explicitly marked with "(정답)", check if option matches currentWord.word
                if (correctIndex === -1 && typeof currentWord !== 'undefined' && currentWord) {
                    const cleanTarget = cleanWord(currentWord.word).toLowerCase();
                    for (let i = 0; i < options.length; i++) {
                        if (options[i].text.toLowerCase() === cleanTarget) {
                            options[i].isCorrect = true;
                            correctIndex = i;
                            break;
                        }
                    }
                }
                
                return {
                    question: question,
                    options: options,
                    correctIndex: correctIndex
                };
            }
            
            return null;
        }

        function renderMultipleChoice(example) {
            const mc = parseMultipleChoice(example);
            if (!mc) {
                return example || '';
            }
            
            currentMc = mc;
            mcWrongClicked = false;
            
            return `
                <div class="mc-container">
                    <div class="mc-question">${mc.question}</div>
                    <div class="mc-options">
                        ${mc.options.map((opt, idx) => `
                            <button class="mc-option-btn" id="mc-opt-${idx}" onclick="selectMcOption(${idx})">
                                <span class="mc-label">${opt.label}</span>
                                <span class="mc-text">${opt.text}</span>
                            </button>
                        `).join('')}
                    </div>
                    <div class="mc-feedback hidden" id="mc-feedback"></div>
                </div>
            `;
        }

        async function selectMcOption(idx) {
            if (!currentMc || isSubmitting) return;
            
            const feedbackEl = document.getElementById('mc-feedback');
            const clickedBtn = document.getElementById(`mc-opt-${idx}`);
            const option = currentMc.options[idx];
            
            if (option.isCorrect) {
                isSubmitting = true;
                
                // Mark correct option
                clickedBtn.classList.add('mc-correct');
                feedbackEl.innerHTML = "정답이에요! 🎉";
                feedbackEl.className = "mc-feedback success";
                feedbackEl.classList.remove('hidden');
                
                // Disable all options
                currentMc.options.forEach((_, i) => {
                    const btn = document.getElementById(`mc-opt-${i}`);
                    if (btn) btn.disabled = true;
                });
                
                // If they got it right on the first try, increase combo
                if (!mcWrongClicked) {
                    comboCount++;
                } else {
                    comboCount = 0;
                }
                
                dailyProgress++;
                saveStats();
                
                // Trigger confetti
                confetti({
                    particleCount: 150,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: ['#ffc3a0', '#ffafbd', '#84fab0', '#8fd3f4', '#f6d365']
                });
                
                // Speak the word automatically
                speakWord(currentWord.word);
                
                // Automatically show the meaning in DOM
                const meaningEl = document.querySelector('.meaning');
                if (meaningEl) {
                    meaningEl.classList.remove('hidden');
                }
                meaningVisible = true;

                // Reveal the hidden word if it was a multiple choice question
                const secretWordEl = document.getElementById('secret-word-display');
                if (secretWordEl) {
                    secretWordEl.innerText = cleanWord(currentWord.word);
                    secretWordEl.style = '';
                }
                const secretSpeakerEl = document.getElementById('secret-speaker-icon');
                if (secretSpeakerEl) {
                    secretSpeakerEl.classList.remove('hidden');
                }
                
                await updateMemorizedState();
                await insertStudyLog(currentWord.subject || '영어', cleanWord(currentWord.word), '객관식 퀴즈 정답 완료');
                
                setTimeout(() => {
                    const memorizedWord = currentWord;
                    words = words.filter(w => w.id !== currentWord.id);
                    memorizedWords.push(memorizedWord);
                    
                    isSubmitting = false;
                    mcWrongClicked = false;
                    meaningVisible = false;
                    
                    setupSubjects();
                    loadMyHistory();
                }, 1800);
                
            } else {
                // Mark incorrect option
                clickedBtn.classList.add('mc-incorrect');
                clickedBtn.disabled = true;
                
                mcWrongClicked = true;
                comboCount = 0;
                saveStats();
                
                feedbackEl.innerHTML = "앗, 틀렸어요! 다른 답을 골라보세요! 😉";
                feedbackEl.className = "mc-feedback fail";
                feedbackEl.classList.remove('hidden');
            }
        }
        let isIrregularTestMode = false
        
        let wordsBySubject = {}
        let subjects = []
        let currentSubjectIndex = 0

        let memorizedWords = []
        let isQuizMode = false
        let quizOptions = []
        let quizTargetWord = null
        let userNickname = ''
        let geminiApiKey = ''
        
        let isMathAiMode = false;
        let mathAiResult = null;
        let isMathLoading = false;
        let isSubmitting = false;

        // Reward System State
        let comboCount = 0;
        const dailyGoal = 5;
        let dailyProgress = 0;

        function initStats() {
            const todayStr = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
            userNickname = localStorage.getItem('study_currentUser') || '';
            
            // 기존 '우리딸' 계정명을 '아람'으로 마이그레이션
            if (userNickname === '우리딸') {
                userNickname = '아람';
                localStorage.setItem('study_currentUser', '아람');
            }

            if (!userNickname) {
                showNameModal();
            } else {
                loadStats();
                updateHeader(todayStr);
                updateStatsUI();
                if (userNickname === '아빠' || userNickname === '희진부모') {
                    switchMainTab('life');
                } else if (userNickname === '희진') {
                    switchMainTab('study');
                } else if (userNickname === '아람' || userNickname === '친구') {
                    switchMainTab(isCommonQuizPausedForExam() ? 'exam' : 'study');
                }
                loadMyHistory();
                loadHabitRecords();
                syncReviewHistoryFromSupabase();
                recordStudentAccess('visit');
            }
        }

        function loadStats() {
            // 과거 버전 데이터(studyStats, geminiApiKey) 정리 및 마이그레이션
            const oldDataStr = localStorage.getItem('studyStats');
            if (oldDataStr) {
                try {
                    const oldData = JSON.parse(oldDataStr);
                    // 기존 닉네임과 새 로그인 계정이 연관성이 있으면 데이터 복원
                    if (oldData.nickname && (
                        (userNickname === '아빠' && oldData.nickname.includes('아빠')) ||
                        (userNickname === '아람' && (oldData.nickname.includes('딸') || oldData.nickname.includes('아람'))) ||
                        (userNickname === '친구' && oldData.nickname.includes('친구'))
                    )) {
                        localStorage.setItem('studyStats_' + userNickname, oldDataStr);
                    }
                } catch(e) {}
                // 마이그레이션 후 과거 데이터는 깔끔하게 삭제
                localStorage.removeItem('studyStats');
            }
            // 이제 필요 없는 API 키도 깔끔하게 삭제
            localStorage.removeItem('geminiApiKey');

            const savedData = JSON.parse(localStorage.getItem('studyStats_' + userNickname)) || {};
            if (savedData.date !== new Date().toLocaleDateString()) {
                dailyProgress = 0;
                comboCount = 0;
            } else {
                dailyProgress = savedData.progress || 0;
                comboCount = savedData.combo || 0;
            }

            // 상식·기말 퀴즈 저금통 데이터 로드
            const savedQuizState = JSON.parse(localStorage.getItem('studyQuizState_' + userNickname)) || {};
            const todayStr = getLocalDateStr(new Date());
            quizBankState.totalAnswered = savedQuizState.totalAnswered || 0;
            quizBankState.currentPoints = savedQuizState.currentPoints || 0;
            quizBankState.rewardedExamIds = Array.isArray(savedQuizState.rewardedExamIds) ? savedQuizState.rewardedExamIds : [];
            quizBankState.completedWorkbookIds = Array.isArray(savedQuizState.completedWorkbookIds) ? savedQuizState.completedWorkbookIds : [];
            quizBankState.workbookCompletedDates = (savedQuizState.workbookCompletedDates && typeof savedQuizState.workbookCompletedDates === 'object') ? savedQuizState.workbookCompletedDates : {};
            quizBankState.workbookDailyPlans = (savedQuizState.workbookDailyPlans && typeof savedQuizState.workbookDailyPlans === 'object') ? savedQuizState.workbookDailyPlans : {};
            quizBankState.wbRemovedIds = Array.isArray(savedQuizState.wbRemovedIds) ? savedQuizState.wbRemovedIds : [];
            if (savedQuizState.todayDate === todayStr) {
                quizBankState.todayAnswered = savedQuizState.todayAnswered || 0;
            } else {
                quizBankState.todayAnswered = 0;
                quizBankState.todayDate = todayStr;
            }
        }

        function showNameModal() {
            const overlay = document.getElementById('name-modal-overlay');
            if (overlay) {
                overlay.classList.remove('hidden');
                const input = document.getElementById('nickname-input');
                if (input) {
                    input.value = '';
                    input.focus();
                }
            } else {
                const modalHtml = `
                    <div class="modal-overlay" id="name-modal-overlay">
                        <div class="name-modal">
                            <h2>비밀번호를 입력해주세요 🔒</h2>
                            <input type="password" id="nickname-input" class="name-input" placeholder="비밀번호 4자리" onkeypress="if(event.key === 'Enter') saveNickname()">
                            <button class="name-btn" onclick="saveNickname()">로그인 💖</button>
                        </div>
                    </div>
                `;
                document.body.insertAdjacentHTML('beforeend', modalHtml);
                const input = document.getElementById('nickname-input');
                if (input) input.focus();
            }
        }

        function saveNickname() {
            const input = document.getElementById('nickname-input').value.trim();
            if(!input) return;
            
            if (input === '4321') {
                userNickname = '아빠';
            } else if (input === '1210') {
                userNickname = '아람';
            } else if (input === '1100') {
                userNickname = '친구';
            } else if (input === '1111') {
                userNickname = '희진';
            } else if (input === '0000') {
                userNickname = '희진부모';
            } else {
                alert('비밀번호가 틀렸습니다! 다시 입력해주세요. 😊');
                document.getElementById('nickname-input').value = '';
                return;
            }
            
            localStorage.setItem('study_currentUser', userNickname);
            // 계정 전환/재로그인 시 이전 세션 캐시 및 동기화 플래그 초기화
            hasReviewSynced = false;
            isReviewSyncing = false;
            hasLoadedStudentAccess = false;
            studentAccessMap = {};
            currentExamDisplay = null;
            examRetryQueue = [];
            examRecentSubjects = [];
            examRecentQuestionIds = [];
            examSessionSolvedCount = 0;
            commonRecentCategories = [];
            commonRecentIndices = [];
            commonAdaptiveReason = '';
            hasPickedInitialCommonQuiz = false;
            loadStats();

            const overlay = document.getElementById('name-modal-overlay');
            if (overlay) overlay.classList.add('hidden');
            
            const todayStr = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
            updateHeader(todayStr);
            updateStatsUI();
            if (userNickname === '아빠' || userNickname === '희진부모') {
                switchMainTab('life');
            } else if (userNickname === '희진') {
                switchMainTab('study');
            } else if (userNickname === '아람' || userNickname === '친구') {
                switchMainTab(isCommonQuizPausedForExam() ? 'exam' : 'study');
            }
            loadMyHistory();
            loadWords();
            loadHabitRecords();
            syncReviewHistoryFromSupabase();
            recordStudentAccess('login');
        }

        function logout() {
            localStorage.removeItem('study_currentUser');
            location.reload();
        }

        function scrollToHabit() {
            switchMainTab('life');
            const el = document.getElementById('habit-container');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        const EXAM_MODE_ACTIVE_UNTIL = '2026-12-16'; // 기말고사 종료일 이후 기말고사 대비 탭 자동 숨김 (다음 시험 기간에 날짜 갱신)
        const COMMON_QUIZ_PAUSE_UNTIL = '2026-12-16'; // 기말고사 종료일까지 같은 학교 학생(아람·친구) 상식 퀴즈 일시 중지 (12/17 자동 재개)

        function isExamEligibleStudent() {
            return userNickname === '아람' || userNickname === '친구' || userNickname === '희진';
        }

        function isExamModeActive() {
            const todayStr = getLocalDateStr(new Date());
            return todayStr <= EXAM_MODE_ACTIVE_UNTIL;
        }

        function isExamTabVisible() {
            return isExamEligibleStudent() && isExamModeActive();
        }

        // 📡 학생 계정(아람·희진·친구) 로그인 및 앱 접속 시각 자동 기록
        async function recordStudentAccess(trigger = 'visit') {
            if (!isExamEligibleStudent()) return;
            try {
                const storageKey = 'study_lastAccessLog_' + userNickname;
                const now = Date.now();
                const lastTs = Number(localStorage.getItem(storageKey) || 0);
                // 일반 앱 재접속(visit)은 10분 이내 중복 저장 방지, 비밀번호 로그인(login)은 즉시 기록
                if (trigger !== 'login' && lastTs && (now - lastTs) < 10 * 60 * 1000) {
                    return;
                }
                localStorage.setItem(storageKey, String(now));
                const deviceType = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') ? '모바일' : 'PC';
                await supabaseClient.from('study_logs').insert([{
                    subject: 'APP_ACCESS',
                    content: trigger === 'login' ? `로그인 접속 (${deviceType})` : `앱 접속 (${deviceType})`,
                    detail: JSON.stringify({ trigger, device: deviceType }),
                    creator: userNickname
                }]);
            } catch (e) {
                console.error('recordStudentAccess error:', e);
            }
        }

        function isExamRewardEnabled() {
            return userNickname === '아람'; // 50원 용돈 저금통 & 쿠폰은 아람 계정 전용
        }

        function isCommonQuizPausedForExam() {
            // 기말 집중 기간(12/16까지) 상식 퀴즈 일시 중지는 아람·친구 계정만 적용 (희진이는 상식 퀴즈 유지)
            if (!isExamModeActive()) return false;
            if (userNickname !== '아람' && userNickname !== '친구') return false;
            const todayStr = getLocalDateStr(new Date());
            return todayStr <= COMMON_QUIZ_PAUSE_UNTIL;
        }

        function switchMainTab(tab) {
            // 시험 기간 종료 후 또는 학생 계정(아람, 친구, 희진) 외 계정(아빠, 희진부모 등)은 기말고사 탭 접근 불가
            if (tab === 'exam' && !isExamTabVisible()) {
                tab = 'study';
            }
            // 친구·희진 계정은 아람이 사생활 보호를 위해 생활·출결·과제 코칭 탭 접근 완전 차단
            if (tab === 'life' && (userNickname === '친구' || userNickname === '희진')) {
                tab = (userNickname === '친구' && isCommonQuizPausedForExam()) ? 'exam' : 'study';
            }
            // 기말고사 종료일(12/16)까지 아람·친구 계정 상식 퀴즈 일시 중지 → 기말고사 대비로 자동 이동
            if (tab === 'study' && isCommonQuizPausedForExam()) {
                tab = 'exam';
            }

            if (tab !== 'exam' && typeof stopExamTimer === 'function') {
                stopExamTimer();
            }

            currentMainTab = tab;
            const btnStudy = document.getElementById('nav-btn-study');
            const btnLife = document.getElementById('nav-btn-life');
            const btnExam = document.getElementById('nav-btn-exam');
            const btnReview = document.getElementById('nav-btn-review');
            const mainModeNav = document.querySelector('.main-mode-nav');
            const statsBar = document.getElementById('stats-bar');
            const cardWrapper = document.getElementById('card-wrapper');
            const lastUpdated = document.getElementById('last-updated');
            const habitContainer = document.getElementById('habit-container');
            const historyContainer = document.getElementById('history-container');

            // 기말고사 대비 탭 버튼은 시험 기간 중 학생 계정('아람', '친구', '희진')에서만 노출
            if (btnExam) {
                btnExam.style.display = isExamTabVisible() ? '' : 'none';
            }
            // 기말 집중 기간(12/16까지) 아람·친구 계정에서는 상식 퀴즈 탭 숨김 (12/17 자동 복구)
            if (btnStudy) {
                btnStudy.style.display = isCommonQuizPausedForExam() ? 'none' : '';
            }

            // 아빠 및 희진부모 계정일 때는 상단 모드 전환 탭을 숨기고 코칭/리포트 화면만 표시
            if (userNickname === '아빠' || userNickname === '희진부모') {
                if (mainModeNav) mainModeNav.style.display = 'none';
                if (statsBar) statsBar.style.display = 'none';
                if (cardWrapper) cardWrapper.style.display = 'none';
                if (lastUpdated) lastUpdated.style.display = 'none';
                if (historyContainer) historyContainer.style.display = 'none';
                if (habitContainer) {
                    habitContainer.style.display = 'block';
                    habitContainer.classList.remove('hidden');
                }
                return;
            } else if (userNickname === '희진') {
                // 희진(학생) 계정: 상식 + 오늘의 복습 (+ 시험 기간 중 기말고사 대비) 제공, 아람이 생활코칭 탭만 숨김
                if (mainModeNav) mainModeNav.style.display = '';
                if (btnLife) btnLife.style.display = 'none';
                if (btnExam) btnExam.style.display = isExamTabVisible() ? '' : 'none';
            } else if (userNickname === '친구') {
                // 친구(같은 학교 학생) 계정: 상식 + 오늘의 복습 (+ 시험 기간 중 기말고사 대비) 제공, 아람이 생활·출결 탭 완전 숨김
                if (mainModeNav) mainModeNav.style.display = '';
                if (btnLife) btnLife.style.display = 'none';
                if (btnExam) btnExam.style.display = isExamTabVisible() ? '' : 'none';
            } else {
                if (mainModeNav) mainModeNav.style.display = '';
                if (btnLife) btnLife.style.display = '';
            }

            if (tab === 'study') {
                if (btnStudy) btnStudy.classList.add('active');
                if (btnLife) btnLife.classList.remove('active');
                if (btnExam) btnExam.classList.remove('active');
                if (btnReview) btnReview.classList.remove('active');
                if (statsBar) statsBar.style.display = '';
                if (cardWrapper) cardWrapper.style.display = '';
                if (lastUpdated) lastUpdated.style.display = '';
                if (historyContainer) historyContainer.style.display = '';
                if (habitContainer) habitContainer.style.display = 'none';
                renderCard();
            } else if (tab === 'exam') {
                if (btnStudy) btnStudy.classList.remove('active');
                if (btnLife) btnLife.classList.remove('active');
                if (btnExam) btnExam.classList.add('active');
                if (btnReview) btnReview.classList.remove('active');
                if (statsBar) statsBar.style.display = 'none';
                if (cardWrapper) cardWrapper.style.display = '';
                if (lastUpdated) lastUpdated.style.display = 'none';
                if (historyContainer) historyContainer.style.display = 'none';
                if (habitContainer) habitContainer.style.display = 'none';
                renderCard();
            } else if (tab === 'review') {
                if (btnStudy) btnStudy.classList.remove('active');
                if (btnLife) btnLife.classList.remove('active');
                if (btnExam) btnExam.classList.remove('active');
                if (btnReview) btnReview.classList.add('active');
                if (statsBar) statsBar.style.display = 'none';
                if (cardWrapper) cardWrapper.style.display = '';
                if (lastUpdated) lastUpdated.style.display = 'none';
                if (historyContainer) historyContainer.style.display = 'none';
                if (habitContainer) habitContainer.style.display = 'none';
                renderCard();
            } else {
                if (btnStudy) btnStudy.classList.remove('active');
                if (btnLife) btnLife.classList.add('active');
                if (btnExam) btnExam.classList.remove('active');
                if (btnReview) btnReview.classList.remove('active');
                if (statsBar) statsBar.style.display = 'none';
                if (cardWrapper) cardWrapper.style.display = 'none';
                if (lastUpdated) lastUpdated.style.display = 'none';
                if (historyContainer) historyContainer.style.display = 'none';
                if (habitContainer) {
                    habitContainer.style.display = 'block';
                    habitContainer.classList.remove('hidden');
                }
            }
        }

        function updateHeader(dateStr) {
            let habitNavBtn = '';
            if (userNickname === '아빠') {
                habitNavBtn = `<button onclick="scrollToHabit()" style="background:linear-gradient(135deg, #ff758c 0%, #ff7eb3 100%); border:none; color:white; padding:4px 12px; border-radius:12px; font-size:13px; font-weight:bold; margin-left:6px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.15); font-family:'Jua', sans-serif;">📋 출석·공부 체크</button>`;
                document.getElementById('date-stats-text').innerText = `${dateStr} | 아빠 관리자 모드`;
            } else if (userNickname === '희진부모') {
                habitNavBtn = `<button onclick="scrollToHabit()" style="background:linear-gradient(135deg, #6366f1 0%, #a855f7 100%); border:none; color:white; padding:4px 12px; border-radius:12px; font-size:13px; font-weight:bold; margin-left:6px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.15); font-family:'Jua', sans-serif;">📊 희진이 퀴즈 리포트</button>`;
                document.getElementById('date-stats-text').innerText = `${dateStr} | 희진이 학부모 모드`;
            } else if (userNickname === '희진') {
                habitNavBtn = '';
                document.getElementById('date-stats-text').innerText = isExamModeActive()
                    ? `${dateStr} | 희진이 퀴즈 & 기말 대비 모드 📚`
                    : `${dateStr} | 희진이 상식 퀴즈 & 복습 모드 ✨`;
            } else if (userNickname === '친구') {
                habitNavBtn = '';
                document.getElementById('date-stats-text').innerText = isExamModeActive()
                    ? `${dateStr} | 기말고사 함께 공부 모드 📚`
                    : `${dateStr} | 함께 공부 모드 ✨`;
            } else if (userNickname) {
                habitNavBtn = `<button onclick="scrollToHabit()" style="background:linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%); border:none; color:white; padding:4px 12px; border-radius:12px; font-size:13px; font-weight:bold; margin-left:6px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.15); font-family:'Jua', sans-serif;">🌟 내 출석·공부 달력</button>`;
                document.getElementById('date-stats-text').innerText = `${dateStr} | 오늘 암기: ${dailyProgress}개`;
            }
            document.getElementById('greeting-text').innerHTML = `환영해요, ${userNickname}님! 💖 ${habitNavBtn} <button onclick="logout()" style="background:rgba(255,255,255,0.3); border:none; color:white; padding:4px 12px; border-radius:12px; font-size:14px; font-weight:bold; margin-left:8px; cursor:pointer; box-shadow:0 2px 4px rgba(0,0,0,0.1); font-family:'Nunito', sans-serif;">로그아웃</button>`;
        }

        let quizBankSyncTimer = null;

        function pruneWorkbookDailyPlans(plansObj) {
            if (!plansObj || typeof plansObj !== 'object') return {};
            const keys = Object.keys(plansObj).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-7);
            const out = {};
            keys.forEach(k => {
                if (Array.isArray(plansObj[k]) && plansObj[k].length > 0) {
                    out[k] = plansObj[k];
                }
            });
            return out;
        }

        async function saveQuizBankToSupabase() {
            if (!userNickname || userNickname === '아빠' || userNickname === '희진부모') return;
            try {
                const syncWordKey = `QUIZ_BANK_SYNC_${userNickname}`;
                const prunedPlans = pruneWorkbookDailyPlans(quizBankState.workbookDailyPlans);
                quizBankState.workbookDailyPlans = prunedPlans;
                const payload = JSON.stringify({
                    totalAnswered: quizBankState.totalAnswered || 0,
                    currentPoints: quizBankState.currentPoints || 0,
                    todayAnswered: quizBankState.todayAnswered || 0,
                    todayDate: quizBankState.todayDate || getLocalDateStr(new Date()),
                    rewardedExamIds: Array.isArray(quizBankState.rewardedExamIds) ? quizBankState.rewardedExamIds : [],
                    completedWorkbookIds: Array.isArray(quizBankState.completedWorkbookIds) ? quizBankState.completedWorkbookIds : [],
                    workbookCompletedDates: (quizBankState.workbookCompletedDates && typeof quizBankState.workbookCompletedDates === 'object') ? quizBankState.workbookCompletedDates : {},
                    workbookDailyPlans: prunedPlans,
                    wbRemovedIds: Array.isArray(quizBankState.wbRemovedIds) ? quizBankState.wbRemovedIds : [],
                    updatedAt: new Date().toISOString()
                });
                const { data: existing } = await supabaseClient
                    .from('study_words')
                    .select('id')
                    .eq('subject', 'QUIZ_BANK_SYNC')
                    .eq('word', syncWordKey)
                    .limit(1);
                if (existing && existing.length > 0) {
                    await supabaseClient
                        .from('study_words')
                        .update({ meaning: payload })
                        .eq('id', existing[0].id);
                } else {
                    await supabaseClient
                        .from('study_words')
                        .insert([{
                            word: syncWordKey,
                            meaning: payload,
                            subject: 'QUIZ_BANK_SYNC',
                            category: userNickname,
                            example: userNickname
                        }]);
                }
            } catch (e) {
                console.error('[saveQuizBankToSupabase] error:', e);
            }
        }

        async function loadQuizBankFromSupabase() {
            if (!userNickname || userNickname === '아빠' || userNickname === '희진부모') return false;
            try {
                const syncWordKey = `QUIZ_BANK_SYNC_${userNickname}`;
                const { data, error } = await supabaseClient
                    .from('study_words')
                    .select('meaning')
                    .eq('subject', 'QUIZ_BANK_SYNC')
                    .eq('word', syncWordKey)
                    .limit(1);
                if (error || !data || data.length === 0) return false;
                const remote = typeof data[0].meaning === 'string' ? JSON.parse(data[0].meaning) : data[0].meaning;
                if (!remote) return false;

                // 보상 완료된 기말고사 문제 ID & 워크북 정복 목록은 로컬+클라우드 합집합으로 안전하게 유지 (단, 아빠가 명시적으로 해제한 항목은 반영)
                const localIds = Array.isArray(quizBankState.rewardedExamIds) ? quizBankState.rewardedExamIds : [];
                const remoteIds = Array.isArray(remote.rewardedExamIds) ? remote.rewardedExamIds : [];
                const mergedIds = Array.from(new Set([...localIds, ...remoteIds]));

                const remoteRemovedSet = new Set(Array.isArray(remote.wbRemovedIds) ? remote.wbRemovedIds : []);
                const localWbIds = Array.isArray(quizBankState.completedWorkbookIds) ? quizBankState.completedWorkbookIds : [];
                const remoteWbIds = Array.isArray(remote.completedWorkbookIds) ? remote.completedWorkbookIds : [];
                const mergedWbIds = Array.from(new Set([
                    ...localWbIds.filter(id => !remoteRemovedSet.has(id)),
                    ...remoteWbIds
                ]));

                const mergedWbDates = {
                    ...(remote.workbookCompletedDates && typeof remote.workbookCompletedDates === 'object' ? remote.workbookCompletedDates : {}),
                    ...(quizBankState.workbookCompletedDates && typeof quizBankState.workbookCompletedDates === 'object' ? quizBankState.workbookCompletedDates : {})
                };
                remoteRemovedSet.forEach(id => {
                    if (!remoteWbIds.includes(id)) delete mergedWbDates[id];
                });

                const mergedPlans = pruneWorkbookDailyPlans({
                    ...(quizBankState.workbookDailyPlans && typeof quizBankState.workbookDailyPlans === 'object' ? quizBankState.workbookDailyPlans : {}),
                    ...(remote.workbookDailyPlans && typeof remote.workbookDailyPlans === 'object' ? remote.workbookDailyPlans : {})
                });

                const localTotal = quizBankState.totalAnswered || 0;
                const remoteTotal = remote.totalAnswered || 0;
                const todayStr = getLocalDateStr(new Date());

                if (remoteTotal > localTotal || (remoteTotal === localTotal && (remote.currentPoints || 0) > (quizBankState.currentPoints || 0)) || mergedWbIds.length !== localWbIds.length) {
                    quizBankState.totalAnswered = Math.max(localTotal, remoteTotal);
                    quizBankState.currentPoints = Math.max(quizBankState.currentPoints || 0, remote.currentPoints || 0);
                    if (remote.todayDate === todayStr) {
                        quizBankState.todayAnswered = Math.max(quizBankState.todayAnswered || 0, remote.todayAnswered || 0);
                        quizBankState.todayDate = todayStr;
                    }
                }
                quizBankState.rewardedExamIds = mergedIds;
                quizBankState.completedWorkbookIds = mergedWbIds;
                quizBankState.workbookCompletedDates = mergedWbDates;
                quizBankState.workbookDailyPlans = mergedPlans;
                quizBankState.wbRemovedIds = Array.from(remoteRemovedSet);
                localStorage.setItem('studyQuizState_' + userNickname, JSON.stringify(quizBankState));
                return true;
            } catch (e) {
                console.error('[loadQuizBankFromSupabase] error:', e);
                return false;
            }
        }

        function saveStats() {
            const today = new Date().toLocaleDateString();
            localStorage.setItem('studyStats_' + userNickname, JSON.stringify({
                date: today,
                progress: dailyProgress,
                combo: comboCount,
                nickname: userNickname
            }));
            localStorage.setItem('studyQuizState_' + userNickname, JSON.stringify(quizBankState));
            if (quizBankSyncTimer) clearTimeout(quizBankSyncTimer);
            quizBankSyncTimer = setTimeout(() => { saveQuizBankToSupabase(); }, 600);
            updateStatsUI();
            const todayStr = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
            updateHeader(todayStr);
        }

        function updateStatsUI() {
            const comboEl = document.getElementById('combo-badge');
            if (comboCount >= 2) {
                comboEl.classList.remove('hidden');
                comboEl.innerHTML = `🔥 ${comboCount} Combo!`;
                // Re-trigger animation
                comboEl.style.animation = 'none';
                setTimeout(() => comboEl.style.animation = '', 10);
            } else {
                comboEl.classList.add('hidden');
            }

            const progressEl = document.getElementById('progress-bar');
            const textEl = document.getElementById('progress-text');
            const percent = Math.min((dailyProgress / dailyGoal) * 100, 100);
            progressEl.style.width = `${percent}%`;
            
            // 그래픽(보석)으로 목표 표시 (중2 맞춤형 퀘스트 스타일)
            let graphicGoal = '';
            for(let i = 0; i < dailyGoal; i++) {
                if (i < dailyProgress) {
                    graphicGoal += '<span style="display:inline-block; margin: 0 2px; transform:scale(1.1); text-shadow: 0 0 5px rgba(0,0,0,0.2); transition:all 0.3s;">💎</span>';
                } else {
                    graphicGoal += '<span style="display:inline-block; margin: 0 2px; opacity:0.35; filter:grayscale(100%); transition:all 0.3s;">💎</span>';
                }
            }
            
            if (dailyProgress >= dailyGoal) {
                textEl.innerHTML = `🎉 퀘스트 클리어! ${graphicGoal} 👑`;
                progressEl.style.background = 'linear-gradient(90deg, #f6d365 0%, #fda085 100%)';
            } else {
                textEl.innerHTML = `일일 퀘스트: ${graphicGoal}`;
                progressEl.style.background = 'linear-gradient(90deg, #84fab0 0%, #8fd3f4 100%)';
            }
        }

        async function loadWords() {
            // 부모 계정(아빠, 희진부모)은 학생용 단어/상식퀴즈 카드를 로드할 필요 없음
            if (userNickname === '아빠' || userNickname === '희진부모') {
                const cardWrapper = document.getElementById('card-wrapper');
                const lastUpdated = document.getElementById('last-updated');
                const statsBar = document.getElementById('stats-bar');
                const mainModeNav = document.querySelector('.main-mode-nav');
                if (cardWrapper) { cardWrapper.innerHTML = ''; cardWrapper.style.display = 'none'; }
                if (lastUpdated) lastUpdated.style.display = 'none';
                if (statsBar) statsBar.style.display = 'none';
                if (mainModeNav) mainModeNav.style.display = 'none';
                return;
            }

            const { data, error } = await supabaseClient
                .from('study_words')
                .select('*')
                .order('created_at', { ascending: false })

            if (error) {
                console.log(error)
                return
            }
            const youtubeLinks = data.filter(w => w.subject === 'YOUTUBE_LINK');
            const IGNORED_SUBJECTS = ['YOUTUBE_LINK', 'DAILY_HABIT', 'FAMILY_SCHEDULE', 'CHILD_REWARD', 'QUIZ_BANK_SYNC'];
            const studyData = data.filter(w => {
                const s = (w.subject || '').trim().toUpperCase();
                return !IGNORED_SUBJECTS.includes(s) && !s.includes('SCHEDULE') && !s.includes('HABIT') && !s.includes('REWARD') && !s.includes('QUIZ_BANK');
            });

            words = studyData.filter(w => !(w.memorized_users && w.memorized_users.includes(userNickname)))
            memorizedWords = studyData.filter(w => w.memorized_users && w.memorized_users.includes(userNickname))

            if (studyData.length > 0) {
                const latestDate = new Date(studyData[0]?.created_at || data[0].created_at);
                document.getElementById('last-updated').innerHTML = `
                    최근 업데이트: ${latestDate.toLocaleDateString()} ${latestDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}<br>
                    <span style="font-weight: bold; color: rgba(255,255,255,0.9); display: inline-block; margin-top: 5px;">
                        저장된 단어: 총 ${studyData.length}개 (남은 단어: ${words.length}개)
                    </span>
                `;
            } else {
                document.getElementById('last-updated').innerHTML = `저장된 단어가 없습니다.`;
            }

            // renderYoutubeLinks removed
            setupSubjects()
        }

        function setupSubjects() {
            wordsBySubject = {}
            words.forEach(w => {
                const subj = w.subject || '기타'
                if (!wordsBySubject[subj]) {
                    wordsBySubject[subj] = []
                }
                wordsBySubject[subj].push(w)
            })

            subjects = Object.keys(wordsBySubject)

            pickNextWord()
            renderCard()
        }

        function renderCard() {
            const cardContainer = document.getElementById('card-wrapper');
            if (!cardContainer) return;

            // 학부모 관리자 계정(아빠, 희진부모)일 때는 학생용 퀴즈 풀이 카드 자체를 완전히 숨김
            if (userNickname === '아빠' || userNickname === '희진부모') {
                cardContainer.innerHTML = '';
                cardContainer.style.display = 'none';
                return;
            }

            // 시험 종료 후 기말고사 탭 진입 방지 안전장치
            if (currentMainTab === 'exam' && !isExamTabVisible()) {
                currentMainTab = 'study';
            }

            // 기말고사 집중 기간 아람 계정 상식 퀴즈 차단 안전장치
            if (currentMainTab === 'study' && isCommonQuizPausedForExam()) {
                currentMainTab = 'exam';
            }

            // 기말고사 대비 및 오늘의 복습 분기
            if (currentMainTab === 'exam') { renderExamQuiz(cardContainer); return; }
            if (currentMainTab === 'review') { renderReviewQuiz(cardContainer); return; }
            renderCommonKnowledgeQuiz(cardContainer);
        }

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

        // ===================================================
        // Daily Habit State & Logic (지각 / 저녁 공부 관리)
        // ===================================================
        let habitRecordsMap = {};
        let selectedHabitDate = getLocalDateStr(new Date());
        let habitCalYear = new Date().getFullYear();
        let habitCalMonth = new Date().getMonth(); // 0-indexed
        let isHabitSaving = false;
        let isDadPreviewMode = false;
        let habitWeekOffset = 0; // 0 = 이번 주, -1 = 지난주, +1 = 다음주
        let isHabitMonthExpanded = false; // 월간 달력 전체보기 접기/펼치기 여부
        let familySchedules = []; // 아빠가 등록한 주요 일정 (중간고사, 제사, 기념일 등)

        let draftAttendance = null; // 'ON_TIME' | 'LATE' | 'EARLY_LEAVE' | 'ABSENT' | 'HOLIDAY' | null
        let draftAttendanceReason = null; // 'SICK' | 'EXPERIENCE' | 'FAMILY' | 'CUSTOM' | null
        let draftAttendanceReasonText = ''; // 결석/조퇴 구체적인 사유
        let draftEveningStudy = null; // true | false | null
        let draftStudyAttitude = null; // 'EXCELLENT' | 'GOOD' | 'NEEDS_FOCUS' | null
        let draftFocusOnTime = false; // [⏰ 정시 시작 / 시간 엄수]
        let draftFocusDeep = false; // [🌟 집중 몰입]
        let draftAbsenceReason = null; // 'REST_SICK' | 'REST_EXAM' | 'REST_TRAVEL' | 'REST_FATIGUE' | 'REST_CUSTOM' | null
        let draftReasonText = ''; // 사유 상세 텍스트
        let draftAssignments = []; // [{ id, text, dueDate, done }]
        let draftPromises = []; // [{ id, text, done }]
        let draftMemo = '';

        // ===================================================
        // 보상 & 퀘스트 시스템 State (CHILD_REWARD)
        // ===================================================
        let rewardCoupons = []; // [{ id, dbId, title, type, rewardDesc, date, status, claimedAt, usedAt }]
        let questConfig = {
            focusRewardTitle: '🏪 편의점 3,000원 상품권',
            focusRewardDesc: '정시 시작 & 몰입 퀘스트 5회 달성 축하 선물! 💖 (또는 아람이가 원하는 3,000원 간식 선물!) 🍰',
            goldRewardTitle: '🏖️ 1일 학습 자유 휴식권 (골드 티켓)',
            goldRewardDesc: '2주 퍼펙트 출결(14일 무결석·무지각·무조퇴) 대기록 달성 보상! 👑',
            quizRewardTitle: '🏪 편의점 2,000원 상품권 (또는 현금 2,000원)',
            quizRewardDesc: '상식·기말고사 퀴즈 2,000원 적립(50원×40문제) 달성 축하 보상! 🪙'
        };
        let currentMainTab = 'study'; // 'study' | 'exam' | 'review' | 'life'
        let currentDadSubTab = 'life'; // 'life' (출결·생활·과제) | 'study' (학습관리·퀴즈리포트·보상)
        let currentReviewSubject = '전체';
        let currentReviewIndex = 0;
        let selectedReviewOption = null;
        let isReviewAnswerSubmitted = false;
        let currentExamSubject = '전체';
        let currentExamIndex = 0;
        let selectedExamOption = null;
        let isExamAnswerSubmitted = false;
        let examQuizQueue = [];
        let examQueueSubject = null;
        let examRetryQueue = [];
        let examRecentSubjects = [];
        let examRecentQuestionIds = [];
        let examSessionSolvedCount = 0;
        let currentExamDisplay = null;
        let examQuestionShownAt = 0;
        let examNextUnlockAt = 0;
        let examCooldownUntil = 0;
        let examFastStreak = 0;
        let examWrongStreak = 0;
        let examLastElapsedSec = 0;
        let examLastSuspectGuess = false;
        let examCountdownTimer = null;
        let isExamScheduleOpen = false;
        let isExamCheatSheetOpen = false;
        let examCheatSheetSubject = '수학';
        let examSubMode = 'workbook'; // 'workbook' | 'practice' | 'mock' | 'analysis' | 'wrong_drill' | 'd1'
        let examWrongDrillQueue = [];
        let examWrongDrillIndex = 0;
        let examWrongDrillLabel = '';
        let examWrongDrillDone = false;
        let examLastRewardStatus = 'none';
        let examLastRewardWon = 0;
        let mockExamState = {
            phase: 'setup', // 'setup' | 'running' | 'result'
            subject: '전체',
            items: [],
            currentIndex: 0,
            startedAt: 0,
            endsAt: 0,
            questionEnteredAt: 0,
            isSubmitting: false,
            result: null
        };

        // ===================================================
        // 상식 퀴즈 100원 저금통 시스템 State
        // ===================================================
        let quizBankState = {
            totalAnswered: 0,
            currentPoints: 0, // 0 ~ 2000원 (40개 달성 시 리셋 및 쿠폰 발급)
            todayAnswered: 0, // 오늘 푼 개수 (상식 퀴즈 하루 최대 10개 = 500원, 기말고사는 한도 없음)
            todayDate: '',
            rewardedExamIds: [], // 기말고사 최초 정답 +50원 지급 완료된 문제 ID 목록
            completedWorkbookIds: [], // 오늘 2+1 워크북 정복 완료 주제 ID 목록 (최초 +100원 보너스)
            workbookCompletedDates: {}, // { topicId: 'YYYY-MM-DD' }
            workbookDailyPlans: {}, // { 'YYYY-MM-DD': ['WB_...', ...] } (최근 7일)
            wbRemovedIds: [] // 아빠가 정복 해제한 주제 ID 목록
        };
        let currentQuizIndex = 0;
        let selectedQuizOption = null;
        let isQuizAnswerSubmitted = false;

        // 중학생 눈높이 맞춤 필수 상식 퀴즈 풀 (어휘·국어, 사회·역사, 과학·환경, 시사·잡학)
        // [Refactored] COMMON_QUIZ_POOL은 quiz-data.js로 분리되어 전역 로드됩니다.

        function getStudyStatusInfo(val) {
            if (val === true) {
                return {
                    badge: '📖',
                    title: '저녁 공부 완료',
                    childClass: 'study-done',
                    icon: '📖',
                    childTitle: '저녁 공부',
                    childText: '저녁 공부 완료! 오늘도 한 걸음 더 성장했어요! 👑',
                    modalText: '📖 저녁 공부 완료! 👑'
                };
            }
            if (val === 'REST_EXAM') {
                return {
                    badge: '📝',
                    title: '공부 쉼 (수행평가)',
                    childClass: 'study-exam',
                    icon: '📝',
                    childTitle: '공부 쉼 (수행평가)',
                    childText: '수행평가 준비로 저녁 공부를 쉬어갑니다 📝 화이팅!',
                    modalText: '📝 공부 쉼 (수행평가 집중)'
                };
            }
            if (val === 'REST_SICK') {
                return {
                    badge: '🤒',
                    title: '공부 쉼 (질병/아픔)',
                    childClass: 'study-sick',
                    icon: '🤒',
                    childTitle: '공부 쉼 (질병/아픔)',
                    childText: '몸이 아파서 푹 쉬고 회복하는 중이에요 💊 얼른 나아요!',
                    modalText: '🤒 공부 쉼 (질병 / 건강 회복)'
                };
            }
            if (val === 'REST_TRAVEL') {
                return {
                    badge: '✈️',
                    title: '공부 쉼 (여행/외출)',
                    childClass: 'study-travel',
                    icon: '✈️',
                    childTitle: '공부 쉼 (여행/외출)',
                    childText: '즐거운 여행·일정 중이에요! 좋은 추억 만들어요 🎈',
                    modalText: '✈️ 공부 쉼 (여행 / 가족 일정)'
                };
            }
            if (val === false || val === 'REST_NORMAL') {
                return {
                    badge: '💤',
                    title: '공부 쉼 (일반 휴식)',
                    childClass: 'study-rest',
                    icon: '💤',
                    childTitle: '저녁 공부',
                    childText: '오늘은 편안하게 쉬어가는 날이에요 ☕',
                    modalText: '💤 공부 쉼 / 일반 휴식'
                };
            }
            return null;
        }

        function getSchedulesForDate(dateStr) {
            if (!familySchedules || !familySchedules.length) return [];
            return familySchedules.filter(s => {
                const start = s.startDate;
                const end = s.endDate || s.startDate;
                return start <= dateStr && dateStr <= end;
            });
        }

        function formatScheduleRange(startDate, endDate) {
            if (!startDate) return '';
            if (!endDate || startDate === endDate) {
                const parts = startDate.split('-').map(Number);
                const d = new Date(parts[0], parts[1] - 1, parts[2]);
                const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
                return `${parts[1]}월 ${parts[2]}일(${dayNames[d.getDay()]})`;
            }
            const p1 = startDate.split('-').map(Number);
            const d1 = new Date(p1[0], p1[1] - 1, p1[2]);
            const p2 = endDate.split('-').map(Number);
            const d2 = new Date(p2[0], p2[1] - 1, p2[2]);
            const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
            return `${p1[1]}월 ${p1[2]}일(${dayNames[d1.getDay()]}) ~ ${p2[1]}월 ${p2[2]}일(${dayNames[d2.getDay()]})`;
        }

        function getScheduleDDayInfo(startDate, endDate) {
            const todayStr = getLocalDateStr(new Date());

            if (todayStr >= startDate && todayStr <= (endDate || startDate)) {
                return {
                    label: (startDate === endDate) ? '오늘 D-Day! 🌟' : '진행 중! 🔥',
                    className: 'active',
                    isOngoing: true,
                    isUpcoming: false,
                    isPassed: false,
                    diff: 0
                };
            }

            const todayParts = todayStr.split('-').map(Number);
            const todayDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2]);

            const startParts = startDate.split('-').map(Number);
            const startDateObj = new Date(startParts[0], startParts[1] - 1, startParts[2]);

            const diffDays = Math.round((startDateObj - todayDate) / (1000 * 60 * 60 * 24));

            if (diffDays > 0) {
                return {
                    label: `D-${diffDays}`,
                    className: (diffDays <= 7) ? 'urgent' : 'normal',
                    isOngoing: false,
                    isUpcoming: true,
                    isPassed: false,
                    diff: diffDays
                };
            } else {
                const endParts = (endDate || startDate).split('-').map(Number);
                const endDateObj = new Date(endParts[0], endParts[1] - 1, endParts[2]);
                const pastDays = Math.round((todayDate - endDateObj) / (1000 * 60 * 60 * 24));
                return {
                    label: '종료',
                    className: 'passed',
                    isOngoing: false,
                    isUpcoming: false,
                    isPassed: true,
                    diff: -pastDays
                };
            }
        }

        function generateScheduleCardHtml(isDad) {
            const activeList = [];
            const upcomingList = [];
            const passedList = [];

            familySchedules.forEach(ev => {
                const info = getScheduleDDayInfo(ev.startDate, ev.endDate);
                if (info.isOngoing) activeList.push({ ...ev, info });
                else if (info.isUpcoming) upcomingList.push({ ...ev, info });
                else passedList.push({ ...ev, info });
            });

            // 아람이 화면 및 메인 카드에는 [진행 중] 또는 [예정된 D-Day] 일정만 표시하고, 이미 지난(종료된) 일정은 숨김 처리
            // (종료된 지난 일정은 아빠 관리 모달에서 확인하거나 내년 날짜로 갱신 가능)
            let displayList = [...activeList, ...upcomingList];
            if (isDad && displayList.length === 0 && passedList.length > 0) {
                // 아빠 관리 모드에서는 등록된 일정이 모두 종료되었을 때만 최근 종료 일정 1건을 안내용으로 표시
                displayList.push(passedList[passedList.length - 1]);
            }

            let itemsHtml = '';
            if (displayList.length === 0) {
                itemsHtml = `
                    <div style="text-align:center; padding:12px; color:#94a3b8; font-size:13px; font-family:'Jua', sans-serif;">
                        ${isDad ? '등록된 시험이나 가족 일정이 없습니다. 우측 버튼을 눌러 일정을 등록해보세요! 😊' : '등록된 주요 일정이 없습니다 💖'}
                    </div>
                `;
            } else {
                itemsHtml = displayList.slice(0, 4).map(ev => {
                    const rangeStr = formatScheduleRange(ev.startDate, ev.endDate);
                    const deleteBtn = isDad 
                        ? `<button type="button" onclick="deleteSchedule(${ev.id}, '${escapeHtml(ev.title)}')" style="background:none; border:none; color:#cbd5e1; cursor:pointer; font-size:14px; padding:2px 4px;" title="일정 삭제" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#cbd5e1'">🗑️</button>` 
                        : '';
                    const activeClass = ev.info.isOngoing ? 'active-now' : '';
                    return `
                        <div class="schedule-item ${activeClass}">
                            <div class="schedule-item-left">
                                <div class="schedule-icon-badge">${ev.icon}</div>
                                <div class="schedule-info">
                                    <div class="schedule-name">${escapeHtml(ev.title)}</div>
                                    <div class="schedule-dates">📅 ${rangeStr}</div>
                                    ${ev.memo ? `<div class="schedule-memo-text">💬 ${escapeHtml(ev.memo)}</div>` : ''}
                                </div>
                            </div>
                            <div class="schedule-item-right">
                                <span class="schedule-dday-badge ${ev.info.className}">${ev.info.label}</span>
                                ${deleteBtn}
                            </div>
                        </div>
                    `;
                }).join('');
            }

            const manageBtn = isDad
                ? `<button type="button" class="schedule-add-btn" onclick="openScheduleModal()">➕ 일정 등록 / 관리</button>`
                : (familySchedules.length > 0 ? `<button type="button" class="habit-cal-btn" onclick="openScheduleModal()" style="font-size:11px; padding:3px 8px;">전체 (${familySchedules.length})</button>` : '');

            return `
                <div class="schedule-section-card">
                    <div class="schedule-header">
                        <div class="schedule-title">
                            <span>🗓️ 우리 집 주요 일정 & D-Day</span>
                        </div>
                        ${manageBtn}
                    </div>
                    <div class="schedule-list">
                        ${itemsHtml}
                    </div>
                </div>
            `;
        }

        function openScheduleModal() {
            const overlay = document.getElementById('schedule-modal-overlay');
            if (!overlay) return;
            overlay.classList.remove('hidden');

            const startInput = document.getElementById('sched-input-start');
            const endInput = document.getElementById('sched-input-end');
            if (startInput && !startInput.value) {
                startInput.value = selectedHabitDate || getLocalDateStr(new Date());
            }
            if (endInput && !endInput.value) {
                endInput.value = startInput ? startInput.value : getLocalDateStr(new Date());
            }

            renderScheduleModalList();
        }

        function closeScheduleModal() {
            const overlay = document.getElementById('schedule-modal-overlay');
            if (overlay) overlay.classList.add('hidden');
        }

        function selectSchedCat(btn) {
            document.querySelectorAll('.sched-cat-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        }

        function syncSchedEndDate(val) {
            const endInput = document.getElementById('sched-input-end');
            if (endInput && (!endInput.value || endInput.value < val)) {
                endInput.value = val;
            }
        }

        async function saveNewSchedule() {
            const titleInput = document.getElementById('sched-input-title');
            const startInput = document.getElementById('sched-input-start');
            const endInput = document.getElementById('sched-input-end');
            const memoInput = document.getElementById('sched-input-memo');
            const saveBtn = document.getElementById('sched-save-btn');

            const title = (titleInput?.value || '').trim();
            const startDate = startInput?.value;
            let endDate = endInput?.value || startDate;
            const memo = (memoInput?.value || '').trim();

            if (!title) {
                alert("일정 제목을 입력해주세요! (예: 2학기 중간고사, 할아버지 제사 등)");
                titleInput?.focus();
                return;
            }
            if (!startDate) {
                alert("시작 날짜를 선택해주세요!");
                startInput?.focus();
                return;
            }
            if (endDate < startDate) {
                endDate = startDate;
            }

            const selectedCatBtn = document.querySelector('.sched-cat-btn.active');
            const icon = selectedCatBtn ? selectedCatBtn.getAttribute('data-icon') : '📌';
            const category = selectedCatBtn ? selectedCatBtn.getAttribute('data-cat') : 'OTHER';

            const schedObj = {
                title,
                startDate,
                endDate,
                icon,
                category,
                memo,
                author: userNickname || '아빠',
                created_at: new Date().toISOString()
            };

            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.innerText = "저장 중... ⏳";
            }

            try {
                const schedKey = `SCHED_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
                const { error } = await supabaseClient
                    .from('study_words')
                    .insert([{
                        word: schedKey,
                        meaning: JSON.stringify(schedObj),
                        subject: 'FAMILY_SCHEDULE',
                        category: '아람',
                        example: userNickname || '아빠'
                    }]);

                if (error) throw error;

                confetti({
                    particleCount: 80,
                    spread: 60,
                    origin: { y: 0.5 }
                });

                alert(`💖 [${icon} ${title}] 일정이 등록되었습니다!`);
                
                await loadHabitRecords();
                
                if (titleInput) titleInput.value = '';
                if (memoInput) memoInput.value = '';
                
                renderScheduleModalList();
                
            } catch(err) {
                console.error("Save schedule error:", err);
                alert("일정 저장 중 오류가 발생했습니다: " + (err.message || err));
            } finally {
                if (saveBtn) {
                    saveBtn.disabled = false;
                    saveBtn.innerText = "💾 일정 추가하기 💖";
                }
            }
        }

        async function deleteSchedule(id, title) {
            if (!confirm(`[${title}] 일정을 삭제하시겠습니까?`)) return;

            try {
                const { error } = await supabaseClient
                    .from('study_words')
                    .delete()
                    .eq('id', id);

                if (error) throw error;

                alert(`[${title}] 일정이 삭제되었습니다.`);
                await loadHabitRecords();
                renderScheduleModalList();
            } catch(err) {
                console.error("Delete schedule error:", err);
                alert("삭제 중 오류가 발생했습니다: " + (err.message || err));
            }
        }

        function renderScheduleModalList() {
            const container = document.getElementById('sched-modal-list');
            if (!container) return;

            if (!familySchedules || familySchedules.length === 0) {
                container.innerHTML = `<div style="text-align:center; color:#94a3b8; font-size:12px; padding:16px;">등록된 일정이 없습니다.</div>`;
                return;
            }

            const isDad = (userNickname === '아빠');
            let html = '';
            familySchedules.forEach(ev => {
                const dday = getScheduleDDayInfo(ev.startDate, ev.endDate);
                const delBtn = isDad 
                    ? `<button type="button" onclick="deleteSchedule(${ev.id}, '${escapeHtml(ev.title)}')" style="background:#fee2e2; color:#ef4444; border:none; padding:4px 8px; border-radius:8px; font-size:11px; font-weight:bold; cursor:pointer;">🗑️ 삭제</button>` 
                    : '';
                html += `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:8px 12px; box-shadow:0 1px 3px rgba(0,0,0,0.02);">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="font-size:18px;">${ev.icon}</span>
                            <div>
                                <div style="font-size:13px; font-weight:bold; color:#1e293b;">${escapeHtml(ev.title)}</div>
                                <div style="font-size:11px; color:#64748b;">${formatScheduleRange(ev.startDate, ev.endDate)} <span style="font-weight:bold; color:#6366f1;">(${dday.label})</span></div>
                                ${ev.memo ? `<div style="font-size:11px; color:#8b5cf6;">💬 ${escapeHtml(ev.memo)}</div>` : ''}
                            </div>
                        </div>
                        ${delBtn}
                    </div>
                `;
            });
            container.innerHTML = html;
        }

        function getWeekDays(offset = 0) {
            const now = new Date();
            const day = now.getDay(); // 0 is Sun, 1 is Mon, ... 6 is Sat
            const diffToMonday = (day === 0 ? -6 : 1 - day);
            const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + (offset * 7));
            
            const week = [];
            for (let i = 0; i < 7; i++) {
                const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
                week.push(d);
            }
            return week;
        }

        function getWeekOffsetFromDate(targetDateStr) {
            if (!targetDateStr) return 0;
            const now = new Date();
            const day = now.getDay();
            const diffToMonday = (day === 0 ? -6 : 1 - day);
            const currMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
            currMonday.setHours(0,0,0,0);

            const parts = targetDateStr.split('-').map(Number);
            const targetDate = new Date(parts[0], parts[1] - 1, parts[2]);
            const targetDay = targetDate.getDay();
            const targetDiffToMonday = (targetDay === 0 ? -6 : 1 - targetDay);
            const targetMonday = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + targetDiffToMonday);
            targetMonday.setHours(0,0,0,0);

            const diffDays = Math.round((targetMonday - currMonday) / (1000 * 60 * 60 * 24));
            return Math.round(diffDays / 7);
        }

        function getWeekRangeTitle(monday, sunday) {
            const y1 = monday.getFullYear();
            const m1 = monday.getMonth() + 1;
            const d1 = monday.getDate();
            const y2 = sunday.getFullYear();
            const m2 = sunday.getMonth() + 1;
            const d2 = sunday.getDate();

            if (y1 === y2) {
                if (m1 === m2) {
                    return `${y1}년 ${m1}월 ${d1}일 ~ ${d2}일`;
                }
                return `${y1}년 ${m1}월 ${d1}일 ~ ${m2}월 ${d2}일`;
            }
            return `${y1}년 ${m1}월 ${d1}일 ~ ${y2}년 ${m2}월 ${d2}일`;
        }

        function getAttendanceReasonLabel(reasonCode, reasonText) {
            const codeMap = {
                SICK: '질병/감기(병결)',
                EXPERIENCE: '체험/가정학습',
                FAMILY: '경조사/가족일',
                CUSTOM: '기타 사유'
            };
            const codeLabel = codeMap[reasonCode] || '';
            const detail = (reasonText || '').trim();
            if (detail && codeLabel && reasonCode !== 'CUSTOM') {
                return `${codeLabel} - ${detail}`;
            }
            return detail || codeLabel;
        }

        function getWeeklyHabitStats(weekDays) {
            let onTimeCount = 0;
            let lateCount = 0;
            let earlyLeaveCount = 0;
            let absentCount = 0;
            let holidayCount = 0;
            let studyCount = 0;

            weekDays.forEach(d => {
                const dStr = getLocalDateStr(d);
                const rec = habitRecordsMap[dStr];
                if (rec) {
                    if (rec.attendance === 'ON_TIME') onTimeCount++;
                    else if (rec.attendance === 'LATE') lateCount++;
                    else if (rec.attendance === 'EARLY_LEAVE') earlyLeaveCount++;
                    else if (rec.attendance === 'ABSENT') absentCount++;
                    else if (rec.attendance === 'HOLIDAY') holidayCount++;

                    if (rec.evening_study === true) studyCount++;
                }
            });

            return { onTimeCount, lateCount, earlyLeaveCount, absentCount, holidayCount, studyCount };
        }

        function changeHabitWeek(delta) {
            habitWeekOffset += delta;
            renderHabitSection();
        }

        function resetHabitWeek() {
            habitWeekOffset = 0;
            renderHabitSection();
        }

        function toggleHabitMonthCalendar() {
            isHabitMonthExpanded = !isHabitMonthExpanded;
            renderHabitSection();
        }

        function generateHabitWeekStripHtml(isDad) {
            const weekDays = getWeekDays(habitWeekOffset);
            const monday = weekDays[0];
            const sunday = weekDays[6];
            const todayStr = getLocalDateStr(new Date());

            const weekStats = getWeeklyHabitStats(weekDays);
            const weekTitle = getWeekRangeTitle(monday, sunday);
            const dayNames = ['월', '화', '수', '목', '금', '토', '일'];

            let daysHtml = '';
            weekDays.forEach((d, idx) => {
                const dateStr = getLocalDateStr(d);
                const isToday = (dateStr === todayStr);
                const isSelected = (isDad && dateStr === selectedHabitDate);
                const rec = habitRecordsMap[dateStr];

                let badgesHtml = '';
                if (rec) {
                    if (rec.attendance === 'ON_TIME') badgesHtml += '<span title="정상 등교">☀️</span>';
                    else if (rec.attendance === 'LATE') badgesHtml += '<span title="지각">⏰</span>';
                    else if (rec.attendance === 'EARLY_LEAVE') {
                        const earlyInfo = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                        badgesHtml += `<span title="조퇴${earlyInfo ? ` (${escapeHtml(earlyInfo)})` : ''}">🚪</span>`;
                    } else if (rec.attendance === 'ABSENT') {
                        const absInfo = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                        badgesHtml += `<span title="결석${absInfo ? ` (${escapeHtml(absInfo)})` : ''}">🚫</span>`;
                    } else if (rec.attendance === 'HOLIDAY') badgesHtml += '<span title="휴일/주말">🏖️</span>';

                    const studyInfo = getStudyStatusInfo(rec.evening_study);
                    if (studyInfo) {
                        badgesHtml += `<span title="${studyInfo.title}">${studyInfo.badge}</span>`;
                    }

                    if (rec.memo) badgesHtml += '<span title="아빠 응원">💌</span>';
                }

                const dayEvents = getSchedulesForDate(dateStr);
                let eventPillsHtml = '';
                if (dayEvents && dayEvents.length > 0) {
                    dayEvents.forEach(ev => {
                        let catClass = 'other';
                        if (ev.category === 'EXAM') catClass = 'exam';
                        else if (ev.category === 'FAMILY') catClass = 'family';
                        else if (ev.category === 'BIRTHDAY') catClass = 'birthday';
                        else if (ev.category === 'VACATION') catClass = 'vacation';
                        eventPillsHtml += `<div class="habit-week-event-pill ${catClass}" title="${escapeHtml(ev.title)}">${ev.icon} ${escapeHtml(ev.title)}</div>`;
                    });
                }

                const clickHandler = isDad 
                    ? `changeHabitDate('${dateStr}')` 
                    : `showChildDayDetail('${dateStr}')`;

                const isSat = (idx === 5);
                const isSun = (idx === 6);
                const weekdayClass = isSun ? 'sun' : (isSat ? 'sat' : '');

                daysHtml += `
                    <div class="habit-week-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" onclick="${clickHandler}" title="${dateStr}">
                        ${isToday ? '<span class="habit-today-tag">오늘</span>' : ''}
                        <div class="habit-week-weekday ${weekdayClass}">${dayNames[idx]}</div>
                        <div class="habit-week-date-num">${d.getDate()}</div>
                        <div class="habit-week-badges">${badgesHtml || '<span class="habit-badge-empty">·</span>'}</div>
                        ${eventPillsHtml}
                    </div>
                `;
            });

            return `
                <div class="habit-week-wrap">
                    <div class="habit-week-nav">
                        <button type="button" class="habit-cal-btn" onclick="changeHabitWeek(-1)">◀ 지난주</button>
                        <div class="habit-date-center">
                            <div class="habit-week-title">📅 ${weekTitle}</div>
                            ${habitWeekOffset !== 0 
                                ? `<button type="button" onclick="resetHabitWeek()" class="habit-week-reset-btn">이번 주로 돌아가기</button>` 
                                : `<span class="habit-week-current-pill">이번 주</span>`}
                        </div>
                        <button type="button" class="habit-cal-btn" onclick="changeHabitWeek(1)">다음주 ▶</button>
                    </div>

                    <!-- 주간 성취 요약 바 -->
                    <div class="habit-week-stats-bar">
                        <span>✨ 이번 주 성취:</span>
                        <strong>📖 저녁 공부 <span style="color:#6366f1;">${weekStats.studyCount}일</span></strong>
                        <span style="color:#cbd5e1;">·</span>
                        <strong>☀️ 정상 등교 <span style="color:#059669;">${weekStats.onTimeCount}일</span></strong>
                        ${weekStats.lateCount > 0 ? `<span style="color:#cbd5e1;">·</span> <strong>⏰ 지각 <span style="color:#ef4444;">${weekStats.lateCount}일</span></strong>` : ''}
                        ${weekStats.earlyLeaveCount > 0 ? `<span style="color:#cbd5e1;">·</span> <strong>🚪 조퇴 <span style="color:#f97316;">${weekStats.earlyLeaveCount}일</span></strong>` : ''}
                        ${weekStats.absentCount > 0 ? `<span style="color:#cbd5e1;">·</span> <strong>🚫 결석 <span style="color:#dc2626;">${weekStats.absentCount}일</span></strong>` : ''}
                    </div>

                    <!-- 주간 7일 스트립 -->
                    <div class="habit-week-grid">
                        ${daysHtml}
                    </div>
                    <div style="font-size:11px; color:#888; text-align:center; margin-top:10px;">
                        ☀️ 정상등교 · ⏰ 지각 · 🚪 조퇴 · 🚫 결석 · 🏖️ 주말/휴일 · 📖 저녁공부 · 📝 수행평가 · 🤒 질병 · ✈️ 여행 · 💤 휴식 · 💌 응원
                    </div>
                </div>
            `;
        }

        function getLocalDateStr(d = new Date()) {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }

        function formatFriendlyDate(dateStr) {
            if (!dateStr) return '';
            const parts = dateStr.split('-').map(Number);
            const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
            const days = ['일', '월', '화', '수', '목', '금', '토'];
            const dayName = days[dateObj.getDay()];
            return `${parts[0]}년 ${parts[1]}월 ${parts[2]}일 (${dayName}요일)`;
        }

        function escapeHtml(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        async function loadHabitRecords() {
            const container = document.getElementById('habit-container');
            if (!container || !userNickname) return;
            // 친구·희진 계정은 아람이 사생활 보호를 위해 출결·생활·일정·쿠폰 데이터를 아예 조회·노출하지 않음
            if (userNickname === '친구' || userNickname === '희진') {
                container.innerHTML = '';
                container.style.display = 'none';
                container.classList.add('hidden');
                return;
            }
            container.classList.remove('hidden');

            try {
                const [habitRes, schedRes, rewardRes] = await Promise.all([
                    supabaseClient
                        .from('study_words')
                        .select('*')
                        .eq('subject', 'DAILY_HABIT')
                        .order('word', { ascending: false }),
                    supabaseClient
                        .from('study_words')
                        .select('*')
                        .eq('subject', 'FAMILY_SCHEDULE')
                        .order('created_at', { ascending: true }),
                    supabaseClient
                        .from('study_words')
                        .select('*')
                        .eq('subject', 'CHILD_REWARD')
                        .order('created_at', { ascending: false })
                ]);

                if (habitRes.error) {
                    console.error("Habit logs fetch error:", habitRes.error);
                } else if (habitRes.data) {
                    habitRecordsMap = {};
                    habitRes.data.forEach(item => {
                        try {
                            const detail = typeof item.meaning === 'string' ? JSON.parse(item.meaning) : (item.meaning || {});
                            habitRecordsMap[item.word] = {
                                ...detail,
                                id: item.id,
                                rawCreatedAt: item.created_at
                            };
                        } catch(e) {
                            console.error("Habit parse error:", e);
                        }
                    });
                }

                if (schedRes.error) {
                    console.error("Schedule fetch error:", schedRes.error);
                } else if (schedRes.data) {
                    familySchedules = [];
                    schedRes.data.forEach(item => {
                        try {
                            const detail = typeof item.meaning === 'string' ? JSON.parse(item.meaning) : (item.meaning || {});
                            familySchedules.push({
                                id: item.id,
                                word: item.word,
                                title: detail.title || item.word,
                                startDate: detail.startDate,
                                endDate: detail.endDate || detail.startDate,
                                icon: detail.icon || '📌',
                                category: detail.category || 'OTHER',
                                memo: detail.memo || '',
                                author: detail.author || item.example || '아빠'
                            });
                        } catch(e) {
                            console.error("Schedule parse error:", e);
                        }
                    });
                    // Sort by startDate
                    familySchedules.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
                }

                if (rewardRes.error) {
                    console.error("Reward fetch error:", rewardRes.error);
                } else if (rewardRes.data) {
                    rewardCoupons = [];
                    rewardRes.data.forEach(item => {
                        try {
                            const detail = typeof item.meaning === 'string' ? JSON.parse(item.meaning) : (item.meaning || {});
                            if (item.word === 'QUEST_REWARD_SETTINGS') {
                                questConfig = {
                                    focusRewardTitle: detail.focusRewardTitle || questConfig.focusRewardTitle,
                                    focusRewardDesc: detail.focusRewardDesc || questConfig.focusRewardDesc,
                                    goldRewardTitle: detail.goldRewardTitle || questConfig.goldRewardTitle,
                                    goldRewardDesc: detail.goldRewardDesc || questConfig.goldRewardDesc
                                };
                            } else {
                                rewardCoupons.push({
                                    dbId: item.id,
                                    id: item.word,
                                    ...detail
                                });
                            }
                        } catch(e) {
                            console.error("Reward parse error:", e);
                        }
                    });
                }
            } catch(err) {
                console.error("loadHabitRecords error:", err);
            }

            syncDraftWithSelectedDate();
            if (userNickname !== '희진' && userNickname !== '희진부모') {
                await checkAndGrantRewards();
            }
            if ((userNickname === '아빠' || userNickname === '희진부모') && recentQuizLogs.length === 0) {
                loadRecentQuizLogs();
            }
            if (userNickname === '아빠' && !hasLoadedStudentAccess) {
                loadStudentAccessStatus();
            }
            renderHabitSection();
            if (userNickname === '아빠' || userNickname === '희진부모') {
                currentMainTab = 'life';
            }
            if (currentMainTab) switchMainTab(currentMainTab);
        }

        function syncDraftWithSelectedDate() {
            const existing = habitRecordsMap[selectedHabitDate];
            if (existing) {
                draftAttendance = existing.attendance || null;
                draftAttendanceReason = existing.attendance_reason || null;
                draftAttendanceReasonText = existing.attendance_reason_text || '';
                draftEveningStudy = (existing.evening_study !== undefined && existing.evening_study !== null) ? existing.evening_study : null;
                draftStudyAttitude = existing.study_attitude || null;
                draftFocusOnTime = !!existing.focus_ontime;
                draftFocusDeep = !!existing.focus_deep;
                draftAbsenceReason = existing.absence_reason || null;
                draftReasonText = existing.reason_text || '';
                draftAssignments = Array.isArray(existing.assignments) ? JSON.parse(JSON.stringify(existing.assignments)) : [];
                draftPromises = Array.isArray(existing.promises) ? JSON.parse(JSON.stringify(existing.promises)) : [];
                draftMemo = existing.memo || '';
            } else {
                draftAttendance = null;
                draftAttendanceReason = null;
                draftAttendanceReasonText = '';
                draftEveningStudy = null;
                draftStudyAttitude = null;
                draftFocusOnTime = false;
                draftFocusDeep = false;
                draftAbsenceReason = null;
                draftReasonText = '';
                draftAssignments = [];
                draftPromises = [];
                draftMemo = '';
            }
        }

                        function getTargetChild() {
            if (userNickname === '희진부모' || userNickname === '희진') return '희진';
            return '아람';
        }

        // ===================================================
        // 📊 학부모 전용: 퀴즈 풀이 & 오답노트 리포트
        // ===================================================
        let recentQuizLogs = [];
        let allChildQuizLogs = []; // 두 아이(아람, 희진) 교차 분석용 전체 퀴즈 로그
        let isQuizLogsLoading = false;
        let aiAnalysisResult = null;
        let isAiAnalyzing = false;

        // 📡 아빠 전용: 학생 3명(아람·희진·친구) 접속 및 최근 풀이 현황
        const TRACKED_STUDENTS = ['아람', '희진', '친구'];
        let studentAccessMap = {};
        let isStudentAccessLoading = false;
        let hasLoadedStudentAccess = false;

        async function loadStudentAccessStatus() {
            if (userNickname !== '아빠' || isStudentAccessLoading) return;
            isStudentAccessLoading = true;
            renderHabitSection();
            try {
                const todayStr = getLocalDateStr(new Date());
                const accessPromise = supabaseClient
                    .from('study_logs')
                    .select('creator, subject, content, detail, created_at')
                    .in('creator', TRACKED_STUDENTS)
                    .eq('subject', 'APP_ACCESS')
                    .order('created_at', { ascending: false })
                    .limit(60);

                const latestStudyPromises = TRACKED_STUDENTS.map(name =>
                    supabaseClient
                        .from('study_logs')
                        .select('creator, subject, created_at')
                        .eq('creator', name)
                        .neq('subject', 'APP_ACCESS')
                        .order('created_at', { ascending: false })
                        .limit(1)
                );

                const [accessRes, ...studyResults] = await Promise.all([accessPromise, ...latestStudyPromises]);
                const nextMap = {};
                TRACKED_STUDENTS.forEach((name, idx) => {
                    const res = studyResults[idx];
                    const latestStudyRow = (res && !res.error && res.data && res.data[0]) ? res.data[0] : null;
                    nextMap[name] = {
                        latestAccess: null,
                        todayAccessCount: 0,
                        latestStudy: latestStudyRow
                    };
                });

                if (accessRes && !accessRes.error && Array.isArray(accessRes.data)) {
                    accessRes.data.forEach(row => {
                        const slot = nextMap[row.creator];
                        if (!slot) return;
                        if (!slot.latestAccess) {
                            slot.latestAccess = row;
                        }
                        if (row.created_at && getLocalDateStr(new Date(row.created_at)) === todayStr) {
                            slot.todayAccessCount++;
                        }
                    });
                }

                studentAccessMap = nextMap;
                hasLoadedStudentAccess = true;
            } catch (e) {
                console.error('loadStudentAccessStatus error:', e);
            } finally {
                isStudentAccessLoading = false;
                renderHabitSection();
            }
        }

        function formatCompactAccessTime(isoStr) {
            if (!isoStr) return '';
            const d = new Date(isoStr);
            if (isNaN(d.getTime())) return '';
            const todayStr = getLocalDateStr(new Date());
            const yest = new Date();
            yest.setDate(yest.getDate() - 1);
            const yestStr = getLocalDateStr(yest);
            const dateStr = getLocalDateStr(d);
            const hh = String(d.getHours()).padStart(2, '0');
            const mm = String(d.getMinutes()).padStart(2, '0');
            if (dateStr === todayStr) return `오늘 ${hh}:${mm}`;
            if (dateStr === yestStr) return `어제 ${hh}:${mm}`;
            return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
        }

        function generateStudentAccessCardHtml() {
            if (userNickname !== '아빠') return '';
            const todayStr = getLocalDateStr(new Date());

            const itemsHtml = TRACKED_STUDENTS.map(name => {
                const info = studentAccessMap[name] || {};
                const acc = info.latestAccess || null;
                const study = info.latestStudy || null;

                let deviceLabel = '';
                if (acc && acc.detail) {
                    try {
                        const parsed = JSON.parse(acc.detail);
                        if (parsed && parsed.device) deviceLabel = ` (${parsed.device})`;
                    } catch (e) {}
                }

                const accTimeStr = acc ? formatCompactAccessTime(acc.created_at) : '';
                const studyTimeStr = study ? formatCompactAccessTime(study.created_at) : '';
                const isAccToday = !!(acc && getLocalDateStr(new Date(acc.created_at)) === todayStr);
                const isStudyToday = !!(study && getLocalDateStr(new Date(study.created_at)) === todayStr);

                let badgeHtml = `<span class="student-access-badge none">⚪ 미접속</span>`;
                let tileStateClass = 'state-none';
                if (isAccToday) {
                    badgeHtml = `<span class="student-access-badge today">🟢 오늘 접속</span>`;
                    tileStateClass = 'state-today';
                } else if (isStudyToday) {
                    badgeHtml = `<span class="student-access-badge today">🟢 오늘 풀이</span>`;
                    tileStateClass = 'state-today';
                } else if (acc || study) {
                    badgeHtml = `<span class="student-access-badge past">🟡 과거 기록</span>`;
                    tileStateClass = 'state-past';
                }

                return `
                    <div class="student-access-tile ${tileStateClass}">
                        <div class="student-access-top">
                            <span class="student-access-name">${escapeHtml(name)}</span>
                            ${badgeHtml}
                        </div>
                        <div class="student-access-meta">
                            <div>🚪 접속: <strong>${accTimeStr ? escapeHtml(accTimeStr + deviceLabel) : '기록 없음'}</strong></div>
                            <div>✏️ 풀이: <strong>${studyTimeStr ? escapeHtml(studyTimeStr) : '기록 없음'}</strong></div>
                        </div>
                    </div>
                `;
            }).join('');

            return `
                <div class="student-access-card">
                    <div class="student-access-header">
                        <div class="student-access-title">👀 학생 최근 접속 현황 <span class="student-access-sub">(아람 · 희진 · 친구)</span></div>
                        <button type="button" class="student-access-refresh-btn" onclick="loadStudentAccessStatus()" ${isStudentAccessLoading ? 'disabled' : ''}>
                            ${isStudentAccessLoading ? '조회 중...' : '🔄 새로고침'}
                        </button>
                    </div>
                    <div class="student-access-grid">
                        ${itemsHtml}
                    </div>
                </div>
            `;
        }

        let dadAramQuizBank = null;
        let dadRewardDateFilter = 'ALL';
        let dadRewardShowAllItems = false;

        async function loadRecentQuizLogs() {
            if (isQuizLogsLoading) return;
            isQuizLogsLoading = true;
            const targetChild = getTargetChild();
            const isDad = (userNickname === '아빠');
            try {
                // 내 자녀 퀴즈 로그(상식 + 기말고사 대비) & 전체 아이들(공동 오답 교차 분석용) & 아빠 전용 아람이 저금통 동기화 병렬 조회
                const queries = [
                    supabaseClient
                        .from('study_logs')
                        .select('*')
                        .in('subject', ['COMMON_QUIZ', 'EXAM_QUIZ'])
                        .eq('creator', targetChild)
                        .order('created_at', { ascending: false })
                        .limit(isDad ? 400 : 80),
                    supabaseClient
                        .from('study_logs')
                        .select('*')
                        .in('subject', ['COMMON_QUIZ', 'EXAM_QUIZ'])
                        .order('created_at', { ascending: false })
                        .limit(250)
                ];
                if (isDad) {
                    queries.push(
                        supabaseClient
                            .from('study_words')
                            .select('meaning')
                            .eq('subject', 'QUIZ_BANK_SYNC')
                            .eq('word', 'QUIZ_BANK_SYNC_아람')
                            .limit(1)
                    );
                }

                const [myChildRes, allChildrenRes, bankRes] = await Promise.all(queries);

                if (!myChildRes.error && myChildRes.data) {
                    recentQuizLogs = myChildRes.data;
                }
                if (!allChildrenRes.error && allChildrenRes.data) {
                    allChildQuizLogs = allChildrenRes.data;
                }
                if (isDad && bankRes && !bankRes.error && Array.isArray(bankRes.data) && bankRes.data.length > 0) {
                    try {
                        const raw = bankRes.data[0].meaning;
                        dadAramQuizBank = (typeof raw === 'string') ? JSON.parse(raw) : raw;
                    } catch (parseErr) {
                        console.error('dadAramQuizBank parse error:', parseErr);
                    }
                }
            } catch(e) {
                console.error("loadRecentQuizLogs error:", e);
            } finally {
                isQuizLogsLoading = false;
                renderHabitSection();
            }
        }

        // 🪙 아빠 전용: 아람이 문제 풀이 적립금(저금통 · 오늘 적립 · 누적 · 과목별/날짜별 상세 내역) 집계
        function computeAramRewardLedger() {
            const todayStr = getLocalDateStr(new Date());
            const chronological = [...(recentQuizLogs || [])].sort(
                (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0)
            );

            const seenExamRewardKeys = new Set();
            const commonDailyCorrectCounts = {};
            const rewardedItems = [];
            const byDateMap = {};
            const bySubjectMap = {};

            let logTotalWon = 0;
            let examRewardedCount = 0;
            let commonRewardedCount = 0;
            let todayWon = 0;
            let todayCount = 0;

            chronological.forEach(row => {
                let d = {};
                try { d = (typeof row.detail === 'string') ? JSON.parse(row.detail) : (row.detail || {}); } catch (e) { d = {}; }
                const isExam = (row.subject === 'EXAM_QUIZ');
                const dt = new Date(row.created_at || Date.now());
                const dateStr = getLocalDateStr(dt);
                let won = 0;

                if (isExam) {
                    const qKey = d.questionId || d.question || row.content || '';
                    if (typeof d.rewardedWon === 'number') {
                        won = d.rewardedWon;
                        if (won > 0 && qKey) seenExamRewardKeys.add(qKey);
                    } else if (d.isCorrect && !d.suspectGuess && qKey && !seenExamRewardKeys.has(qKey)) {
                        won = 50;
                        seenExamRewardKeys.add(qKey);
                    }
                } else {
                    if (typeof d.rewardedWon === 'number') {
                        won = d.rewardedWon;
                    } else if (d.isCorrect) {
                        commonDailyCorrectCounts[dateStr] = (commonDailyCorrectCounts[dateStr] || 0) + 1;
                        if (commonDailyCorrectCounts[dateStr] <= 10) {
                            won = 50;
                        }
                    }
                }

                if (won > 0) {
                    const subjectLabel = isExam ? (d.subject || '기말') : '상식';
                    const unitLabel = isExam ? (d.unit || d.category || '') : (d.category || '상식');
                    const timeStr = `${dt.getMonth() + 1}/${dt.getDate()} ${dt.getHours().toString().padStart(2, '0')}:${dt.getMinutes().toString().padStart(2, '0')}`;

                    logTotalWon += won;
                    if (isExam) examRewardedCount++;
                    else commonRewardedCount++;

                    if (dateStr === todayStr) {
                        todayWon += won;
                        todayCount++;
                    }

                    if (!byDateMap[dateStr]) {
                        byDateMap[dateStr] = { dateStr, won: 0, count: 0, subjects: {} };
                    }
                    byDateMap[dateStr].won += won;
                    byDateMap[dateStr].count++;
                    byDateMap[dateStr].subjects[subjectLabel] = (byDateMap[dateStr].subjects[subjectLabel] || 0) + 1;

                    if (!bySubjectMap[subjectLabel]) {
                        bySubjectMap[subjectLabel] = { subject: subjectLabel, won: 0, count: 0 };
                    }
                    bySubjectMap[subjectLabel].won += won;
                    bySubjectMap[subjectLabel].count++;

                    rewardedItems.push({
                        created_at: row.created_at,
                        dateStr,
                        timeStr,
                        won,
                        isExam,
                        subjectLabel,
                        unitLabel,
                        question: (d.question || row.content || '').trim(),
                        chosen: d.chosen || d.answer || ''
                    });
                }
            });

            rewardedItems.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
            const byDate = Object.values(byDateMap).sort((a, b) => b.dateStr.localeCompare(a.dateStr));
            const bySubject = Object.values(bySubjectMap).sort((a, b) => b.won - a.won);

            const quizCoupons = (rewardCoupons || []).filter(c => c.type === 'QUIZ_20_ANSWER');
            const pendingQuizCoupons = quizCoupons.filter(c => c.status === 'PENDING');
            const couponTotalWon = quizCoupons.length * 2000;
            const pendingCouponWon = pendingQuizCoupons.length * 2000;

            const syncedPoints = (dadAramQuizBank && typeof dadAramQuizBank.currentPoints === 'number')
                ? dadAramQuizBank.currentPoints
                : null;
            const currentPiggyWon = (syncedPoints !== null) ? syncedPoints : (logTotalWon % 2000);
            const bankBasedTotalWon = couponTotalWon + currentPiggyWon;
            const lifetimeTotalWon = Math.max(bankBasedTotalWon, logTotalWon);
            const totalRewardedExamIds = (dadAramQuizBank && Array.isArray(dadAramQuizBank.rewardedExamIds))
                ? dadAramQuizBank.rewardedExamIds.length
                : examRewardedCount;

            return {
                todayStr,
                currentPiggyWon,
                piggyPercent: Math.min(100, Math.round((currentPiggyWon / 2000) * 100)),
                todayWon,
                todayCount,
                lifetimeTotalWon,
                logTotalWon,
                quizCoupons,
                pendingQuizCoupons,
                couponTotalWon,
                pendingCouponWon,
                examRewardedCount: Math.max(examRewardedCount, totalRewardedExamIds),
                commonRewardedCount,
                byDate,
                bySubject,
                rewardedItems
            };
        }

        function openDadRewardLedger() {
            currentDadSubTab = 'study';
            renderHabitSection();
            setTimeout(() => {
                const el = document.getElementById('dad-aram-reward-ledger');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
        }

        function setDadRewardDateFilter(dateKey) {
            dadRewardDateFilter = dateKey;
            dadRewardShowAllItems = false;
            renderHabitSection();
        }

        function toggleDadRewardShowAll() {
            dadRewardShowAllItems = !dadRewardShowAllItems;
            renderHabitSection();
        }

        // 🪙 아빠 첫 화면 상단 요약 카드 (출결 탭·리포트 탭 어디서든 즉시 확인)
        function generateDadAramPiggyBannerHtml() {
            if (userNickname !== '아빠') return '';
            const ledger = computeAramRewardLedger();
            const pendingBadge = ledger.pendingQuizCoupons.length > 0
                ? `<span class="dad-piggy-pending-pill">🎟️ 미지급 쿠폰 ${ledger.pendingQuizCoupons.length}장 (${ledger.pendingCouponWon.toLocaleString()}원)</span>`
                : `<span class="dad-piggy-ok-pill">🎟️ 2,000원 쿠폰 총 ${ledger.quizCoupons.length}장</span>`;

            return `
                <div class="dad-piggy-card">
                    <div class="dad-piggy-header">
                        <div class="dad-piggy-title">🪙 아람이 문제 풀이 적립금 현황</div>
                        <div class="dad-piggy-actions">
                            ${currentDadSubTab !== 'study' ? `<button type="button" class="dad-piggy-detail-btn" onclick="openDadRewardLedger()">📜 적립 내역 보기 →</button>` : ''}
                            <button type="button" class="dad-piggy-refresh-btn" onclick="loadRecentQuizLogs()" ${isQuizLogsLoading ? 'disabled' : ''} title="적립금 새로고침">🔄</button>
                        </div>
                    </div>
                    <div class="dad-piggy-grid">
                        <div class="dad-piggy-stat highlight">
                            <div class="lbl">현재 저금통</div>
                            <div class="val">${ledger.currentPiggyWon.toLocaleString()}원</div>
                            <div class="sub">/ 2,000원 (${ledger.piggyPercent}%)</div>
                        </div>
                        <div class="dad-piggy-stat">
                            <div class="lbl">오늘 적립</div>
                            <div class="val" style="color:#059669;">+${ledger.todayWon.toLocaleString()}원</div>
                            <div class="sub">${ledger.todayCount}문제 적립</div>
                        </div>
                        <div class="dad-piggy-stat">
                            <div class="lbl">누적 총 적립</div>
                            <div class="val" style="color:#b45309;">${ledger.lifetimeTotalWon.toLocaleString()}원</div>
                            <div class="sub">쿠폰+저금통 합산</div>
                        </div>
                    </div>
                    <div class="dad-piggy-bar-track">
                        <div class="dad-piggy-bar-fill" style="width:${ledger.piggyPercent}%;"></div>
                    </div>
                    <div class="dad-piggy-foot">
                        ${pendingBadge}
                        <span style="font-size:11px; color:#92400e;">기말 ${ledger.examRewardedCount}문제 · 상식 ${ledger.commonRewardedCount}문제 적립</span>
                    </div>
                </div>
            `;
        }

        // 📜 아빠 탭 2 최상단: 아람이 적립금 상세 장부 (+50원 적립 문제만 필터링 조회)
        function generateDadAramRewardLedgerHtml() {
            if (userNickname !== '아빠') return '';
            const ledger = computeAramRewardLedger();

            const subjectChipsHtml = ledger.bySubject.length > 0
                ? ledger.bySubject.map(s => `<span class="dad-reward-subj-chip">${escapeHtml(s.subject)} <strong>+${s.won.toLocaleString()}원</strong> (${s.count})</span>`).join('')
                : `<span style="font-size:12px; color:#94a3b8;">아직 적립된 문제 기록이 없습니다.</span>`;

            const dateFiltersHtml = [
                `<button type="button" class="dad-reward-date-btn ${dadRewardDateFilter === 'ALL' ? 'active' : ''}" onclick="setDadRewardDateFilter('ALL')">전체 (${ledger.rewardedItems.length})</button>`,
                `<button type="button" class="dad-reward-date-btn ${dadRewardDateFilter === 'TODAY' ? 'active' : ''}" onclick="setDadRewardDateFilter('TODAY')">오늘 +${ledger.todayWon.toLocaleString()}원</button>`,
                ...ledger.byDate.slice(0, 7).map(day => {
                    const label = day.dateStr === ledger.todayStr ? '오늘' : `${parseInt(day.dateStr.slice(5, 7), 10)}/${parseInt(day.dateStr.slice(8, 10), 10)}`;
                    if (day.dateStr === ledger.todayStr) return '';
                    return `<button type="button" class="dad-reward-date-btn ${dadRewardDateFilter === day.dateStr ? 'active' : ''}" onclick="setDadRewardDateFilter('${day.dateStr}')">${label} (+${day.won.toLocaleString()}원)</button>`;
                })
            ].filter(Boolean).join('');

            const filteredItems = ledger.rewardedItems.filter(it => {
                if (dadRewardDateFilter === 'ALL') return true;
                if (dadRewardDateFilter === 'TODAY') return it.dateStr === ledger.todayStr;
                return it.dateStr === dadRewardDateFilter;
            });

            const filteredWon = filteredItems.reduce((sum, it) => sum + it.won, 0);
            const visibleLimit = dadRewardShowAllItems ? filteredItems.length : 20;
            const visibleItems = filteredItems.slice(0, visibleLimit);

            const itemsHtml = visibleItems.length === 0
                ? `<div style="text-align:center; padding:16px 10px; color:#94a3b8; font-size:12.5px;">선택한 기간에 +50원 적립된 문제가 없습니다.</div>`
                : visibleItems.map(it => `
                    <div class="dad-reward-item">
                        <div class="dad-reward-item-top">
                            <span class="dad-reward-item-badges">
                                <span class="dad-reward-won-pill">+${it.won}원</span>
                                <span class="dad-reward-subj-pill">${it.isExam ? '📚 ' : '🧠 '}${escapeHtml(it.subjectLabel)}${it.unitLabel ? ` · ${escapeHtml(it.unitLabel)}` : ''}</span>
                            </span>
                            <span class="dad-reward-item-time">${it.timeStr}</span>
                        </div>
                        <div class="dad-reward-item-q">${escapeHtml(it.question)}</div>
                        ${it.chosen ? `<div class="dad-reward-item-ans">⭕ 정답: ${escapeHtml(it.chosen)}</div>` : ''}
                    </div>
                `).join('');

            const pendingCouponsHtml = ledger.pendingQuizCoupons.length > 0 ? `
                <div class="dad-reward-pending-box">
                    <div style="font-size:12.5px; font-weight:bold; color:#9a3412; margin-bottom:6px;">
                        🎁 정산 대기 중인 2,000원 퀴즈 쿠폰 (${ledger.pendingQuizCoupons.length}장 · 총 ${ledger.pendingCouponWon.toLocaleString()}원)
                    </div>
                    ${ledger.pendingQuizCoupons.map(c => `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#fff; border:1px solid #fed7aa; border-radius:9px; padding:7px 9px; margin-bottom:5px;">
                            <div style="font-size:12px; color:#1e293b;">
                                <strong>${escapeHtml(c.title)}</strong>
                                <span style="color:#64748b; font-size:11px; margin-left:4px;">(${c.date} 달성)</span>
                            </div>
                            <button type="button" onclick="updateCouponStatus('${c.id}', 'CLAIMED')" style="background:#10b981; color:#fff; border:none; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:bold; cursor:pointer; flex-shrink:0;">지급완료</button>
                        </div>
                    `).join('')}
                </div>
            ` : '';

            return `
                <div class="dad-reward-ledger" id="dad-aram-reward-ledger">
                    <div class="dad-reward-ledger-header">
                        <div class="dad-reward-ledger-title">🪙 아람이 퀴즈 적립금 &amp; 상세 내역</div>
                        <button type="button" class="quiz-report-refresh-btn" onclick="loadRecentQuizLogs()" title="적립 내역 새로고침">🔄</button>
                    </div>

                    ${pendingCouponsHtml}

                    <div style="font-size:11.5px; font-weight:bold; color:#78350f; margin-bottom:5px;">📌 과목별 누적 적립 (최근 400풀이 기준)</div>
                    <div class="dad-reward-subj-row">
                        ${subjectChipsHtml}
                    </div>

                    <div style="font-size:11.5px; font-weight:bold; color:#78350f; margin:10px 0 5px;">📅 날짜별 적립 내역 필터</div>
                    <div class="dad-reward-filter-row">
                        ${dateFiltersHtml}
                    </div>

                    <div class="dad-reward-list-meta">
                        <span>선택 기간 적립: <strong>+${filteredWon.toLocaleString()}원</strong> (${filteredItems.length}문제)</span>
                        <span style="font-size:11px; color:#92400e;">+50원 적립된 정답만 표시</span>
                    </div>

                    <div class="dad-reward-list">
                        ${itemsHtml}
                    </div>

                    ${filteredItems.length > 20 ? `
                        <button type="button" class="dad-reward-more-btn" onclick="toggleDadRewardShowAll()">
                            ${dadRewardShowAllItems ? '▲ 최근 20건만 접어보기' : `▼ 전체 ${filteredItems.length}건 모두 보기`}
                        </button>
                    ` : ''}
                </div>
            `;
        }

        // 🔍 두 아이(아람 & 친구 기말고사 / 상식 퀴즈) 공동 오답(고난도 함정 문제) 추출 함수
        function getCommonTrapQuestions() {
            if (!allChildQuizLogs || allChildQuizLogs.length === 0) return [];

            const isDad = (userNickname === '아빠');
            const isHeejinParent = (userNickname === '희진부모');

            const parsedAll = allChildQuizLogs.map(l => {
                let d = {};
                try { d = JSON.parse(l.detail); } catch(e) { d = { isCorrect: false }; }
                return { ...l, parsed: d };
            });

            // 문제별로 어떤 학습자들이 풀고 틀렸는지 집계
            const qMap = {};
            parsedAll.forEach(l => {
                const isExam = (l.subject === 'EXAM_QUIZ');
                // 희진부모 화면에는 상식 퀴즈만 표시 (아람·친구 기말고사 기록 절대 미노출)
                if (isHeejinParent && isExam) return;

                const qText = (l.parsed.question || l.content || '').trim();
                const user = (l.creator || l.parsed.user || '').trim();
                if (!qText || !user) return;
                if (user === '아빠' || user === '희진부모') return;

                // 기말고사는 questionId 우선, 상식은 질문 텍스트 기준으로 키 통일
                const key = isExam
                    ? `EXAM::${l.parsed.questionId || qText}`
                    : `COMMON::${qText}`;

                if (!qMap[key]) {
                    qMap[key] = {
                        quizType: isExam ? 'EXAM' : 'COMMON',
                        examSubject: l.parsed.subject || '',
                        examUnit: l.parsed.unit || '',
                        question: qText,
                        category: isExam
                            ? `${l.parsed.subject || '기말'}${l.parsed.unit ? ' · ' + l.parsed.unit : ''}`
                            : (l.parsed.category || '상식'),
                        answer: l.parsed.answer || '',
                        explanation: l.parsed.explanation || '',
                        usersAnswered: new Set(),
                        wrongUsers: new Set(),
                        userWrongChoices: {}
                    };
                }

                qMap[key].usersAnswered.add(user);
                if (!l.parsed.isCorrect) {
                    qMap[key].wrongUsers.add(user);
                    if (!qMap[key].userWrongChoices[user] && l.parsed.chosen) {
                        qMap[key].userWrongChoices[user] = l.parsed.chosen;
                    }
                }
            });

            const commonTraps = [];
            Object.values(qMap).forEach(item => {
                if (item.quizType === 'EXAM') {
                    // 아빠 화면: 아람 & 친구 두 명 모두 틀린 기말고사 공동 오답 선별
                    if (isDad && item.wrongUsers.has('아람') && item.wrongUsers.has('친구')) {
                        commonTraps.push({
                            quizType: 'EXAM',
                            examSubject: item.examSubject,
                            examUnit: item.examUnit,
                            question: item.question,
                            category: item.category,
                            answer: item.answer,
                            explanation: item.explanation,
                            wrongCount: item.wrongUsers.size,
                            wrongUsersList: ['아람', '친구'],
                            userWrongChoices: item.userWrongChoices
                        });
                    }
                } else if (item.wrongUsers.size >= 2) {
                    // 상식 퀴즈 공동 오답 (희진부모는 희진 포함 항목만)
                    if (isHeejinParent && !item.wrongUsers.has('희진')) return;
                    if (isDad && !item.wrongUsers.has('아람')) return;
                    commonTraps.push({
                        quizType: 'COMMON',
                        examSubject: '',
                        examUnit: '',
                        question: item.question,
                        category: item.category,
                        answer: item.answer,
                        explanation: item.explanation,
                        wrongCount: item.wrongUsers.size,
                        wrongUsersList: Array.from(item.wrongUsers),
                        userWrongChoices: item.userWrongChoices
                    });
                }
            });

            // 기말고사(아람 & 친구) 공동 오답을 상단에 우선 표시
            commonTraps.sort((a, b) => {
                if (a.quizType !== b.quizType) return a.quizType === 'EXAM' ? -1 : 1;
                return b.wrongCount - a.wrongCount;
            });

            return commonTraps;
        }

        // 오답 텍스트 추출 및 모달/클립보드 복사
        let currentWrongQuizFilter = 'new'; // 'new' (이전 복습 이후 신규 오답) 또는 'all' (전체 누적 오답)

        function getLastWrongCheckedTime(child) {
            const key = `study_wrong_last_checked_${child || getTargetChild()}`;
            return localStorage.getItem(key);
        }

        function setLastWrongCheckedTime(child) {
            const key = `study_wrong_last_checked_${child || getTargetChild()}`;
            const nowIso = new Date().toISOString();
            localStorage.setItem(key, nowIso);
            return nowIso;
        }

        function getWrongQuizText(filterMode = currentWrongQuizFilter) {
            const targetChild = getTargetChild();
            const lastCheckedIso = getLastWrongCheckedTime(targetChild);

            const parsedLogs = recentQuizLogs.map(l => {
                let d = {};
                try { d = JSON.parse(l.detail); } catch(e) { d = { isCorrect: false }; }
                return { ...l, parsed: d };
            });

            const allWrongItems = parsedLogs.filter(item => !item.parsed.isCorrect);
            if (allWrongItems.length === 0) {
                return { text: null, totalCount: 0, newCount: 0, filteredItems: [] };
            }

            // 신규 오답 필터링 (lastCheckedIso 이후의 항목)
            let newWrongItems = allWrongItems;
            if (lastCheckedIso) {
                const lastTime = new Date(lastCheckedIso).getTime();
                newWrongItems = allWrongItems.filter(item => new Date(item.created_at).getTime() > lastTime);
            }

            const targetItems = (filterMode === 'new' && lastCheckedIso) ? newWrongItems : allWrongItems;

            if (targetItems.length === 0) {
                return { text: '', totalCount: allWrongItems.length, newCount: newWrongItems.length, filteredItems: [] };
            }

            const filterLabel = (filterMode === 'new' && lastCheckedIso) ? `[새로 틀린 문제만 (${targetItems.length}개)]` : `[전체 오답 누적 (${targetItems.length}개)]`;
            let text = `📝 [${targetChild}의 오답노트 모음] ${filterLabel}\n`;
            text += `기록 일시: ${new Date().toLocaleDateString('ko-KR', { year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' })}\n`;
            if (lastCheckedIso) {
                const prevD = new Date(lastCheckedIso);
                const prevStr = `${prevD.getMonth() + 1}월 ${prevD.getDate()}일 ${prevD.getHours().toString().padStart(2, '0')}:${prevD.getMinutes().toString().padStart(2, '0')}`;
                text += `이전 확인 일시: ${prevStr}\n`;
            }
            text += `--------------------------------------------------\n\n`;

            targetItems.forEach((item, idx) => {
                const p = item.parsed;
                const d = new Date(item.created_at);
                const timeStr = `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
                const tagLabel = item.subject === 'EXAM_QUIZ'
                    ? `기말/${p.subject || '과목'}${p.unit ? '·' + p.unit : ''}`
                    : (p.category || '상식');
                const elapsedNote = (typeof p.elapsedSec === 'number')
                    ? ` (소요 ${p.elapsedSec}초${p.suspectGuess ? ' · 🚨찍기 의심' : ''})`
                    : '';
                
                text += `${idx + 1}. [${tagLabel}] ${p.question || item.content}\n`;
                text += `   ❌ ${targetChild}이가 고른 답: ${p.chosen || '(미선택)'}\n`;
                text += `   ⭕ 실제 정답: ${p.answer || '(정답 미표기)'}\n`;
                if (p.explanation) {
                    text += `   💡 핵심 해설: ${p.explanation}\n`;
                }
                text += `   🕒 풀이 시간: ${timeStr}${elapsedNote}\n\n`;
            });

            text += `--------------------------------------------------\n`;
            text += `Tip: ${targetChild}와 복습할 때 정답을 바로 알려주기보다는 왜 헷갈렸는지 힌트를 주며 대화해 보세요! 💖\n`;

            return {
                text: text,
                totalCount: allWrongItems.length,
                newCount: newWrongItems.length,
                filteredItems: targetItems
            };
        }

        function openWrongQuizModal() {
            const targetChild = getTargetChild();
            const lastCheckedIso = getLastWrongCheckedTime(targetChild);
            
            // 기본 모드 결정: 이전에 확인한 기록이 있고 신규 오답이 있으면 'new', 신규 오답이 없거나 이전 기록이 없으면 'all'
            const preview = getWrongQuizText('new');
            if (preview.totalCount === 0) {
                alert(`🎉 최근 푼 문제 중 틀린 문제가 없습니다! ${targetChild}이가 아주 잘하고 있어요! 👏`);
                return;
            }

            if (lastCheckedIso && preview.newCount === 0) {
                currentWrongQuizFilter = 'all';
            } else if (lastCheckedIso) {
                currentWrongQuizFilter = 'new';
            } else {
                currentWrongQuizFilter = 'all';
            }

            renderWrongQuizModalContent();
        }

        function renderWrongQuizModalContent() {
            const targetChild = getTargetChild();
            const lastCheckedIso = getLastWrongCheckedTime(targetChild);
            const { text, totalCount, newCount } = getWrongQuizText(currentWrongQuizFilter);

            let lastCheckedStr = '확인 기록 없음';
            if (lastCheckedIso) {
                const prevD = new Date(lastCheckedIso);
                lastCheckedStr = `${prevD.getMonth() + 1}월 ${prevD.getDate()}일 ${prevD.getHours().toString().padStart(2, '0')}:${prevD.getMinutes().toString().padStart(2, '0')}`;
            }

            // 기존 모달이 이미 열려있다면 내용만 갱신
            const existingModal = document.getElementById('wrong-quiz-modal');
            if (existingModal) {
                existingModal.remove();
            }

            const modalHtml = `
                <div class="child-detail-modal" id="wrong-quiz-modal" onclick="if(event.target === this) closeWrongQuizModal()">
                    <div class="child-modal-body" style="max-width: 550px; width: 92%; box-sizing: border-box;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                            <div style="font-family:'Jua', sans-serif; font-size:18px; color:#1e293b; display:flex; align-items:center; gap:6px;">
                                <span>📋 ${targetChild} 오답노트 관리</span>
                            </div>
                            <button type="button" onclick="closeWrongQuizModal()" style="background:none; border:none; font-size:20px; color:#94a3b8; cursor:pointer;">✕</button>
                        </div>
                        
                        <!-- 이전 확인 이력 안내 -->
                        <div style="background:#f1f5f9; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12px; color:#475569; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <span>🕒 최근 복습/확인: <strong>${lastCheckedStr}</strong></span>
                            </div>
                            <span style="background:#e2e8f0; padding:2px 8px; border-radius:12px; font-weight:bold; color:#334155;">
                                ${lastCheckedIso ? `새 오답 ${newCount}개 / 누적 ${totalCount}개` : `총 ${totalCount}개 오답`}
                            </span>
                        </div>

                        <!-- 필터 선택 탭 (이전 확인 제외 vs 전체 포함) -->
                        <div style="display:flex; background:#e2e8f0; border-radius:10px; padding:3px; margin-bottom:12px; gap:4px;">
                            <button type="button" onclick="switchWrongQuizFilter('new')" style="flex:1; border:none; border-radius:8px; padding:7px 10px; font-size:13px; font-family:'Jua', sans-serif; cursor:pointer; transition:all 0.2s; ${currentWrongQuizFilter === 'new' ? 'background:#4f46e5; color:white; font-weight:bold; box-shadow:0 2px 4px rgba(79,70,229,0.3);' : 'background:transparent; color:#64748b;'}">
                                🌟 새로 틀린 것만 (${newCount}개)
                            </button>
                            <button type="button" onclick="switchWrongQuizFilter('all')" style="flex:1; border:none; border-radius:8px; padding:7px 10px; font-size:13px; font-family:'Jua', sans-serif; cursor:pointer; transition:all 0.2s; ${currentWrongQuizFilter === 'all' ? 'background:#4f46e5; color:white; font-weight:bold; box-shadow:0 2px 4px rgba(79,70,229,0.3);' : 'background:transparent; color:#64748b;'}">
                                📚 전체 오답 모두 (${totalCount}개)
                            </button>
                        </div>

                        <div style="font-size:12px; color:#64748b; margin-bottom:8px; text-align:left;">
                            ${currentWrongQuizFilter === 'new' && lastCheckedIso 
                                ? '✨ 직전 복습 이후 새로 틀린 문제만 추출했습니다.' 
                                : '📖 최근 풀이 기록 중 누적된 모든 오답 목록입니다.'}
                        </div>

                        <textarea id="wrong-quiz-textarea" readonly style="width:100%; height:230px; padding:12px; border-radius:12px; border:1.5px solid #cbd5e1; font-size:13px; font-family:monospace; line-height:1.5; resize:none; background:#f8fafc; color:#1e293b; box-sizing:border-box;">${text ? escapeHtml(text) : '(해당 조건의 오답이 없습니다. 모두 완벽히 이해했어요! 🎉)'}</textarea>

                        <!-- 액션 버튼 영역 -->
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:12px;">
                            <div style="display:flex; gap:8px;">
                                <button type="button" onclick="copyWrongQuizText()" style="flex:1; background:linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); color:white; border:none; padding:10px 14px; border-radius:12px; font-weight:bold; font-family:'Jua', sans-serif; cursor:pointer; font-size:14px; box-shadow:0 3px 10px rgba(79, 70, 229, 0.25);">
                                    📋 텍스트 복사하기
                                </button>
                                <button type="button" onclick="markWrongQuizAsChecked()" style="flex:1.1; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:white; border:none; padding:10px 14px; border-radius:12px; font-weight:bold; font-family:'Jua', sans-serif; cursor:pointer; font-size:14px; box-shadow:0 3px 10px rgba(16, 185, 129, 0.25);">
                                    ✅ 오늘 복습 완료 기록
                                </button>
                            </div>
                            <button type="button" onclick="closeWrongQuizModal()" style="width:100%; background:#e2e8f0; color:#475569; border:none; padding:8px 16px; border-radius:12px; font-weight:bold; font-family:'Jua', sans-serif; cursor:pointer; font-size:13px;">
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
        }

        function switchWrongQuizFilter(mode) {
            currentWrongQuizFilter = mode;
            renderWrongQuizModalContent();
        }

        function markWrongQuizAsChecked() {
            const targetChild = getTargetChild();
            setLastWrongCheckedTime(targetChild);
            alert(`✅ ${targetChild}의 오답 복습 완료 시간이 기록되었습니다!\n다음번에는 지금 시점 이후의 '새로 틀린 문제'만 따로 모아보실 수 있습니다.`);
            renderWrongQuizModalContent();
        }

        function closeWrongQuizModal() {
            const modal = document.getElementById('wrong-quiz-modal');
            if (modal) modal.remove();
        }

        function copyWrongQuizText() {
            const textarea = document.getElementById('wrong-quiz-textarea');
            if (!textarea || !textarea.value.trim() || textarea.value.includes('(해당 조건의 오답이 없습니다')) {
                alert("복사할 오답 내용이 없습니다.");
                return;
            }
            textarea.select();
            textarea.setSelectionRange(0, 99999);
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(textarea.value).then(() => {
                        handleCopySuccess();
                    });
                } else {
                    document.execCommand('copy');
                    handleCopySuccess();
                }
            } catch(e) {
                document.execCommand('copy');
                handleCopySuccess();
            }
        }

        function handleCopySuccess() {
            const targetChild = getTargetChild();
            if (confirm("✅ 오답노트가 클립보드에 복사되었습니다!\n\n💡 복사한 이 시점을 [복습 완료 시각]으로 기록해 둘까요?\n(확인을 누르면 다음번에는 이후의 새 오답만 골라볼 수 있습니다)")) {
                setLastWrongCheckedTime(targetChild);
                renderWrongQuizModalContent();
            }
        }

        // AI 학습 분석 & 취약점 총평 실행
        function runAiQuizAnalysis() {
            if (recentQuizLogs.length === 0) {
                const targetChild = getTargetChild();
            alert(`분석할 풀이 기록이 없습니다. ${targetChild}이가 문제를 푼 뒤 분석해 주세요!`);
                return;
            }

            isAiAnalyzing = true;
            renderHabitSection();

            setTimeout(() => {
                try {
                    const parsedLogs = recentQuizLogs.map(l => {
                        let d = {};
                        try { d = JSON.parse(l.detail); } catch(e) { d = { isCorrect: false }; }
                        return { ...l, parsed: d };
                    });

                    const totalCount = parsedLogs.length;
                    const correctCount = parsedLogs.filter(p => p.parsed.isCorrect).length;
                    const wrongCount = totalCount - correctCount;
                    const accuracy = Math.round((correctCount / totalCount) * 100);

                    // 영역별 통계 집계 (기말고사 문제는 과목·단원별로, 상식 퀴즈는 카테고리별로 정확히 분류)
                    const catMap = {};
                    let suspectGuessCount = 0;
                    let examElapsedSum = 0;
                    let examElapsedCount = 0;
                    let examLogCount = 0;

                    parsedLogs.forEach(item => {
                        const isExamLog = item.subject === 'EXAM_QUIZ';
                        if (isExamLog) examLogCount++;
                        if (item.parsed.suspectGuess) suspectGuessCount++;
                        if (isExamLog && typeof item.parsed.elapsedSec === 'number') {
                            examElapsedSum += item.parsed.elapsedSec;
                            examElapsedCount++;
                        }
                        const cat = isExamLog
                            ? `📚 기말[${item.parsed.subject || '과목'}${item.parsed.unit ? '·' + item.parsed.unit : ''}]`
                            : (item.parsed.category || '일반상식');
                        if (!catMap[cat]) catMap[cat] = { total: 0, correct: 0, wrong: 0, wrongQuestions: [] };
                        catMap[cat].total++;
                        if (item.parsed.isCorrect) {
                            catMap[cat].correct++;
                        } else {
                            catMap[cat].wrong++;
                            catMap[cat].wrongQuestions.push(item.parsed.question || item.content);
                        }
                    });

                    // 강점 및 취약 카테고리 선별
                    const catList = Object.entries(catMap).map(([cat, stats]) => ({
                        cat,
                        ...stats,
                        rate: Math.round((stats.correct / stats.total) * 100)
                    }));

                    catList.sort((a, b) => a.rate - b.rate); // 정답률 낮은 순 (취약 순)
                    const weakest = catList.filter(c => c.wrong > 0)[0] || null;
                    const strongest = [...catList].reverse().filter(c => c.rate >= 70)[0] || null;

                    // 💡 두 아이 공통 오답(함정 문제) 교차 분석
                    const commonTraps = getCommonTrapQuestions();
                    const targetChild = getTargetChild();
                    const childTrapQuestions = commonTraps.filter(t => t.wrongUsersList.includes(targetChild));
                    const scopeLabel = examLogCount > 0 ? '기말고사 대비 및 상식 퀴즈' : '상식 퀴즈';

                    // 코칭 조언 및 총평 메시지 도출
                    let evaluation = "";
                    let advice = "";

                    if (accuracy >= 85) {
                        evaluation = `🌟 대단해요! ${scopeLabel} 최근 정답률 ${accuracy}%로 핵심 개념을 아주 정확하게 이해하고 있습니다. 자신감이 높은 상태입니다.`;
                        advice = weakest
                            ? `전반적으로 매우 탄탄합니다! 틀린 소수 영역인 [${weakest.cat}](오답 ${weakest.wrong}건)만 시험 전 가볍게 한 번 더 짚어주면 완벽합니다.`
                            : `정답률이 아주 높습니다! 큰 칭찬을 해주시고, 기말고사 모의고사 모드로 실전 감각을 유지하게 도와주세요.`;
                    } else if (accuracy >= 65) {
                        evaluation = `👍 기초 이해도가 탄탄합니다 (${scopeLabel} 최근 정답률 ${accuracy}%). 헷갈리는 핵심 개념·용어에서 일부 오답이 발생하고 있습니다.`;
                        advice = weakest 
                            ? `특히 [${weakest.cat}] 영역(오답 ${weakest.wrong}건)을 집중 보강하면 점수가 가장 빠르게 올라갑니다. 기말고사 탭의 [📊 약점·복습]에서 해당 단원 오답만 다시 풀어보게 해주세요.`
                            : `전반적으로 골고루 잘 풀고 있습니다. 헷갈렸던 보기를 왜 선택했는지 아람이의 생각을 먼저 들어보는 코칭을 추천합니다.`;
                    } else {
                        evaluation = `🌱 열심히 도전 중입니다 (${scopeLabel} 최근 정답률 ${accuracy}%). 아직 낯선 단원이 있거나 문제를 끝까지 읽지 않고 답을 고르는 구간이 보입니다.`;
                        advice = weakest
                            ? `점수보다 도전한 끈기를 먼저 칭찬해 주시고, 가장 약한 [${weakest.cat}](오답 ${weakest.wrong}건)부터 해설을 소리 내어 읽으며 천천히 복습해 보세요.`
                            : `결과 점수보다는 도전한 끈기를 칭찬해 주세요. 아래 오답 텍스트를 복사해 쉬운 예시로 개념을 한 번씩 이야기 나눠보세요.`;
                    }

                    if (suspectGuessCount > 0) {
                        const avgSecText = examElapsedCount > 0 ? ` (기말 평균 풀이시간 ${Math.round(examElapsedSum / examElapsedCount)}초)` : '';
                        advice += `<br><br>🚨 <strong>[찍기 의심 경고]</strong> 최근 풀이 중 <strong>${suspectGuessCount}건</strong>이 너무 빠르게 찍은 기록으로 감지되었습니다${avgSecText}. "빨리 넘기는 것보다 한 문제씩 소리 내어 끝까지 읽고 맞히는 게 50원도 더 빨리 쌓인다"고 부드럽게 안내해 주세요!`;
                    }

                    if (childTrapQuestions.length > 0) {
                        advice += `<br><br>⚠️ <strong>[동년배 공통 고난도 함정 주의]</strong> ${childTrapQuestions.length}개 문제는 또래 친구도 함께 헷갈려 틀린 개념입니다. 아이 혼자만의 실수가 아니므로 "이 문제는 어른들도 많이 헷갈려 하는 함정 문제야!"라고 격려하며 해설을 함께 짚어주세요.`;
                    }

                    aiAnalysisResult = {
                        analyzedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
                        totalCount,
                        correctCount,
                        wrongCount,
                        accuracy,
                        catList,
                        weakest,
                        strongest,
                        commonTraps,
                        childTrapQuestions,
                        evaluation,
                        advice
                    };
                } catch(e) {
                    console.error("AI Analysis error:", e);
                    alert("분석 중 일시적인 오류가 발생했습니다.");
                } finally {
                    isAiAnalyzing = false;
                    renderHabitSection();
                }
            }, 600);
        }

        // 🚨 두 아이(아람 & 친구 등) 모두 틀린 공동 오답 주의 문제 UI 카드 생성 함수
        function generateCommonTrapsHtml() {
            const traps = getCommonTrapQuestions();
            if (!traps || traps.length === 0) return '';

            const examTrapCount = traps.filter(t => t.quizType === 'EXAM').length;
            const headerTitle = (userNickname === '아빠' && examTrapCount > 0)
                ? `아람 & 친구 공동 오답 주의 문제 (${traps.length}개 · 기말 ${examTrapCount}개)`
                : `두 아이 모두 틀린 주의 문제 (${traps.length}개)`;

            const trapItems = traps.map((t, idx) => {
                const badgeText = t.quizType === 'EXAM'
                    ? '📚 기말 공동 오답 (아람·친구)'
                    : '⚠️ 또래 공통 오답';
                const badgeStyle = t.quizType === 'EXAM'
                    ? 'color:#6d28d9; background:#ede9fe;'
                    : 'color:#ef4444; background:#fee2e2;';
                const choices = t.userWrongChoices || {};
                const choiceParts = (t.wrongUsersList || [])
                    .filter(u => choices[u])
                    .map(u => `${escapeHtml(u)}: ${escapeHtml(choices[u])}`);
                const choicesHtml = choiceParts.length > 0
                    ? `<div style="font-size:11.5px; color:#b91c1c; margin-top:2px;">❌ 고른 오답 — ${choiceParts.join(' / ')}</div>`
                    : '';
                return `
                    <div style="background:#fff; border-left:4px solid ${t.quizType === 'EXAM' ? '#7c3aed' : '#ef4444'}; border-radius:8px; padding:10px 12px; margin-bottom:8px; box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
                            <span style="font-size:11px; font-weight:bold; ${badgeStyle} padding:2px 8px; border-radius:6px;">${badgeText}</span>
                            <span style="font-size:11px; color:#64748b; font-weight:bold;">${escapeHtml(t.category)}</span>
                        </div>
                        <div style="font-size:13px; font-weight:bold; color:#1e293b; margin-bottom:4px; line-height:1.4; white-space:pre-line;">
                            ${idx + 1}. ${escapeHtml(t.question)}
                        </div>
                        ${choicesHtml}
                        <div style="font-size:12px; color:#059669; font-weight:bold; margin-top:2px;">
                            ⭕ 실제 정답: ${escapeHtml(t.answer)}
                        </div>
                        ${t.explanation ? `<div style="font-size:11px; color:#64748b; margin-top:4px; background:#f8fafc; padding:5px 8px; border-radius:6px;">💡 핵심 해설: ${escapeHtml(t.explanation)}</div>` : ''}
                    </div>
                `;
            }).join('');

            return `
                <div style="background:linear-gradient(135deg, #fff1f2 0%, #f5f3ff 100%); border:1.5px solid #c4b5fd; border-radius:14px; padding:14px 16px; margin-bottom:14px; box-shadow:0 2px 8px rgba(124,58,237,0.10);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                        <div style="font-size:14px; font-weight:bold; color:#5b21b6; display:flex; align-items:center; gap:6px;">
                            <span>🔥</span> <strong>${headerTitle}</strong>
                        </div>
                        <span style="font-size:11px; color:#7c3aed; font-weight:bold;">시험 전 집중 체크!</span>
                    </div>
                    <div style="font-size:12px; color:#4c1d95; line-height:1.5; margin-bottom:10px;">
                        두 학생이 각자 풀었음에도 <strong>함께 틀린 고난도 함정 문제</strong>입니다. 학교 시험에서도 헷갈리기 쉬운 핵심 포인트이니 꼭 한 번 더 짚어주세요! 💖
                    </div>
                    <div style="margin-top:6px;">
                        ${trapItems}
                    </div>
                </div>
            `;
        }

        function generateQuizReportHtml() {
            const totalCount = recentQuizLogs.length;
            let correctCount = 0;
            let wrongCount = 0;
            let suspectGuessCount = 0;
            let examElapsedSum = 0;
            let examElapsedCount = 0;
            const examSubjectStats = {};

            const parsedLogs = recentQuizLogs.map(l => {
                let d = {};
                try { d = JSON.parse(l.detail); } catch(e) { d = { isCorrect: false }; }
                if (d.isCorrect) correctCount++;
                else wrongCount++;
                if (d.suspectGuess) suspectGuessCount++;
                if (l.subject === 'EXAM_QUIZ') {
                    const subj = d.subject || '기타';
                    if (!examSubjectStats[subj]) examSubjectStats[subj] = { total: 0, correct: 0 };
                    examSubjectStats[subj].total++;
                    if (d.isCorrect) examSubjectStats[subj].correct++;
                    if (typeof d.elapsedSec === 'number') {
                        examElapsedSum += d.elapsedSec;
                        examElapsedCount++;
                    }
                }
                return { ...l, parsed: d };
            });

            const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

            const examSubjKeys = Object.keys(examSubjectStats);
            let examSummaryHtml = '';
            if (userNickname === '아빠' && typeof EXAM_QUIZ_POOL !== 'undefined' && Array.isArray(EXAM_QUIZ_POOL) && EXAM_QUIZ_POOL.length > 0) {
                const poolBySubj = {};
                EXAM_QUIZ_POOL.forEach(q => {
                    poolBySubj[q.subject] = (poolBySubj[q.subject] || 0) + 1;
                });
                const allSubjs = Object.keys(poolBySubj);
                const solvedIdsBySubj = {};
                const wrongActiveBySubj = {};
                const latestByQ = {};
                [...parsedLogs].reverse().forEach(item => {
                    if (item.subject !== 'EXAM_QUIZ') return;
                    const p = item.parsed || {};
                    const subj = p.subject;
                    const qKey = p.questionId || p.question;
                    if (!subj || !qKey) return;
                    if (!solvedIdsBySubj[subj]) solvedIdsBySubj[subj] = new Set();
                    solvedIdsBySubj[subj].add(qKey);
                    latestByQ[`${subj}|||${qKey}`] = !!p.isCorrect;
                });
                Object.keys(latestByQ).forEach(k => {
                    if (!latestByQ[k]) {
                        const subj = k.split('|||')[0];
                        wrongActiveBySubj[subj] = (wrongActiveBySubj[subj] || 0) + 1;
                    }
                });
                const avgProg = allSubjs.reduce((sum, s) => sum + ((solvedIdsBySubj[s]?.size || 0) / Math.max(1, poolBySubj[s])), 0) / Math.max(1, allSubjs.length);
                const scored = allSubjs.map(s => {
                    const total = poolBySubj[s];
                    const attempted = solvedIdsBySubj[s]?.size || 0;
                    const st = examSubjectStats[s] || { total: 0, correct: 0 };
                    const acc = st.total > 0 ? Math.round((st.correct / st.total) * 100) : null;
                    const activeWrong = wrongActiveBySubj[s] || 0;
                    const prog = attempted / Math.max(1, total);
                    const need = Math.max(4, Math.round((1 - prog) * 42 + Math.max(0, avgProg - prog) * 52 + (acc !== null ? ((100 - acc) / 100) * 56 : 26) + (activeWrong / Math.max(1, total)) * 42));
                    const tag = (acc !== null && acc < 75) || activeWrong >= 2 ? '약점 집중' : (prog + 0.10 < avgProg || (attempted === 0 && avgProg > 0.03) ? '진도 보충' : (acc !== null && acc >= 88 ? '안정' : '균형'));
                    return { subject: s, total, attempted, acc, activeWrong, need, tag };
                });
                const needSum = scored.reduce((sum, x) => sum + x.need, 0) || 1;
                scored.sort((a, b) => b.need - a.need);
                const weightChips = scored.map(x => {
                    const pct = Math.max(5, Math.round((x.need / needSum) * 100));
                    const cls = x.tag === '약점 집중' ? 'weak' : (x.tag === '안정' ? 'good' : '');
                    const accTxt = x.acc !== null ? `${x.acc}%` : '미풀이';
                    return `<span class="quiz-exam-subj-chip ${cls}">🤖 ${escapeHtml(x.subject)} <strong>${pct}%</strong> · ${x.tag} (${x.attempted}/${x.total}, ${accTxt})</span>`;
                }).join('');
                examSummaryHtml += `
                    <div style="background:#f5f3ff; border:1px solid #ddd6fe; border-radius:12px; padding:9px 10px; margin-bottom:8px;">
                        <div style="font-size:11.5px; font-weight:bold; color:#5b21b6; margin-bottom:6px;">🎯 현재 AI 자동 출제 비중 (과목 균형 · 약점 실시간 조정)</div>
                        <div class="quiz-exam-subject-row" style="margin:0;">${weightChips}</div>
                    </div>
                `;
            } else if (examSubjKeys.length > 0) {
                const chips = examSubjKeys.map(subj => {
                    const st = examSubjectStats[subj];
                    const rate = Math.round((st.correct / st.total) * 100);
                    const cls = rate >= 80 ? 'good' : (rate < 65 ? 'weak' : '');
                    return `<span class="quiz-exam-subj-chip ${cls}">📚 ${escapeHtml(subj)} ${rate}% (${st.correct}/${st.total})</span>`;
                }).join('');
                examSummaryHtml += `<div class="quiz-exam-subject-row">${chips}</div>`;
            }
            if (suspectGuessCount > 0 || examElapsedCount > 0) {
                const avgSec = examElapsedCount > 0 ? Math.round(examElapsedSum / examElapsedCount) : null;
                const avgText = avgSec !== null ? `기말 평균 풀이시간 ${avgSec}초` : '';
                const guessText = suspectGuessCount > 0 ? `🚨 찍기 의심 ${suspectGuessCount}건` : '✅ 찍기 의심 없음';
                examSummaryHtml += `<div class="quiz-guess-alert-bar">${guessText}${avgText ? ` · ⏱️ ${avgText}` : ''}</div>`;
            }

            let logItemsHtml = '';
            if (parsedLogs.length === 0) {
                logItemsHtml = `
                    <div style="text-align:center; padding:18px; color:#94a3b8; font-size:13px; font-family:'Jua', sans-serif;">
                        아직 ${getTargetChild()}이가 푼 퀴즈 기록이 없습니다. 문제를 풀면 여기에 실시간으로 기록됩니다! 💖
                    </div>
                `;
            } else {
                logItemsHtml = parsedLogs.slice(0, 80).map(item => {
                    const p = item.parsed;
                    const isCor = !!p.isCorrect;
                    const isExam = item.subject === 'EXAM_QUIZ';
                    const dateObj = new Date(item.created_at);
                    const timeStr = `${dateObj.getMonth() + 1}월 ${dateObj.getDate()}일 ${dateObj.getHours().toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}`;
                    const mainTag = isExam
                        ? (isCor ? `📚 기말[${escapeHtml(p.subject || '')}] ⭕ 정답${p.rewardedWon ? ' (+50원)' : ''}` : `📚 기말[${escapeHtml(p.subject || '')}] ❌ 오답`)
                        : (isCor ? '⭕ 정답 (+50원)' : '❌ 오답');
                    const elapsedBadge = (typeof p.elapsedSec === 'number')
                        ? `<span class="quiz-time-badge">⏱️ ${p.elapsedSec}초</span>`
                        : '';
                    const guessBadge = p.suspectGuess
                        ? `<span class="quiz-guess-badge">🚨 찍기 의심</span>`
                        : '';
                    const qLabel = isExam
                        ? `${p.unit || p.subject || '기말'}`
                        : (p.category || '상식');

                    return `
                        <div class="quiz-log-item ${isCor ? 'correct' : 'wrong'}">
                            <div class="quiz-log-top">
                                <span class="quiz-log-tag">${mainTag}${elapsedBadge}${guessBadge}</span>
                                <span class="quiz-log-time">🕒 ${timeStr}</span>
                            </div>
                            <div class="quiz-log-question">
                                [${escapeHtml(qLabel)}] ${escapeHtml(p.question || item.content)}
                            </div>
                            <div class="quiz-log-detail">
                                ${isCor 
                                    ? `선택한 정답: <span class="correct-choice">${escapeHtml(p.chosen || p.answer)}</span>`
                                    : `선택한 오답: <span class="wrong-choice">${escapeHtml(p.chosen)}</span> / 실제 정답: <span class="correct-choice">${escapeHtml(p.answer)}</span>`
                                }
                                ${!isCor && p.explanation ? `<div style="margin-top:4px; font-size:11px; color:#64748b;">💡 해설: ${escapeHtml(p.explanation)}</div>` : ''}
                            </div>
                        </div>
                    `;
                }).join('');
            }

            // AI 분석 결과 카드 HTML
            let aiBoxHtml = '';
            if (isAiAnalyzing) {
                aiBoxHtml = `
                    <div class="quiz-ai-analysis-card loading">
                        <div style="font-size:14px; font-weight:bold; color:#6366f1; margin-bottom:4px;">🤖 AI가 ${getTargetChild()}의 풀이 데이터를 꼼꼼히 분석하고 있습니다...</div>
                        <div style="font-size:12px; color:#94a3b8;">오답 패턴, 취약 카테고리, 맞춤형 칭찬 코칭 팁을 도출하는 중입니다.</div>
                    </div>
                `;
            } else if (aiAnalysisResult) {
                const r = aiAnalysisResult;
                const catBadges = r.catList.map(c => `
                    <div class="quiz-cat-badge ${c.wrong > 0 ? (c.rate < 60 ? 'bad' : 'warn') : 'good'}">
                        <strong>${escapeHtml(c.cat)}</strong> ${c.rate}% (${c.correct}/${c.total})
                    </div>
                `).join('');

                aiBoxHtml = `
                    <div class="quiz-ai-analysis-card">
                        <div class="quiz-ai-header">
                            <div class="quiz-ai-title">🤖 AI 학습 진단 & 학부모 맞춤 코칭 리포트</div>
                            <span class="quiz-ai-time">분석 시각: ${r.analyzedAt}</span>
                        </div>
                        <div class="quiz-ai-body">
                            <div class="quiz-ai-section">
                                <div class="quiz-ai-sec-title">📌 종합 진단 총평</div>
                                <div class="quiz-ai-sec-desc">${r.evaluation}</div>
                            </div>

                            <div class="quiz-ai-section">
                                <div class="quiz-ai-sec-title">📊 영역별 성취도</div>
                                <div class="quiz-cat-list">${catBadges}</div>
                            </div>

                            ${r.weakest ? `
                            <div class="quiz-ai-section highlight-weak">
                                <div class="quiz-ai-sec-title">⚠️ 취약 영역 주의보: [${escapeHtml(r.weakest.cat)}]</div>
                                <div class="quiz-ai-sec-desc">${r.weakest.total}문제 중 ${r.weakest.wrong}문제를 틀렸습니다. 헷갈려 한 문제들을 오답노트로 복습하면 실력이 쑥쑥 늘어납니다!</div>
                            </div>
                            ` : ''}

                            <div class="quiz-ai-section highlight-advice">
                                <div class="quiz-ai-sec-title">💡 아빠를 위한 맞춤 코칭 가이드</div>
                                <div class="quiz-ai-sec-desc">${r.advice}</div>
                            </div>
                        </div>
                    </div>
                `;
            }

            return `
                <div class="quiz-report-card">
                    <div class="quiz-report-header">
                        <div class="quiz-report-title">
                            <span>📊 ${getTargetChild()}의 퀴즈 풀이 & 오답노트 리포트</span>
                        </div>
                        <div class="quiz-report-actions">
                            <button type="button" class="quiz-report-btn secondary" onclick="openWrongQuizModal()" title="틀린 문제만 텍스트로 모아보기">📋 오답 텍스트</button>
                            <button type="button" class="quiz-report-btn primary" onclick="runAiQuizAnalysis()" title="AI 정오답 및 취약점 분석">🤖 AI 분석</button>
                            <button type="button" class="quiz-report-refresh-btn" onclick="loadRecentQuizLogs()" title="최근 풀이 새로고침">🔄</button>
                        </div>
                    </div>

                    <div class="quiz-stat-summary-row">
                        <div class="quiz-stat-box">
                            <div class="label">총 풀이 문제</div>
                            <div class="val" style="color:#6366f1;">${totalCount}개</div>
                        </div>
                        <div class="quiz-stat-box">
                            <div class="label">정답 / 오답</div>
                            <div class="val" style="color:#10b981;">${correctCount} / <span style="color:#ef4444;">${wrongCount}</span></div>
                        </div>
                        <div class="quiz-stat-box">
                            <div class="label">정답률</div>
                            <div class="val" style="color:#f59e0b;">${accuracy}%</div>
                        </div>
                    </div>

                    ${userNickname === '아빠' ? `
                        <div class="exam-workbook-bar" style="margin:0 0 12px; padding:8px 11px; border-radius:11px; background:#f8fafc; border:1px solid #cbd5e1;">
                            <span class="exam-wb-label" style="color:#334155;">🖨️ 아람·친구 A4 인쇄 워크북</span>
                            <div class="exam-wb-links">
                                <a href="english_workbook.html" target="_blank" rel="noopener" class="exam-wb-link eng">📘 영어 워크북</a>
                                <a href="math_workbook.html" target="_blank" rel="noopener" class="exam-wb-link math">📐 수학 워크북</a>
                                <a href="hanmun_final_workbook.html" target="_blank" rel="noopener" class="exam-wb-link hanmun">📜 한문 워크북</a>
                            </div>
                        </div>
                        <div class="exam-workbook-bar" style="margin:0 0 12px; padding:8px 11px; border-radius:11px; background:#eff6ff; border:1.5px solid #93c5fd;">
                            <span class="exam-wb-label" style="color:#1e3a8a;">📊 아람 학습 데이터 분석표 &amp; 오늘 2+1 워크북 (실시간 A4 인쇄)</span>
                            <div class="exam-wb-links">
                                <button type="button" class="exam-wb-link report-print-chip" onclick="printExamAnalysisReport(true)">🖨️ 📊 정밀 분석표 (약점·사각지대) A4</button>
                                <button type="button" class="exam-wb-link wb-print-chip" onclick="printDailyWorkbookFromDad('today')">🖨️ 📓 오늘 2+1 맞춤 워크북 A4</button>
                                <button type="button" class="exam-wb-link wb-alt-chip" onclick="printDailyWorkbookFromDad('next')">🔄 다른 2+1 세트 A4</button>
                                <button type="button" class="exam-wb-link wb-check-chip" onclick="openDadWorkbookManager()">✅ 종이 정복 체크</button>
                            </div>
                        </div>
                        <div class="exam-workbook-bar" style="margin:0 0 12px; padding:8px 11px; border-radius:11px; background:#fff7ed; border:1px solid #fdba74;">
                            <span class="exam-wb-label" style="color:#c2410c;">🔥 D-1 시험 전날 1장 필승 요약 인쇄 (아람 오답 포함)</span>
                            <div class="exam-wb-links">
                                <button type="button" class="exam-wb-link d1-print-chip" onclick="printD1CheatSheet(0, true)">1일차 국어·과학</button>
                                <button type="button" class="exam-wb-link d1-print-chip" onclick="printD1CheatSheet(1, true)">2일차 역사·영어</button>
                                <button type="button" class="exam-wb-link d1-print-chip" onclick="printD1CheatSheet(2, true)">3일차 수학·한문</button>
                            </div>
                        </div>
                    ` : ''}

                    ${examSummaryHtml}

                    ${generateCommonTrapsHtml()}

                    ${aiBoxHtml}

                    <div style="font-size:12px; font-weight:bold; color:#475569; margin-bottom:8px; margin-top:14px; display:flex; justify-content:space-between; align-items:center;">
                        <span>📝 최근 풀이 상세 내역 (최근 80개):</span>
                        <span style="font-size:11px; color:#94a3b8; font-weight:normal;">틀린 문제는 붉은색 라벨</span>
                    </div>
                    <div class="quiz-log-list">
                        ${logItemsHtml}
                    </div>
                </div>
            `;
        }


        function switchDadSubTab(subTab) {
            currentDadSubTab = subTab;
            renderHabitSection();
        }

        function renderHabitSection() {
            const container = document.getElementById('habit-container');
            if (!container) return;

            if (userNickname === '희진부모') {
                renderHeejinParentView(container);
            } else if (userNickname === '희진') {
                container.innerHTML = `<div style="text-align:center; padding:30px; font-family:'Jua', sans-serif; color:#64748b;">${isExamModeActive() ? '희진이는 상식 퀴즈 · 기말고사 대비 전용 모드입니다. 😊' : '희진이는 상식 퀴즈 · 복습 전용 모드입니다. 😊'}</div>`;
            } else if (userNickname === '친구') {
                container.innerHTML = '';
                container.style.display = 'none';
            } else if (userNickname === '아빠' && !isDadPreviewMode) {
                renderDadHabitView(container);
            } else {
                renderChildHabitView(container);
            }
        }

        // 🌟 희진 학부모 전용 뷰: 아람이네 출결/약속/과제/일정은 철저히 차단하고 오직 희진이 퀴즈 리포트만 깔끔하게 노출
        function renderHeejinParentView(container) {
            container.innerHTML = `
                <div class="habit-content-card" style="margin-bottom:18px;">
                    <div class="habit-header">
                        <div class="habit-title">👩‍👧 희진이 퀴즈 &amp; 기말 학습 관리</div>
                        <div class="habit-subtitle">희진이가 푼 상식·기말고사 퀴즈 정오답 현황 및 AI 취약점 분석 리포트입니다. 💖</div>
                    </div>
                    <!-- 📊 희진이 퀴즈 풀이 &amp; 오답 리포트 -->
                    ${generateQuizReportHtml()}
                </div>
            `;
        }

        function renderDadHabitView(container) {
            const existing = habitRecordsMap[selectedHabitDate];
            const hasRecord = !!existing;
            const stats = getMonthlyHabitStats(habitCalYear, habitCalMonth);

            // 출결 버튼 활성화 상태
            const isOntimeActive = (draftAttendance === 'ON_TIME') ? 'active-ontime' : '';
            const isLateActive = (draftAttendance === 'LATE') ? 'active-late' : '';
            const isEarlyActive = (draftAttendance === 'EARLY_LEAVE') ? 'active-early' : '';
            const isAbsentActive = (draftAttendance === 'ABSENT') ? 'active-absent' : '';
            const isHolidayActive = (draftAttendance === 'HOLIDAY') ? 'active-holiday' : '';

            // 공부 여부 활성화 상태
            const isStudyActive = (draftEveningStudy === true) ? 'active-study' : '';
            const isNoStudyActive = (draftEveningStudy === false) ? 'active-nostudy' : '';

            // 공부 태도 활성화 상태 (공부한 날)
            const isAttExcellent = (draftStudyAttitude === 'EXCELLENT') ? 'active-study' : '';
            const isAttGood = (draftStudyAttitude === 'GOOD') ? 'active-ontime' : '';
            const isAttPoor = (draftStudyAttitude === 'NEEDS_FOCUS') ? 'active-late' : '';

            // 못한 날 사유 활성화 상태 (공부 쉼/못함)
            const isR_Sick = (draftAbsenceReason === 'REST_SICK') ? 'active-sick' : '';
            const isR_Exam = (draftAbsenceReason === 'REST_EXAM') ? 'active-exam' : '';
            const isR_Travel = (draftAbsenceReason === 'REST_TRAVEL') ? 'active-travel' : '';
            const isR_Fatigue = (draftAbsenceReason === 'REST_FATIGUE') ? 'active-nostudy' : '';
            const isR_Custom = (draftAbsenceReason === 'REST_CUSTOM') ? 'active-late' : '';

            // 과제 목록 HTML 생성
            let assignmentsHtml = '';
            if (draftAssignments.length === 0) {
                assignmentsHtml = `<div style="font-size:12px; color:#94a3b8; text-align:center; padding:10px;">등록된 과제가 없습니다. 아래에서 숙제를 내주세요! ✍️</div>`;
            } else {
                draftAssignments.forEach((task, idx) => {
                    assignmentsHtml += `
                        <div class="task-item ${task.done ? 'completed' : ''}">
                            <input type="checkbox" class="task-checkbox" ${task.done ? 'checked' : ''} onchange="toggleAssignment(${idx})">
                            <span class="task-text">${escapeHtml(task.text)}</span>
                            ${task.dueDate ? `<span class="task-due-badge">~${task.dueDate.slice(5)}까지</span>` : ''}
                            <button type="button" class="task-del-btn" onclick="deleteAssignment(${idx})" title="과제 삭제">✕</button>
                        </div>
                    `;
                });
            }

            // 약속 목록 HTML 생성
            let promisesHtml = '';
            if (draftPromises.length === 0) {
                promisesHtml = `<div style="font-size:12px; color:#94a3b8; text-align:center; padding:10px;">아람이와 함께 지키기로 한 약속을 적어보세요! 🤝</div>`;
            } else {
                draftPromises.forEach((prom, idx) => {
                    promisesHtml += `
                        <div class="task-item ${prom.done ? 'completed' : ''}">
                            <input type="checkbox" class="task-checkbox" ${prom.done ? 'checked' : ''} onchange="togglePromise(${idx})">
                            <span class="task-text">🤙 ${escapeHtml(prom.text)}</span>
                            <button type="button" class="task-del-btn" onclick="deletePromise(${idx})" title="약속 삭제">✕</button>
                        </div>
                    `;
                });
            }

            let html = `
                <div class="habit-header">
                    <div class="habit-title">👨‍👧 아람이 출결·생활·학습 코칭 관리</div>
                    <div class="habit-subtitle">매일 출결, 생활 습관, 공부 태도 및 과제·약속을 꼼꼼하게 챙겨주세요! 💖</div>
                    <button onclick="toggleDadPreview(true)" style="margin-top:10px; background:linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%); color:white; border:none; padding:6px 14px; border-radius:14px; font-size:13px; font-weight:bold; cursor:pointer; font-family:'Jua', sans-serif; box-shadow:0 2px 6px rgba(0,0,0,0.1);">👀 아람이 화면(달력) 미리보기</button>
                </div>

                <!-- 아빠 관리자 2단 탭: [📅 출결·생활·과제 관리] vs [📊 퀴즈 리포트 & 보상] -->
                <div class="dad-subnav-container">
                    <button type="button" class="dad-subnav-btn ${currentDadSubTab === 'life' ? 'active' : ''}" onclick="switchDadSubTab('life')">
                        <span>📋</span> 출결 · 생활 · 과제 코칭
                    </button>
                    <button type="button" class="dad-subnav-btn ${currentDadSubTab === 'study' ? 'active' : ''}" onclick="switchDadSubTab('study')">
                        <span>📊</span> 퀴즈 리포트 &amp; 보상 관리
                    </button>
                </div>

                <!-- 👀 학생 3명(아람·희진·친구) 최근 접속 & 풀이 현황 (아빠 전용) -->
                ${generateStudentAccessCardHtml()}

                <!-- 🪙 아람이 문제 풀이 적립금 요약 배너 (아빠 전용 · 첫 화면 즉시 노출) -->
                ${generateDadAramPiggyBannerHtml()}

                ${currentDadSubTab === 'life' ? `
                <!-- ================= 탭 1: 출결 & 생활 & 공부 태도 & 과제 (날짜별 통합 기록) ================= -->
                <!-- 🎯 아빠가 준 특별 미션 & 과제 카드 (아람이 화면) -->
                ${generateChildMissionBoxHtml()}

                <!-- 주요 일정 & D-Day 카드 -->
                ${generateScheduleCardHtml(true)}

                <!-- 날짜 선택 바 -->
                <div class="habit-date-bar">
                    <button class="habit-date-btn" onclick="stepHabitDate(-1)">◀ 어제</button>
                    <div class="habit-date-center">
                        <input type="date" class="habit-date-picker" id="habit-date-input" value="${selectedHabitDate}" onchange="changeHabitDate(this.value)">
                        <span style="font-size:12px; color:#ff758c; font-weight:bold; font-family:'Nunito', sans-serif;">${formatFriendlyDate(selectedHabitDate)}</span>
                    </div>
                    <div style="display:flex; gap:4px; flex-shrink:0;">
                        <button class="habit-date-btn" onclick="setHabitDateToToday()">오늘 📅</button>
                        <button class="habit-date-btn" onclick="stepHabitDate(1)">내일 ▶</button>
                    </div>
                </div>

                <!-- 1) 출결 관리 (정상, 지각, 조퇴, 결석, 주말/휴일) -->
                <div class="habit-form-group">
                    <div class="habit-form-label">
                        <span>⏰ 학교 출결 상태</span>
                        <span style="font-size:12px; color:#94a3b8; font-weight:normal;">(클릭하여 선택/해제)</span>
                    </div>
                    <div class="habit-toggle-grid" style="grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));">
                        <button type="button" class="habit-toggle-btn ${isOntimeActive}" onclick="setHabitAttendance('ON_TIME')">
                            <span>☀️</span> 정상 출석
                        </button>
                        <button type="button" class="habit-toggle-btn ${isLateActive}" onclick="setHabitAttendance('LATE')">
                            <span>⏰</span> 지각
                        </button>
                        <button type="button" class="habit-toggle-btn ${isEarlyActive}" onclick="setHabitAttendance('EARLY_LEAVE')">
                            <span>🚪</span> 조퇴
                        </button>
                        <button type="button" class="habit-toggle-btn ${isAbsentActive}" onclick="setHabitAttendance('ABSENT')">
                            <span>🚫</span> 결석
                        </button>
                        <button type="button" class="habit-toggle-btn ${isHolidayActive}" onclick="setHabitAttendance('HOLIDAY')">
                            <span>🏖️</span> 주말/휴일
                        </button>
                    </div>

                    <!-- 1-A) 결석 또는 조퇴 시 사유 작성 영역 -->
                    ${(draftAttendance === 'ABSENT' || draftAttendance === 'EARLY_LEAVE') ? `
                    <div class="coaching-section" style="background:#fff1f2; border:1.5px solid #fecdd3; margin-top:10px;">
                        <div class="coaching-section-title" style="color:#b91c1c;">
                            <span>${draftAttendance === 'ABSENT' ? '🚫 결석 사유 기록' : '🚪 조퇴 사유 기록'}</span>
                            <span style="font-size:11px; font-weight:normal; color:#dc2626;">사유 유형과 상세 내용을 기록해주세요</span>
                        </div>
                        <div class="habit-toggle-grid" style="grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); margin-bottom:10px;">
                            <button type="button" class="habit-toggle-btn ${draftAttendanceReason === 'SICK' ? (draftAttendance === 'EARLY_LEAVE' ? 'active-early' : 'active-absent') : ''}" onclick="setAttendanceReason('SICK')">
                                <span>🤒</span> 질병/감기 (병결)
                            </button>
                            <button type="button" class="habit-toggle-btn ${draftAttendanceReason === 'EXPERIENCE' ? (draftAttendance === 'EARLY_LEAVE' ? 'active-early' : 'active-absent') : ''}" onclick="setAttendanceReason('EXPERIENCE')">
                                <span>✈️</span> 체험/가정학습
                            </button>
                            <button type="button" class="habit-toggle-btn ${draftAttendanceReason === 'FAMILY' ? (draftAttendance === 'EARLY_LEAVE' ? 'active-early' : 'active-absent') : ''}" onclick="setAttendanceReason('FAMILY')">
                                <span>💐</span> 경조사/가족일
                            </button>
                            <button type="button" class="habit-toggle-btn ${draftAttendanceReason === 'CUSTOM' ? (draftAttendance === 'EARLY_LEAVE' ? 'active-early' : 'active-absent') : ''}" onclick="setAttendanceReason('CUSTOM')">
                                <span>✏️</span> 기타 사유
                            </button>
                        </div>
                        <input type="text" id="attendance-reason-input" class="habit-memo-input" style="background:white; border:1px solid #fda4af;" placeholder="${draftAttendance === 'ABSENT' ? '결석' : '조퇴'} 사유 상세 (예: 독감으로 인한 병원 진료 및 가정보육, 진료확인서 제출 예정)" value="${escapeHtml(draftAttendanceReasonText)}" oninput="draftAttendanceReasonText = this.value" maxlength="80">
                    </div>
                    ` : ''}
                </div>

                <!-- 2) 오늘 공부 진행 여부 & 공부 태도 평가 (날짜별 기록) -->
                <div class="habit-form-group" style="margin-top:14px;">
                    <div class="habit-form-label">
                        <span>📖 ${formatFriendlyDate(selectedHabitDate)} 공부 진행 여부</span>
                        <span style="font-size:12px; color:#94a3b8; font-weight:normal;">(공부한 날 vs 쉼/못한 날)</span>
                    </div>
                    <div class="habit-toggle-grid" style="grid-template-columns: 1fr 1fr;">
                        <button type="button" class="habit-toggle-btn ${isStudyActive}" onclick="setHabitEveningStudy(true)">
                            <span>✨</span> 오늘 공부 완료! 👑
                        </button>
                        <button type="button" class="habit-toggle-btn ${isNoStudyActive}" onclick="setHabitEveningStudy(false)">
                            <span>💤</span> 오늘 공부 쉼 / 못함
                        </button>
                    </div>
                </div>

                <!-- 2-A) 공부한 날: 태도 평가 & 퀘스트 체크 -->
                ${draftEveningStudy === true ? `
                <div class="coaching-section" style="background:#f0fdf4; border-color:#bbf7d0;">
                    <div class="coaching-section-title" style="color:#166534;">
                        <span>🌟 공부한 날 태도 평가</span>
                        <span style="font-size:11px; font-weight:normal; color:#15803d;">오늘 공부 몰입도는 어땠나요?</span>
                    </div>
                    <div class="habit-toggle-grid" style="grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));">
                        <button type="button" class="habit-toggle-btn ${isAttExcellent}" onclick="setHabitStudyAttitude('EXCELLENT')">
                            <span>🌟</span> 최고! (집중 만점)
                        </button>
                        <button type="button" class="habit-toggle-btn ${isAttGood}" onclick="setHabitStudyAttitude('GOOD')">
                            <span>😊</span> 보통 (성실하게 완수)
                        </button>
                        <button type="button" class="habit-toggle-btn ${isAttPoor}" onclick="setHabitStudyAttitude('NEEDS_FOCUS')">
                            <span>🥱</span> 집중 부족 (딴짓/피곤)
                        </button>
                    </div>
                    <!-- 2-A-2) 정시 시작 & 몰입 퀘스트 스탬프 토글 -->
                    <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #bbf7d0;">
                        <div style="font-size:12px; font-weight:bold; color:#15803d; margin-bottom:6px;">🎯 정시 시작 &amp; 몰입 퀘스트 체크 (5회 달성 시 편의점 쿠폰/맛있는 간식 선물!)</div>
                        <div class="habit-toggle-grid" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="habit-toggle-btn ${draftFocusOnTime ? 'active-ontime' : ''}" onclick="toggleFocusOnTime()">
                                <span>⏰</span> 정시 시작 / 시간 엄수
                            </button>
                            <button type="button" class="habit-toggle-btn ${draftFocusDeep ? 'active-study' : ''}" onclick="toggleFocusDeep()">
                                <span>🌟</span> 집중 몰입 완료
                            </button>
                        </div>
                    </div>
                </div>
                ` : ''}

                <!-- 2-B) 못한 날: 사유 관리 (공부 쉼/못함 선택 시 표시) -->
                ${draftEveningStudy === false ? `
                <div class="coaching-section" style="background:#fff1f2; border-color:#fecdd3;">
                    <div class="coaching-section-title" style="color:#9f1239;">
                        <span>📝 공부 못한 날 사유 관리</span>
                        <span style="font-size:11px; font-weight:normal; color:#be123c;">사유를 선택하고 메모를 남겨주세요</span>
                    </div>
                    <div class="habit-toggle-grid" style="grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); margin-bottom:10px;">
                        <button type="button" class="habit-toggle-btn ${isR_Sick}" onclick="setHabitAbsenceReason('REST_SICK')">
                            <span>🤒</span> 감기/병원
                        </button>
                        <button type="button" class="habit-toggle-btn ${isR_Exam}" onclick="setHabitAbsenceReason('REST_EXAM')">
                            <span>📝</span> 시험/수행
                        </button>
                        <button type="button" class="habit-toggle-btn ${isR_Travel}" onclick="setHabitAbsenceReason('REST_TRAVEL')">
                            <span>✈️</span> 가족행사
                        </button>
                        <button type="button" class="habit-toggle-btn ${isR_Fatigue}" onclick="setHabitAbsenceReason('REST_FATIGUE')">
                            <span>😴</span> 피로/컨디션
                        </button>
                        <button type="button" class="habit-toggle-btn ${isR_Custom}" onclick="setHabitAbsenceReason('REST_CUSTOM')">
                            <span>✏️</span> 기타 사유
                        </button>
                    </div>
                    <input type="text" id="habit-reason-text" class="habit-memo-input" style="background:white;" placeholder="구체적인 사유를 적어주세요 (예: 치과 진료 후 휴식, 친척 결혼식)" value="${escapeHtml(draftReasonText)}" oninput="draftReasonText = this.value" maxlength="80">
                </div>
                ` : ''}

                <!-- 3) 내준 과제 관리 (Assignments) -->
                <div class="coaching-section">
                    <div class="coaching-section-title">
                        <span>📝 내준 과제 (숙제 체크)</span>
                        <span style="font-size:11px; color:#64748b; font-weight:normal;">완료 시 체크박스 클릭</span>
                    </div>
                    <div class="task-list" id="assignment-list">
                        ${assignmentsHtml}
                    </div>
                    <div class="task-input-row task-input-row-with-date">
                        <input type="text" id="new-assignment-input" class="task-input" placeholder="새 과제 입력 (예: 수학 익힘책 20~24p 풀기)" onkeydown="if(event.key==='Enter') addAssignment()">
                        <div class="task-input-subrow">
                            <input type="date" id="new-assignment-date" class="task-date-input" title="마감일">
                            <button type="button" class="task-add-btn" onclick="addAssignment()">과제 추가</button>
                        </div>
                    </div>
                </div>

                <!-- 4) 함께 하기로 한 약속 (Commitments) -->
                <div class="coaching-section">
                    <div class="coaching-section-title">
                        <span>🤝 함께 하기로 한 약속</span>
                        <span style="font-size:11px; color:#64748b; font-weight:normal;">서로 약속한 실천 사항</span>
                    </div>
                    <div class="task-list" id="promise-list">
                        ${promisesHtml}
                    </div>
                    <div class="task-input-row">
                        <input type="text" id="new-promise-input" class="task-input" placeholder="함께할 약속 입력 (예: 자기 전 가방 미리 싸놓기)" onkeydown="if(event.key==='Enter') addPromise()">
                        <button type="button" class="task-add-btn" onclick="addPromise()">약속 추가</button>
                    </div>
                </div>

                <!-- 5) 칭찬 메모 / 응원 한마디 -->
                <div class="habit-form-group" style="margin-top:16px;">
                    <div class="habit-form-label">
                        <span>💌 아람이에게 전할 응원 한마디 / 코칭 피드백</span>
                    </div>
                    <input type="text" id="habit-memo-input" class="habit-memo-input" placeholder="예: 약속한 과제를 스스로 먼저 끝낸 아람이 최고야! 💕" value="${escapeHtml(draftMemo)}" oninput="draftMemo = this.value" maxlength="80">
                </div>

                <!-- 저장 및 삭제 액션 바 -->
                <div class="habit-action-bar">
                    <button type="button" id="habit-save-btn" class="habit-save-btn" onclick="saveHabitRecord()">
                        💾 ${hasRecord ? '출결·공부태도 기록 수정하기' : '출결·공부태도 기록 저장하기'} 💖
                    </button>
                    ${hasRecord ? `<button type="button" class="habit-delete-btn" onclick="deleteHabitRecord()" title="기록 삭제">🗑️ 삭제</button>` : ''}
                </div>

                <!-- 주간 달력 스트립 (기본 1주일 단위) -->
                ${generateHabitWeekStripHtml(true)}

                <!-- 필요할 때만 월간 달력 전체보기 토글 버튼 -->
                <div style="text-align:center; margin-top:16px;">
                    <button type="button" class="habit-toggle-month-btn" onclick="toggleHabitMonthCalendar()">
                        ${isHabitMonthExpanded ? '▲ 월간 달력 접기' : '📅 월간 달력 전체보기 ▾'}
                    </button>
                </div>

                <!-- 월간 달력 (펼쳤을 때만 표시) -->
                ${isHabitMonthExpanded ? `
                <div id="habit-dad-month-section" style="margin-top:14px;">
                    <div style="margin-top:10px; padding-top:14px; border-top: 1px dashed #ffd1dc;">
                        <div style="font-family:'Jua', sans-serif; font-size:15px; color:#2d3436; text-align:center;">
                            📊 ${habitCalYear}년 ${habitCalMonth + 1}월 현황 요약
                        </div>
                        <div class="habit-stats-row">
                            <div class="habit-stat-badge">
                                <div class="habit-stat-label">☀️ 정상 등교</div>
                                <div class="habit-stat-value" style="color:#059669;">${stats.onTimeCount}일</div>
                            </div>
                            <div class="habit-stat-badge">
                                <div class="habit-stat-label">⏰ 지각</div>
                                <div class="habit-stat-value" style="color:#ef4444;">${stats.lateCount}일</div>
                            </div>
                            ${stats.earlyLeaveCount > 0 ? `
                            <div class="habit-stat-badge">
                                <div class="habit-stat-label">🚪 조퇴</div>
                                <div class="habit-stat-value" style="color:#f97316;">${stats.earlyLeaveCount}일</div>
                            </div>
                            ` : ''}
                            ${stats.absentCount > 0 ? `
                            <div class="habit-stat-badge">
                                <div class="habit-stat-label">🚫 결석</div>
                                <div class="habit-stat-value" style="color:#dc2626;">${stats.absentCount}일</div>
                            </div>
                            ` : ''}
                            <div class="habit-stat-badge highlight">
                                <div class="habit-stat-label">📖 저녁 공부 완료</div>
                                <div class="habit-stat-value" style="color:#6366f1;">${stats.studyCount}일</div>
                            </div>
                        </div>
                    </div>
                    ${generateHabitCalendarHtml(habitCalYear, habitCalMonth, true)}
                </div>
                ` : ''}
                ` : `
                <!-- ================= 탭 2: 퀴즈 리포트 & 보상 관리 ================= -->
                <!-- 🪙 아람이 퀴즈 적립금 & 상세 내역 장부 (아빠 전용) -->
                ${generateDadAramRewardLedgerHtml()}

                <!-- 📊 아람이 퀴즈 풀이 & 오답 리포트 (아빠 화면) -->
                ${generateQuizReportHtml()}

                <!-- 퀘스트 & 보상 쿠폰 관리 섹션 (아빠 화면) -->
                ${renderDadRewardManagerHtml()}
                `}
            `;

            container.innerHTML = html;
        }

                function getActiveTasksAndPromises() {
            // 모든 날짜의 기록을 순회하며 미완료된(done: false) 과제와 약속을 수집
            const uncompletedAssignments = [];
            const uncompletedPromises = [];
            const seenTaskIds = new Set();
            const seenPromiseIds = new Set();

            // 1. 현재 선택된 날짜의 draft 항목 우선
            draftAssignments.forEach(t => {
                if (!seenTaskIds.has(t.text)) {
                    seenTaskIds.add(t.text);
                    uncompletedAssignments.push(t);
                }
            });
            draftPromises.forEach(p => {
                if (!seenPromiseIds.has(p.text)) {
                    seenPromiseIds.add(p.text);
                    uncompletedPromises.push(p);
                }
            });

            // 2. 다른 날짜들의 기록에서 아직 완료 안 된 과제/약속도 함께 취합
            const sortedDates = Object.keys(habitRecordsMap).sort().reverse();
            sortedDates.forEach(dateStr => {
                const rec = habitRecordsMap[dateStr];
                if (rec) {
                    if (Array.isArray(rec.assignments)) {
                        rec.assignments.forEach(t => {
                            if (!t.done && !seenTaskIds.has(t.text)) {
                                seenTaskIds.add(t.text);
                                uncompletedAssignments.push(t);
                            }
                        });
                    }
                    if (Array.isArray(rec.promises)) {
                        rec.promises.forEach(p => {
                            if (!p.done && !seenPromiseIds.has(p.text)) {
                                seenPromiseIds.add(p.text);
                                uncompletedPromises.push(p);
                            }
                        });
                    }
                }
            });

            // 기본 필수 미션이 없으면 '오답노트 만들 시험지 가져오기' 자동 보장
            if (uncompletedAssignments.length === 0 && !seenTaskIds.has('오답노트 만들 시험지 가져오기')) {
                uncompletedAssignments.push({
                    id: Date.now(),
                    text: '오답노트 만들 시험지 가져오기',
                    dueDate: '',
                    done: false
                });
            }

            return {
                assignments: uncompletedAssignments,
                promises: uncompletedPromises
            };
        }

        function generateChildMissionBoxHtml() {
            const { assignments, promises } = getActiveTasksAndPromises();

            if (assignments.length === 0 && promises.length === 0) {
                return '';
            }

            let taskItemsHtml = '';
            assignments.forEach((task, idx) => {
                taskItemsHtml += `
                    <div class="child-task-card ${task.done ? 'done' : ''}">
                        <div class="child-task-left">
                            <span class="child-task-icon">${task.done ? '✅' : '📌'}</span>
                            <div class="child-task-text-wrap">
                                <span class="child-task-title ${task.done ? 'completed' : ''}">${escapeHtml(task.text)}</span>
                                ${task.dueDate ? `<span class="child-task-due">~${task.dueDate.slice(5)} 마감</span>` : ''}
                            </div>
                        </div>
                        <span class="child-task-status-badge ${task.done ? 'done' : 'ing'}">
                            ${task.done ? '완료 🎉' : '진행 중 ⏳'}
                        </span>
                    </div>
                `;
            });

            let promiseItemsHtml = '';
            promises.forEach((p, idx) => {
                promiseItemsHtml += `
                    <div class="child-task-card ${p.done ? 'done' : ''}">
                        <div class="child-task-left">
                            <span class="child-task-icon">${p.done ? '🤝' : '🌱'}</span>
                            <div class="child-task-text-wrap">
                                <span class="child-task-title ${p.done ? 'completed' : ''}">${escapeHtml(p.text)}</span>
                            </div>
                        </div>
                        <span class="child-task-status-badge ${p.done ? 'done' : 'ing'}">
                            ${p.done ? '실천 완료! 💖' : '약속 지키기 ✨'}
                        </span>
                    </div>
                `;
            });

            return `
                <div class="child-mission-container">
                    <div class="child-mission-header">
                        <div class="child-mission-title">
                            <span>🎯 아빠가 준 오늘의 특별 미션 & 과제</span>
                        </div>
                        <span class="child-mission-count">미션 ${assignments.length + promises.length}개</span>
                    </div>

                    ${assignments.length > 0 ? `
                        <div class="child-mission-subtitle">📝 실천 과제 (숙제/미션)</div>
                        <div class="child-task-list">${taskItemsHtml}</div>
                    ` : ''}

                    ${promises.length > 0 ? `
                        <div class="child-mission-subtitle" style="margin-top:10px;">🤝 아빠와 한 소중한 약속</div>
                        <div class="child-task-list">${promiseItemsHtml}</div>
                    ` : ''}
                </div>
            `;
        }


        function renderChildHabitView(container) {
            const todayStr = getLocalDateStr(new Date());
            const todayRecord = habitRecordsMap[todayStr];
            const stats = getMonthlyHabitStats(habitCalYear, habitCalMonth);
            const streak = calculateStudyStreak();

            let previewBanner = '';
            if (userNickname === '아빠' && isDadPreviewMode) {
                previewBanner = `
                    <div style="background:#eef2ff; border:2px solid #818cf8; border-radius:16px; padding:10px; margin-bottom:16px; text-align:center;">
                        <span style="font-size:13px; color:#3730a3; font-weight:bold;">[아이(아람이) 화면 미리보기 모드입니다]</span><br>
                        <button onclick="toggleDadPreview(false)" style="margin-top:6px; background:#4f46e5; color:white; border:none; padding:5px 14px; border-radius:10px; font-size:13px; font-weight:bold; cursor:pointer; font-family:'Jua', sans-serif;">✏️ 아빠 체크 화면으로 돌아가기</button>
                    </div>
                `;
            }

            // 아침 출결 상태 박스
            let attendanceHtml = '';
            if (todayRecord && todayRecord.attendance === 'ON_TIME') {
                attendanceHtml = `
                    <div class="child-item-box ontime">
                        <div class="child-item-icon">☀️</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결</div>
                            <div class="child-item-text">지각 안 함! 멋지게 정시 등교 완료 ✨ (칭찬해요!)</div>
                        </div>
                    </div>
                `;
            } else if (todayRecord && todayRecord.attendance === 'LATE') {
                attendanceHtml = `
                    <div class="child-item-box late">
                        <div class="child-item-icon">⏰</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결</div>
                            <div class="child-item-text">오늘은 조금 늦었어요! 내일은 10분 일찍 출발해봐요 💪</div>
                        </div>
                    </div>
                `;
            } else if (todayRecord && todayRecord.attendance === 'EARLY_LEAVE') {
                let earlyReason = getAttendanceReasonLabel(todayRecord.attendance_reason, todayRecord.attendance_reason_text);
                attendanceHtml = `
                    <div class="child-item-box late" style="border-left-color:#f97316;">
                        <div class="child-item-icon">🚪</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결 (조퇴)</div>
                            <div class="child-item-text">오늘 조퇴했어요.${earlyReason ? ` [사유: ${escapeHtml(earlyReason)}]` : ''} 푹 쉬고 건강 회복해요! 토닥토닥 🧡</div>
                        </div>
                    </div>
                `;
            } else if (todayRecord && todayRecord.attendance === 'ABSENT') {
                let absReason = getAttendanceReasonLabel(todayRecord.attendance_reason, todayRecord.attendance_reason_text);
                attendanceHtml = `
                    <div class="child-item-box late" style="border-left-color:#ef4444; background:#fef2f2;">
                        <div class="child-item-icon">🚫</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결 (결석)</div>
                            <div class="child-item-text">오늘 결석했어요.${absReason ? ` [사유: ${escapeHtml(absReason)}]` : ''} 컨디션 관리 잘하고 푹 쉬어요! 🌿</div>
                        </div>
                    </div>
                `;
            } else if (todayRecord && todayRecord.attendance === 'HOLIDAY') {
                attendanceHtml = `
                    <div class="child-item-box holiday">
                        <div class="child-item-icon">🏖️</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결</div>
                            <div class="child-item-text">즐거운 주말 / 휴일이에요! 푹 쉬고 재충전해요 😊</div>
                        </div>
                    </div>
                `;
            } else {
                attendanceHtml = `
                    <div class="child-item-box waiting">
                        <div class="child-item-icon">⏳</div>
                        <div class="child-item-content">
                            <div class="child-item-title">학교 출결</div>
                            <div class="child-item-text">오늘 출석 체크 대기 중이에요 😊</div>
                        </div>
                    </div>
                `;
            }

            // 저녁 공부 상태 박스
            let studyHtml = '';
            const todayStudyInfo = getStudyStatusInfo(todayRecord ? todayRecord.evening_study : null);
            if (todayStudyInfo) {
                studyHtml = `
                    <div class="child-item-box ${todayStudyInfo.childClass}">
                        <div class="child-item-icon">${todayStudyInfo.icon}</div>
                        <div class="child-item-content">
                            <div class="child-item-title">${todayStudyInfo.childTitle}</div>
                            <div class="child-item-text">${todayStudyInfo.childText}</div>
                        </div>
                    </div>
                `;
            } else {
                studyHtml = `
                    <div class="child-item-box waiting">
                        <div class="child-item-icon">⏳</div>
                        <div class="child-item-content">
                            <div class="child-item-title">저녁 공부</div>
                            <div class="child-item-text">저녁 공부 체크 대기 중이에요 🌙</div>
                        </div>
                    </div>
                `;
            }

            // 칭찬 메모
            let memoHtml = '';
            if (todayRecord && todayRecord.memo) {
                memoHtml = `
                    <div class="child-memo-box">
                        💌 아빠의 응원: "${escapeHtml(todayRecord.memo)}" 💖
                    </div>
                `;
            }

            let html = `
                ${previewBanner}
                <div class="habit-header">
                    <div class="habit-title">🌟 나의 매일 출석 & 열공 현황판 🌟</div>
                    <div class="habit-subtitle">아빠가 매일 응원하며 챙겨주시는 나의 출석과 공부 기록이에요! 💖</div>
                </div>

                <!-- 오늘의 현황 카드 -->
                <div class="child-today-card">
                    <div class="child-today-header">
                        <div class="child-today-date">📅 오늘: ${formatFriendlyDate(todayStr)}</div>
                        <span style="font-size:12px; background:#ffe4e8; color:#ff758c; padding:3px 8px; border-radius:10px; font-weight:bold;">실시간</span>
                    </div>
                    ${attendanceHtml}
                    ${studyHtml}
                    ${memoHtml}
                </div>

                <!-- 주요 일정 & D-Day 카드 -->
                ${generateScheduleCardHtml(false)}

                <!-- 아람이 보물상자 & 보상 플랜 (퀘스트 & 인벤토리) -->
                ${generateChildRewardBoxHtml()}

                <!-- 주간 달력 스트립 (생활패턴에 맞춘 1주일 단위 기본 뷰) -->
                ${generateHabitWeekStripHtml(false)}

                <!-- 성취 요약 뱃지 -->
                <div class="habit-stats-row" style="margin-top:16px;">
                    <div class="habit-stat-badge highlight">
                        <div class="habit-stat-label">🏆 이번 달 저녁 공부</div>
                        <div class="habit-stat-value" style="color:#6366f1;">${stats.studyCount}일</div>
                    </div>
                    <div class="habit-stat-badge">
                        <div class="habit-stat-label">☀️ 정시 등교</div>
                        <div class="habit-stat-value" style="color:#059669;">${stats.onTimeCount}일</div>
                    </div>
                    <div class="habit-stat-badge">
                        <div class="habit-stat-label">🔥 연속 열공</div>
                        <div class="habit-stat-value" style="color:#f59e0b;">${streak}일째!</div>
                    </div>
                </div>

                <!-- 필요할 때만 월간 달력 전체보기 토글 버튼 -->
                <div style="text-align:center; margin-top:16px;">
                    <button type="button" class="habit-toggle-month-btn" onclick="toggleHabitMonthCalendar()">
                        ${isHabitMonthExpanded ? '▲ 월간 달력 접기' : '📅 이번 달 전체 달력 보기 ▾'}
                    </button>
                </div>

                <!-- 월간 달력 (펼쳤을 때만 표시) -->
                ${isHabitMonthExpanded ? `
                <div id="child-habit-month-section" style="margin-top:14px;">
                    ${generateHabitCalendarHtml(habitCalYear, habitCalMonth, false)}
                </div>
                ` : ''}
            `;

            container.innerHTML = html;
        }

        function generateHabitCalendarHtml(year, month, isDad) {
            const monthNames = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
            const firstDay = new Date(year, month, 1).getDay();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const todayStr = getLocalDateStr(new Date());

            let html = `
                <div class="habit-calendar-wrap">
                    <div class="habit-cal-nav">
                        <button type="button" class="habit-cal-btn" onclick="changeHabitCalMonth(-1)">◀ 이전 달</button>
                        <div class="habit-cal-title">📅 ${year}년 ${monthNames[month]}</div>
                        <button type="button" class="habit-cal-btn" onclick="changeHabitCalMonth(1)">다음 달 ▶</button>
                    </div>
                    <div class="habit-cal-grid">
                        <div class="habit-cal-weekday sun">일</div>
                        <div class="habit-cal-weekday">월</div>
                        <div class="habit-cal-weekday">화</div>
                        <div class="habit-cal-weekday">수</div>
                        <div class="habit-cal-weekday">목</div>
                        <div class="habit-cal-weekday">금</div>
                        <div class="habit-cal-weekday sat">토</div>
            `;

            for (let i = 0; i < firstDay; i++) {
                html += `<div class="habit-cal-day other-month"></div>`;
            }

            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isToday = (dateStr === todayStr);
                const isSelected = (isDad && dateStr === selectedHabitDate);
                const rec = habitRecordsMap[dateStr];

                let badgesHtml = '';
                if (rec) {
                    if (rec.attendance === 'ON_TIME') badgesHtml += '<span title="정상 등교">☀️</span>';
                    else if (rec.attendance === 'LATE') badgesHtml += '<span title="지각">⏰</span>';
                    else if (rec.attendance === 'EARLY_LEAVE') {
                        const earlyInfo = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                        badgesHtml += `<span title="조퇴${earlyInfo ? ` (${escapeHtml(earlyInfo)})` : ''}">🚪</span>`;
                    } else if (rec.attendance === 'ABSENT') {
                        const absInfo = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                        badgesHtml += `<span title="결석${absInfo ? ` (${escapeHtml(absInfo)})` : ''}">🚫</span>`;
                    } else if (rec.attendance === 'HOLIDAY') badgesHtml += '<span title="휴일/주말">🏖️</span>';

                    const studyInfo = getStudyStatusInfo(rec.evening_study);
                    if (studyInfo) {
                        badgesHtml += `<span title="${studyInfo.title}">${studyInfo.badge}</span>`;
                    }

                    if (rec.memo) badgesHtml += '<span title="아빠 응원">💌</span>';
                }

                const dayEvents = getSchedulesForDate(dateStr);
                if (dayEvents && dayEvents.length > 0) {
                    dayEvents.forEach(ev => {
                        badgesHtml += `<span title="일정: ${escapeHtml(ev.title)}">${ev.icon}</span>`;
                    });
                }

                const clickHandler = isDad 
                    ? `changeHabitDate('${dateStr}')` 
                    : `showChildDayDetail('${dateStr}')`;

                html += `
                    <div class="habit-cal-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" onclick="${clickHandler}" title="${dateStr}">
                        <div class="habit-cal-day-num">${day}</div>
                        <div class="habit-cal-badges">${badgesHtml}</div>
                    </div>
                `;
            }

            const totalCells = firstDay + daysInMonth;
            const remainder = totalCells % 7;
            if (remainder > 0) {
                for (let i = 0; i < 7 - remainder; i++) {
                    html += `<div class="habit-cal-day other-month"></div>`;
                }
            }

            html += `
                    </div>
                    <div style="font-size:11px; color:#888; text-align:center; margin-top:10px;">
                        ☀️ 정상등교 · ⏰ 지각 · 🚪 조퇴 · 🚫 결석 · 🏖️ 주말/휴일 · 📖 저녁공부 · 📝 수행평가 · 🤒 질병 · ✈️ 여행 · 💤 휴식 · 💌 응원 · 🗓️ 주요일정
                    </div>
                </div>
            `;
            return html;
        }

        function getMonthlyHabitStats(year, month) {
            const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
            let onTimeCount = 0;
            let lateCount = 0;
            let earlyLeaveCount = 0;
            let absentCount = 0;
            let holidayCount = 0;
            let studyCount = 0;

            Object.keys(habitRecordsMap).forEach(dateStr => {
                if (dateStr.startsWith(prefix)) {
                    const rec = habitRecordsMap[dateStr];
                    if (rec.attendance === 'ON_TIME') onTimeCount++;
                    else if (rec.attendance === 'LATE') lateCount++;
                    else if (rec.attendance === 'EARLY_LEAVE') earlyLeaveCount++;
                    else if (rec.attendance === 'ABSENT') absentCount++;
                    else if (rec.attendance === 'HOLIDAY') holidayCount++;

                    if (rec.evening_study === true) studyCount++;
                }
            });

            return { onTimeCount, lateCount, earlyLeaveCount, absentCount, holidayCount, studyCount };
        }

        function calculateStudyStreak() {
            let streak = 0;
            let checkDate = new Date();
            const todayStr = getLocalDateStr(checkDate);
            const todayRec = habitRecordsMap[todayStr];
            
            if (todayRec && todayRec.evening_study === true) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1);
            } else {
                checkDate.setDate(checkDate.getDate() - 1);
            }

            for (let i = 0; i < 60; i++) {
                const dStr = getLocalDateStr(checkDate);
                const rec = habitRecordsMap[dStr];
                if (rec && rec.evening_study === true) {
                    streak++;
                    checkDate.setDate(checkDate.getDate() - 1);
                } else {
                    break;
                }
            }
            return streak;
        }

        // 1) 정시 시작 & 몰입 퀘스트 스탬프 계산 (총 유효 스탬프 수)
        function getFocusStampCount() {
            let count = 0;
            Object.keys(habitRecordsMap).forEach(dStr => {
                const rec = habitRecordsMap[dStr];
                if (rec && rec.focus_ontime && rec.focus_deep) {
                    count++;
                }
            });
            return count;
        }

        // 2) 2주 퍼펙트 출결 퀘스트 연속일 수 계산 (최근 14일 연속 무결석·무지각·무조퇴)
        function getPerfectAttendanceStreak() {
            let streak = 0;
            let checkDate = new Date();
            // 오늘 날짜부터 역순으로 확인
            for (let i = 0; i < 60; i++) {
                const dStr = getLocalDateStr(checkDate);
                const rec = habitRecordsMap[dStr];
                const dayOfWeek = checkDate.getDay(); // 0: 일, 6: 토
                const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

                if (rec) {
                    if (rec.attendance === 'ON_TIME' || (isWeekend && rec.attendance === 'HOLIDAY')) {
                        streak++;
                    } else if (rec.attendance === 'LATE' || rec.attendance === 'ABSENT' || rec.attendance === 'EARLY_LEAVE') {
                        break;
                    } else if (isWeekend) {
                        streak++; // 주말 미기록은 연속 유지
                    } else if (i === 0) {
                        // 오늘 아직 미체크면 이전 날부터 계산
                    } else {
                        break;
                    }
                } else if (isWeekend) {
                    streak++; // 기록 없어도 주말은 기본 통과
                } else if (i === 0) {
                    // 오늘 미체크인 경우 통과
                } else {
                    break;
                }
                checkDate.setDate(checkDate.getDate() - 1);
            }
            return Math.min(streak, 14);
        }

        // 3) 쿠폰 자동 발급 및 상태 체크 함수
        async function checkAndGrantRewards() {
            if (!userNickname) return;
            const focusCount = getFocusStampCount();
            const earnedFocusCoupons = Math.floor(focusCount / 5);
            const currentFocusCoupons = rewardCoupons.filter(c => c.type === 'FOCUS_5_STAMP');

            let updatedAny = false;
            // 도장 5개마다 쿠폰 1장씩 발급
            for (let i = currentFocusCoupons.length; i < earnedFocusCoupons; i++) {
                const newCouponId = `REWARD_FOCUS_${Date.now()}_${i + 1}`;
                const couponData = {
                    title: questConfig.focusRewardTitle || '🏪 편의점 3,000원 상품권',
                    type: 'FOCUS_5_STAMP',
                    rewardDesc: questConfig.focusRewardDesc || '정시 시작 & 몰입 퀘스트 5회 달성 축하 선물! 💖 (또는 아람이가 원하는 3,000원 간식 선물!) 🍰',
                    date: getLocalDateStr(new Date()),
                    status: 'PENDING', // PENDING (지급 대기) -> CLAIMED (아이가 부모님께 수령 완료) -> USED (맛있게 사용 완료)
                    created_at: new Date().toISOString()
                };

                try {
                    const { error } = await supabaseClient
                        .from('study_words')
                        .insert([{
                            word: newCouponId,
                            meaning: JSON.stringify(couponData),
                            subject: 'CHILD_REWARD',
                            category: '아람',
                            example: userNickname || '시스템'
                        }]);

                    if (!error) {
                        rewardCoupons.unshift({ id: newCouponId, ...couponData });
                        updatedAny = true;
                    }
                } catch(e) {
                    console.error("Grant focus reward error:", e);
                }
            }

            // 14일 퍼펙트 출결 골드 티켓
            const perfectStreak = getPerfectAttendanceStreak();
            const hasGoldTicket = rewardCoupons.some(c => c.type === 'PERFECT_ATTEND_14');
            if (perfectStreak >= 14 && !hasGoldTicket) {
                const goldCouponId = `REWARD_GOLD_${Date.now()}`;
                const goldData = {
                    title: questConfig.goldRewardTitle || '🏖️ 1일 학습 자유 휴식권 (골드 티켓)',
                    type: 'PERFECT_ATTEND_14',
                    rewardDesc: questConfig.goldRewardDesc || '2주 퍼펙트 출결(14일 무결석·무지각·무조퇴) 대기록 달성 보상! 👑',
                    date: getLocalDateStr(new Date()),
                    status: 'PENDING',
                    created_at: new Date().toISOString()
                };

                try {
                    const { error } = await supabaseClient
                        .from('study_words')
                        .insert([{
                            word: goldCouponId,
                            meaning: JSON.stringify(goldData),
                            subject: 'CHILD_REWARD',
                            category: '아람',
                            example: userNickname || '시스템'
                        }]);

                    if (!error) {
                        rewardCoupons.unshift({ id: goldCouponId, ...goldData });
                        updatedAny = true;
                    }
                } catch(e) {
                    console.error("Grant gold reward error:", e);
                }
            }

            return updatedAny;
        }

        // 아이 또는 아빠가 쿠폰 상태 변경 (수령 완료 / 사용 완료)
        async function updateCouponStatus(couponId, newStatus) {
            const coupon = rewardCoupons.find(c => c.id === couponId);
            if (!coupon) return;

            const oldStatus = coupon.status;
            coupon.status = newStatus;
            if (newStatus === 'CLAIMED') coupon.claimedAt = new Date().toISOString();
            if (newStatus === 'USED') coupon.usedAt = new Date().toISOString();

            try {
                await supabaseClient
                    .from('study_words')
                    .upsert({
                        word: coupon.id,
                        meaning: JSON.stringify(coupon),
                        subject: 'CHILD_REWARD',
                        category: '아람',
                        example: userNickname || '아람'
                    }, { onConflict: 'word' });

                confetti({
                    particleCount: 120,
                    spread: 80,
                    origin: { y: 0.6 },
                    colors: ['#ffc3a0', '#ffafbd', '#f6d365', '#fda085', '#84fab0']
                });

                renderHabitSection();
            } catch(e) {
                console.error("Update coupon status error:", e);
                coupon.status = oldStatus;
                alert("상태 저장 중 오류가 발생했습니다.");
            }
        }

        // 아이 화면 '보물상자 & 보상 플랜' HTML 생성
        function generateChildRewardBoxHtml() {
            const focusCount = getFocusStampCount();
            const currentCycleStamps = focusCount % 5;
            const remainingToNextCoupon = 5 - currentCycleStamps;
            const perfectStreak = getPerfectAttendanceStreak();
            const remainingToGold = Math.max(0, 14 - perfectStreak);
            const perfectPercent = Math.min(100, Math.round((perfectStreak / 14) * 100));

            // 스탬프 5칸 시각화
            let stampSlotsHtml = '';
            for (let i = 1; i <= 5; i++) {
                if (i <= currentCycleStamps) {
                    stampSlotsHtml += `<div class="quest-stamp-slot active" title="달성 완료!">⭐</div>`;
                } else {
                    stampSlotsHtml += `<div class="quest-stamp-slot empty" title="도전 중">${i}</div>`;
                }
            }

            // 인벤토리 쿠폰 목록 HTML
            let couponsHtml = '';
            if (rewardCoupons.length === 0) {
                couponsHtml = `<div style="text-align:center; color:#94a3b8; font-size:13px; padding:16px 0;">아직 획득한 보상 티켓이 없어요.<br>매일 정시 시작과 출결을 지키면 반짝이는 티켓이 생겨요! 🎁</div>`;
            } else {
                couponsHtml = rewardCoupons.map(coupon => {
                    let statusBadge = '';
                    let actionBtn = '';

                    if (coupon.status === 'PENDING') {
                        statusBadge = `<span class="coupon-status-badge pending">🎁 지급 대기</span>`;
                        actionBtn = `<button type="button" class="coupon-action-btn claim-btn" onclick="updateCouponStatus('${coupon.id}', 'CLAIMED')">✅ 부모님께 수령 완료!</button>`;
                    } else if (coupon.status === 'CLAIMED') {
                        statusBadge = `<span class="coupon-status-badge claimed">보관 중 (수령완료)</span>`;
                        actionBtn = `<button type="button" class="coupon-action-btn use-btn" onclick="updateCouponStatus('${coupon.id}', 'USED')">🎉 맛있게 사용 완료!</button>`;
                    } else if (coupon.status === 'USED') {
                        statusBadge = `<span class="coupon-status-badge used">✨ 사용 완료</span>`;
                        actionBtn = `<div style="font-size:12px; color:#10b981; font-weight:bold; margin-top:6px;">기분 좋은 보상 완료! 💖</div>`;
                    }

                    const isGold = (coupon.type === 'PERFECT_ATTEND_14');
                    return `
                        <div class="reward-coupon-card ${isGold ? 'gold' : ''}">
                            <div class="coupon-header">
                                <div class="coupon-title">${escapeHtml(coupon.title)}</div>
                                ${statusBadge}
                            </div>
                            <div class="coupon-desc">${escapeHtml(coupon.rewardDesc || '')}</div>
                            <div class="coupon-meta">발급일: ${coupon.date || ''}</div>
                            <div class="coupon-actions">${actionBtn}</div>
                        </div>
                    `;
                }).join('');
            }

            return `
                <div class="child-reward-box">
                    <div class="child-reward-title">
                        <span>🎁 아람이의 보물상자 &amp; 보상 플랜 💎</span>
                    </div>
                    <div class="child-reward-subtitle">
                        열심히 달성하면 멋진 선물 티켓이 지급돼요! ✨
                    </div>

                    <!-- 퀘스트 진행 상태 -->
                    <div class="quest-card-grid">
                        <!-- 퀘스트 1: 정시 시작 & 몰입 -->
                        <div class="quest-card">
                            <div class="quest-card-header">
                                <span class="quest-badge">퀘스트 1</span>
                                <span class="quest-tag-highlight">도장 5개 모으면 즉시 발급!</span>
                            </div>
                            <div class="quest-name">🎯 정시 시작 + 집중 몰입 퀘스트</div>
                            <div class="quest-mission-desc">
                                📌 <strong>미션:</strong> 아빠와 약속한 시간에 딱 맞춰 공부를 시작하고, 집중해서 끝내기!
                            </div>
                            
                            <!-- 획득할 선물 안내 배너 -->
                            <div class="quest-reward-banner">
                                <div class="reward-banner-label">🎁 달성 시 받는 선물:</div>
                                <div class="reward-banner-title">${escapeHtml(questConfig.focusRewardTitle)}</div>
                                ${questConfig.focusRewardDesc ? `<div class="reward-banner-desc">${escapeHtml(questConfig.focusRewardDesc)}</div>` : ''}
                            </div>

                            <div class="quest-stamps-row">
                                ${stampSlotsHtml}
                            </div>
                            <div class="quest-progress-txt">
                                도장 <strong>${currentCycleStamps} / 5</strong>개 달성 
                                <span style="color:#e11d48; font-weight:bold;">(앞으로 ${remainingToNextCoupon}개 남음!)</span>
                            </div>
                        </div>

                        <!-- 퀘스트 2: 2주 퍼펙트 출결 -->
                        <div class="quest-card gold-border">
                            <div class="quest-card-header">
                                <span class="quest-badge gold">퀘스트 2 (대기록)</span>
                                <span class="quest-tag-highlight gold">14일 연속 달성!</span>
                            </div>
                            <div class="quest-name">🔥 2주 퍼펙트 출결 퀘스트</div>
                            <div class="quest-mission-desc">
                                📌 <strong>미션:</strong> 14일 동안 지각, 결석, 조퇴 없이 씩씩하게 연속 등교하기!
                            </div>

                            <!-- 획득할 선물 안내 배너 -->
                            <div class="quest-reward-banner gold">
                                <div class="reward-banner-label gold">👑 대기록 달성 선물 (골드 티켓):</div>
                                <div class="reward-banner-title gold">${escapeHtml(questConfig.goldRewardTitle)}</div>
                                ${questConfig.goldRewardDesc ? `<div class="reward-banner-desc">${escapeHtml(questConfig.goldRewardDesc)}</div>` : ''}
                            </div>

                            <div class="quest-bar-bg">
                                <div class="quest-bar-fill" style="width: ${perfectPercent}%;"></div>
                            </div>
                            <div class="quest-progress-txt">
                                연속 <strong>${perfectStreak} / 14일</strong> 달성 (${perfectPercent}%)
                                ${remainingToGold > 0 ? `<span style="color:#d97706; font-weight:bold;">(앞으로 ${remainingToGold}일 더 출석하면 획득!)</span>` : `<span style="color:#059669; font-weight:bold;">(대기록 성공! 골드티켓 지급 완료!)</span>`}
                            </div>
                        </div>
                    </div>

                    <!-- 보관함(인벤토리) -->
                    <div class="inventory-section">
                        <div class="inventory-title">
                            <span>🎟️ 내 보관함 (보상 티켓 인벤토리)</span>
                            <span style="font-size:12px; color:#6366f1; font-weight:normal;">총 ${rewardCoupons.length}개 보유</span>
                        </div>
                        <div class="inventory-list">
                            ${couponsHtml}
                        </div>
                    </div>
                </div>
            `;
        }

        // 아빠 화면 '퀘스트 & 보상 쿠폰 현황 및 선물 설정' HTML
        function renderDadRewardManagerHtml() {
            const focusCount = getFocusStampCount();
            const perfectStreak = getPerfectAttendanceStreak();

            let couponsListHtml = '';
            if (rewardCoupons.length === 0) {
                couponsListHtml = `<div style="text-align:center; color:#94a3b8; font-size:12px; padding:10px;">아직 발급된 보상 쿠폰이 없습니다.</div>`;
            } else {
                couponsListHtml = rewardCoupons.map(c => `
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                        <div style="flex:1; margin-right:8px;">
                            <div style="font-weight:bold; font-size:13px; color:#1e293b;">${escapeHtml(c.title)}</div>
                            <div style="font-size:11px; color:#64748b;">${c.date} 발급 | 상태: <strong>${c.status === 'PENDING' ? '지급 대기' : (c.status === 'CLAIMED' ? '수령 완료' : '사용 완료')}</strong></div>
                            ${c.rewardDesc ? `<div style="font-size:11px; color:#94a3b8;">${escapeHtml(c.rewardDesc)}</div>` : ''}
                        </div>
                        <div style="display:flex; gap:6px; flex-shrink:0;">
                            ${c.status === 'PENDING' ? `<button onclick="updateCouponStatus('${c.id}', 'CLAIMED')" style="background:#10b981; color:white; border:none; padding:5px 9px; border-radius:8px; font-size:11px; cursor:pointer; font-weight:bold;">수령확인</button>` : ''}
                            ${c.status === 'CLAIMED' ? `<button onclick="updateCouponStatus('${c.id}', 'USED')" style="background:#6366f1; color:white; border:none; padding:5px 9px; border-radius:8px; font-size:11px; cursor:pointer; font-weight:bold;">사용완료처리</button>` : ''}
                            <button onclick="deleteRewardCoupon('${c.id}')" style="background:#f1f5f9; color:#ef4444; border:1px solid #fecdd3; padding:5px 8px; border-radius:8px; font-size:11px; cursor:pointer;">삭제</button>
                        </div>
                    </div>
                `).join('');
            }

            return `
                <div class="coaching-section" style="background:#fff7ed; border-color:#fed7aa; margin-top:16px;">
                    <div class="coaching-section-title" style="color:#9a3412; display:flex; justify-content:space-between; align-items:center;">
                        <span>🎁 퀘스트 &amp; 보상 선물 설정 및 쿠폰 관리</span>
                    </div>

                    <!-- 1) 퀘스트 선물 설정 (아빠가 직접 선물 내용 변경 가능) -->
                    <div style="background:#ffffff; border:1.5px solid #fed7aa; border-radius:14px; padding:12px; margin-bottom:14px;">
                        <div style="font-size:13px; font-weight:bold; color:#7c2d12; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                            <span>⚙️ 퀘스트 달성 보상(선물) 변경</span>
                            <span style="font-size:11px; color:#ea580c; font-weight:normal;">원하는 선물로 수정 후 저장하세요</span>
                        </div>
                        
                        <div style="margin-bottom:10px;">
                            <label style="font-size:12px; font-weight:bold; color:#334155; display:block; margin-bottom:4px;">
                                🎯 퀘스트 1 선물 (정시+몰입 5회 도장):
                            </label>
                            <input type="text" id="cfg-focus-title" class="habit-memo-input" style="background:#f8fafc; font-size:13px; padding:8px 10px; margin-bottom:4px;" value="${escapeHtml(questConfig.focusRewardTitle)}" placeholder="예: 🏪 편의점 3,000원 상품권 / 🍨 베스킨 싱글킹">
                            <input type="text" id="cfg-focus-desc" class="habit-memo-input" style="background:#f8fafc; font-size:11px; padding:6px 10px; color:#64748b;" value="${escapeHtml(questConfig.focusRewardDesc)}" placeholder="선물 부가 설명">
                        </div>

                        <div style="margin-bottom:12px;">
                            <label style="font-size:12px; font-weight:bold; color:#334155; display:block; margin-bottom:4px;">
                                🔥 퀘스트 2 선물 (2주 14일 퍼펙트 출결 골드 티켓):
                            </label>
                            <input type="text" id="cfg-gold-title" class="habit-memo-input" style="background:#f8fafc; font-size:13px; padding:8px 10px; margin-bottom:4px;" value="${escapeHtml(questConfig.goldRewardTitle)}" placeholder="예: 🏖️ 1일 학습 자유 휴식권 (골드 티켓) / 🍕 주말 피자 파티">
                            <input type="text" id="cfg-gold-desc" class="habit-memo-input" style="background:#f8fafc; font-size:11px; padding:6px 10px; color:#64748b;" value="${escapeHtml(questConfig.goldRewardDesc)}" placeholder="선물 부가 설명">
                        </div>

                        <div style="display:flex; gap:8px;">
                            <button type="button" onclick="saveQuestSettings()" style="flex:1; background:linear-gradient(135deg, #f97316 0%, #ea580c 100%); color:white; border:none; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:bold; cursor:pointer;">💾 선물 설정 저장하기</button>
                            <button type="button" onclick="giveManualBonusReward()" style="background:#4f46e5; color:white; border:none; padding:8px 12px; border-radius:10px; font-size:12px; font-weight:bold; cursor:pointer;">+ 깜짝 선물 즉시 지급</button>
                        </div>
                    </div>

                    <!-- 2) 현재 퀘스트 진행 통계 -->
                    <div style="font-size:12px; color:#475569; margin-bottom:12px; line-height:1.6; background:#fff7ed; padding:8px 10px; border-radius:10px;">
                        • 현재 정시+몰입 스탬프: <strong>${focusCount}회</strong> (5회마다 위 설정 선물 자동 발급)<br>
                        • 2주 퍼펙트 출결 연속 스트릭: <strong>${perfectStreak} / 14일</strong> (14일 달성 시 골드티켓 자동 발급)
                    </div>

                    <!-- 3) 발급된 쿠폰 목록 및 상태 관리 -->
                    <div>
                        <div style="font-size:13px; font-weight:bold; color:#7c2d12; margin-bottom:8px;">🎟️ 발급된 쿠폰 인벤토리 현황</div>
                        ${couponsListHtml}
                    </div>
                </div>
            `;
        }

        // 선물 설정 저장 함수
        async function saveQuestSettings() {
            const focusTitle = (document.getElementById('cfg-focus-title')?.value || '').trim();
            const focusDesc = (document.getElementById('cfg-focus-desc')?.value || '').trim();
            const goldTitle = (document.getElementById('cfg-gold-title')?.value || '').trim();
            const goldDesc = (document.getElementById('cfg-gold-desc')?.value || '').trim();

            if (!focusTitle || !goldTitle) {
                alert("선물 제목을 입력해주세요!");
                return;
            }

            questConfig = {
                focusRewardTitle: focusTitle,
                focusRewardDesc: focusDesc,
                goldRewardTitle: goldTitle,
                goldRewardDesc: goldDesc
            };

            try {
                await supabaseClient
                    .from('study_words')
                    .upsert({
                        word: 'QUEST_REWARD_SETTINGS',
                        meaning: JSON.stringify(questConfig),
                        subject: 'CHILD_REWARD',
                        category: '설정',
                        example: userNickname || '아빠'
                    }, { onConflict: 'word' });

                alert("💖 퀘스트 보상(선물) 설정이 저장되었습니다! 아람이 화면에도 바로 반영됩니다.");
                renderHabitSection();
            } catch(e) {
                console.error("Save quest settings error:", e);
                alert("선물 설정 저장 실패: " + e.message);
            }
        }

        // 아빠가 깜짝 보너스 선물 즉시 발급
        async function giveManualBonusReward() {
            const title = prompt("아람이에게 줄 깜짝 선물 이름을 입력하세요:", "🎉 아빠의 특별 칭찬 선물 (자유 이용권)");
            if (!title || !title.trim()) return;

            const desc = prompt("선물 설명 또는 칭찬 메시지를 적어주세요:", "오늘 스스로 열심히 노력한 아람이를 위한 깜짝 선물! 💖") || '';

            const couponId = `REWARD_MANUAL_${Date.now()}`;
            const newCoupon = {
                title: title.trim(),
                type: 'MANUAL_BONUS',
                rewardDesc: desc.trim(),
                date: getLocalDateStr(new Date()),
                status: 'PENDING',
                created_at: new Date().toISOString()
            };

            try {
                await supabaseClient
                    .from('study_words')
                    .insert([{
                        word: couponId,
                        meaning: JSON.stringify(newCoupon),
                        subject: 'CHILD_REWARD',
                        category: '아람',
                        example: userNickname || '아빠'
                    }]);

                rewardCoupons.unshift({ id: couponId, ...newCoupon });
                alert(`✨ [${title.trim()}] 깜짝 선물이 아람이 보관함으로 발급되었습니다!`);
                renderHabitSection();
            } catch(e) {
                console.error("Manual reward error:", e);
                alert("선물 발급 실패: " + e.message);
            }
        }

        // 쿠폰 삭제 함수
        async function deleteRewardCoupon(couponId) {
            if (!confirm("이 보상 쿠폰을 삭제하시겠습니까?")) return;

            try {
                await supabaseClient
                    .from('study_words')
                    .delete()
                    .eq('subject', 'CHILD_REWARD')
                    .eq('word', couponId);

                rewardCoupons = rewardCoupons.filter(c => c.id !== couponId);
                renderHabitSection();
                alert("쿠폰이 삭제되었습니다.");
            } catch(e) {
                console.error("Delete coupon error:", e);
                alert("삭제 실패: " + e.message);
            }
        }

        function changeHabitDate(val) {
            if (!val) return;
            selectedHabitDate = val;
            const parts = val.split('-').map(Number);
            habitCalYear = parts[0];
            habitCalMonth = parts[1] - 1;
            habitWeekOffset = getWeekOffsetFromDate(val);
            syncDraftWithSelectedDate();
            renderHabitSection();
            const el = document.getElementById('habit-container');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function stepHabitDate(offset) {
            const parts = selectedHabitDate.split('-').map(Number);
            const curr = new Date(parts[0], parts[1] - 1, parts[2]);
            curr.setDate(curr.getDate() + offset);
            selectedHabitDate = getLocalDateStr(curr);
            habitCalYear = curr.getFullYear();
            habitCalMonth = curr.getMonth();
            habitWeekOffset = getWeekOffsetFromDate(selectedHabitDate);
            syncDraftWithSelectedDate();
            renderHabitSection();
        }

        function setHabitDateToToday() {
            selectedHabitDate = getLocalDateStr(new Date());
            habitCalYear = new Date().getFullYear();
            habitCalMonth = new Date().getMonth();
            habitWeekOffset = 0;
            syncDraftWithSelectedDate();
            renderHabitSection();
        }

        function syncHabitTextInputsToDraft() {
            const attendInput = document.getElementById('attendance-reason-input');
            if (attendInput) draftAttendanceReasonText = attendInput.value;
            const reasonInput = document.getElementById('habit-reason-text');
            if (reasonInput) draftReasonText = reasonInput.value;
            const memoInput = document.getElementById('habit-memo-input');
            if (memoInput) draftMemo = memoInput.value;
        }

        function setHabitAttendance(val) {
            syncHabitTextInputsToDraft();
            if (draftAttendance === val) {
                draftAttendance = null;
                draftAttendanceReason = null;
                draftAttendanceReasonText = '';
            } else {
                draftAttendance = val;
                if (val === 'ABSENT' || val === 'EARLY_LEAVE') {
                    if (!draftAttendanceReason) {
                        draftAttendanceReason = 'SICK'; // 기본값: 질병/감기(병결)
                    }
                } else {
                    draftAttendanceReason = null;
                    draftAttendanceReasonText = '';
                }
            }
            renderHabitSection();
        }

        function setAttendanceReason(val) {
            syncHabitTextInputsToDraft();
            draftAttendanceReason = (draftAttendanceReason === val) ? null : val;
            renderHabitSection();
            if (draftAttendanceReason === 'CUSTOM') {
                const input = document.getElementById('attendance-reason-input');
                if (input) input.focus();
            }
        }

        function setHabitEveningStudy(val) {
            syncHabitTextInputsToDraft();
            if (draftEveningStudy === val) {
                draftEveningStudy = null;
            } else {
                draftEveningStudy = val;
                if (val === true && !draftStudyAttitude) {
                    draftStudyAttitude = 'EXCELLENT';
                }
                if (val === false && !draftAbsenceReason) {
                    draftAbsenceReason = 'REST_SICK';
                }
            }
            renderHabitSection();
        }

        function setHabitStudyAttitude(val) {
            syncHabitTextInputsToDraft();
            draftStudyAttitude = (draftStudyAttitude === val) ? null : val;
            renderHabitSection();
        }

        function toggleFocusOnTime() {
            syncHabitTextInputsToDraft();
            draftFocusOnTime = !draftFocusOnTime;
            renderHabitSection();
        }

        function toggleFocusDeep() {
            syncHabitTextInputsToDraft();
            draftFocusDeep = !draftFocusDeep;
            renderHabitSection();
        }

        function setHabitAbsenceReason(val) {
            syncHabitTextInputsToDraft();
            draftAbsenceReason = (draftAbsenceReason === val) ? null : val;
            renderHabitSection();
            if (draftAbsenceReason === 'REST_CUSTOM') {
                const input = document.getElementById('habit-reason-text');
                if (input) input.focus();
            }
        }

        // 과제 추가 / 토글 / 삭제
        function addAssignment() {
            const input = document.getElementById('new-assignment-input');
            const dateInput = document.getElementById('new-assignment-date');
            if (!input || !input.value.trim()) return;

            const text = input.value.trim();
            const dueDate = dateInput ? dateInput.value : '';

            draftAssignments.push({
                id: Date.now(),
                text: text,
                dueDate: dueDate,
                done: false
            });

            renderHabitSection();
        }

        function toggleAssignment(idx) {
            if (draftAssignments[idx]) {
                draftAssignments[idx].done = !draftAssignments[idx].done;
                renderHabitSection();
            }
        }

        function deleteAssignment(idx) {
            draftAssignments.splice(idx, 1);
            renderHabitSection();
        }

        // 약속 추가 / 토글 / 삭제
        function addPromise() {
            const input = document.getElementById('new-promise-input');
            if (!input || !input.value.trim()) return;

            draftPromises.push({
                id: Date.now(),
                text: input.value.trim(),
                done: false
            });

            renderHabitSection();
        }

        function togglePromise(idx) {
            if (draftPromises[idx]) {
                draftPromises[idx].done = !draftPromises[idx].done;
                renderHabitSection();
            }
        }

        function deletePromise(idx) {
            draftPromises.splice(idx, 1);
            renderHabitSection();
        }

        // 아이(아람이) 모드에서 과제/약속 실시간 체크 및 DB 저장
        async function toggleChildAssignment(dateStr, idx) {
            const rec = habitRecordsMap[dateStr];
            if (!rec || !Array.isArray(rec.assignments) || !rec.assignments[idx]) return;

            rec.assignments[idx].done = !rec.assignments[idx].done;
            renderHabitSection();

            try {
                await supabaseClient
                    .from('study_words')
                    .upsert({
                        word: dateStr,
                        meaning: JSON.stringify(rec),
                        subject: 'DAILY_HABIT',
                        category: '아람',
                        example: userNickname || '아람'
                    }, { onConflict: 'word' });
            } catch(e) {
                console.error("Auto save child assignment error:", e);
            }
        }

        async function toggleChildPromise(dateStr, idx) {
            const rec = habitRecordsMap[dateStr];
            if (!rec || !Array.isArray(rec.promises) || !rec.promises[idx]) return;

            rec.promises[idx].done = !rec.promises[idx].done;
            renderHabitSection();

            try {
                await supabaseClient
                    .from('study_words')
                    .upsert({
                        word: dateStr,
                        meaning: JSON.stringify(rec),
                        subject: 'DAILY_HABIT',
                        category: '아람',
                        example: userNickname || '아람'
                    }, { onConflict: 'word' });
            } catch(e) {
                console.error("Auto save child promise error:", e);
            }
        }

        function changeHabitCalMonth(delta) {
            habitCalMonth += delta;
            if (habitCalMonth < 0) {
                habitCalMonth = 11;
                habitCalYear--;
            } else if (habitCalMonth > 11) {
                habitCalMonth = 0;
                habitCalYear++;
            }
            renderHabitSection();
        }

        function toggleDadPreview(val) {
            isDadPreviewMode = val;
            renderHabitSection();
        }

        async function saveHabitRecord() {
            if (isHabitSaving) return;

            if (!draftAttendance && draftEveningStudy === null && !draftMemo.trim() && draftAssignments.length === 0 && draftPromises.length === 0) {
                alert("출결 상태나 공부 여부, 또는 과제나 약속을 하나 이상 입력해주세요! 😊");
                return;
            }

            isHabitSaving = true;
            const saveBtn = document.getElementById('habit-save-btn');
            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.innerText = "저장 중... ⏳";
            }

            const memoEl = document.getElementById('habit-memo-input');
            const reasonEl = document.getElementById('habit-reason-text');
            const attendReasonEl = document.getElementById('attendance-reason-input');
            const memoVal = (memoEl ? memoEl.value : (draftMemo || '')).trim();
            const reasonVal = (reasonEl ? reasonEl.value : (draftReasonText || '')).trim();
            const isAbsentOrEarly = (draftAttendance === 'ABSENT' || draftAttendance === 'EARLY_LEAVE');
            const attendReasonTextVal = isAbsentOrEarly
                ? (attendReasonEl ? attendReasonEl.value : (draftAttendanceReasonText || '')).trim()
                : '';

            const detailObj = {
                attendance: draftAttendance,
                attendance_reason: isAbsentOrEarly ? draftAttendanceReason : null,
                attendance_reason_text: attendReasonTextVal,
                evening_study: draftEveningStudy,
                study_attitude: draftStudyAttitude,
                focus_ontime: !!draftFocusOnTime,
                focus_deep: !!draftFocusDeep,
                absence_reason: draftAbsenceReason,
                reason_text: reasonVal,
                assignments: draftAssignments,
                promises: draftPromises,
                memo: memoVal,
                student: '아람',
                recorded_by: userNickname || '아빠',
                updated_at: new Date().toISOString()
            };

            try {
                // Supabase upsert를 사용하여 중복 키 충돌(unique_word violation)을 원천 방지
                const { data: upsertData, error: upsertErr } = await supabaseClient
                    .from('study_words')
                    .upsert({
                        word: selectedHabitDate,
                        meaning: JSON.stringify(detailObj),
                        subject: 'DAILY_HABIT',
                        category: '아람',
                        example: userNickname || '아빠'
                    }, { onConflict: 'word' })
                    .select();

                if (upsertErr) throw upsertErr;

                const savedId = (upsertData && upsertData[0]?.id) || (habitRecordsMap[selectedHabitDate]?.id);
                habitRecordsMap[selectedHabitDate] = {
                    ...detailObj,
                    id: savedId,
                    rawCreatedAt: new Date().toISOString()
                };

                confetti({
                    particleCount: 100,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: ['#ffc3a0', '#ffafbd', '#84fab0', '#8fd3f4', '#a18cd1']
                });

                alert(`💖 ${selectedHabitDate} 아람이의 출석·공부 기록이 저장되었습니다!`);
                await checkAndGrantRewards();
                renderHabitSection();

            } catch (err) {
                console.error("Save habit record error:", err);
                alert("저장 중 오류가 발생했습니다: " + (err.message || err));
            } finally {
                isHabitSaving = false;
                if (saveBtn) {
                    saveBtn.disabled = false;
                    const hasRecord = !!habitRecordsMap[selectedHabitDate];
                    saveBtn.innerHTML = `💾 ${hasRecord ? '기록 수정하기' : '기록 저장하기'} 💖`;
                }
            }
        }

        async function deleteHabitRecord() {
            if (!confirm(`${selectedHabitDate}의 기록을 삭제하시겠습니까?`)) return;

            try {
                const { error } = await supabaseClient
                    .from('study_words')
                    .delete()
                    .eq('subject', 'DAILY_HABIT')
                    .eq('word', selectedHabitDate);

                if (error) throw error;

                delete habitRecordsMap[selectedHabitDate];
                syncDraftWithSelectedDate();
                renderHabitSection();
                alert(`${selectedHabitDate} 기록이 삭제되었습니다.`);
            } catch(err) {
                console.error("Delete habit record error:", err);
                alert("삭제 실패: " + err.message);
            }
        }

        function showChildDayDetail(dateStr) {
            const rec = habitRecordsMap[dateStr];
            const friendlyDate = formatFriendlyDate(dateStr);
            
            let attendanceText = '기록 없음 (미체크)';
            if (rec && rec.attendance === 'ON_TIME') attendanceText = '☀️ 정상 등교 (지각 안 함 ✨)';
            else if (rec && rec.attendance === 'LATE') attendanceText = '⏰ 지각함';
            else if (rec && rec.attendance === 'EARLY_LEAVE') {
                const earlyReason = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                attendanceText = `🚪 조퇴함${earlyReason ? ` (${escapeHtml(earlyReason)})` : ''}`;
            } else if (rec && rec.attendance === 'ABSENT') {
                const absReason = getAttendanceReasonLabel(rec.attendance_reason, rec.attendance_reason_text);
                attendanceText = `🚫 결석함${absReason ? ` (${escapeHtml(absReason)})` : ''}`;
            } else if (rec && rec.attendance === 'HOLIDAY') attendanceText = '🏖️ 주말 / 휴일';

            let studyText = '기록 없음 (미체크)';
            const dayStudyInfo = rec ? getStudyStatusInfo(rec.evening_study) : null;
            if (dayStudyInfo) {
                studyText = dayStudyInfo.modalText;
            }

            let memoHtml = '';
            if (rec && rec.memo) {
                memoHtml = `<div class="child-memo-box" style="margin-top:12px;">💌 아빠의 응원: "${escapeHtml(rec.memo)}" 💖</div>`;
            }

            const dayEvents = getSchedulesForDate(dateStr);
            let eventsModalHtml = '';
            if (dayEvents && dayEvents.length > 0) {
                const items = dayEvents.map(ev => `
                    <div style="background:#ffffff; border:1px solid #c7d2fe; border-radius:10px; padding:8px 10px; margin-top:4px;">
                        <div style="font-weight:bold; color:#3730a3; font-size:13px;">${ev.icon} ${escapeHtml(ev.title)}</div>
                        <div style="font-size:12px; color:#64748b;">기간: ${formatScheduleRange(ev.startDate, ev.endDate)}</div>
                        ${ev.memo ? `<div style="font-size:11px; color:#6366f1; margin-top:2px;">💬 ${escapeHtml(ev.memo)}</div>` : ''}
                    </div>
                `).join('');
                eventsModalHtml = `
                    <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #cbd5e1; text-align:left;">
                        <strong style="color:#4338ca; font-size:13px;">🗓️ 이날의 주요 일정:</strong>
                        ${items}
                    </div>
                `;
            }

            const modalHtml = `
                <div class="child-detail-modal" id="child-day-modal" onclick="if(event.target === this) closeChildDayDetail()">
                    <div class="child-modal-body">
                        <div style="font-size: 32px; margin-bottom: 8px;">📅</div>
                        <div style="font-family:'Jua', sans-serif; font-size:20px; color:#2d3436; margin-bottom:14px;">${friendlyDate}</div>
                        <div style="background:#f8fafc; border-radius:16px; padding:14px; text-align:left; font-size:14px; display:flex; flex-direction:column; gap:8px;">
                            <div><strong>등교 상태:</strong> ${attendanceText}</div>
                            <div><strong>저녁 공부:</strong> ${studyText}</div>
                        </div>
                        ${eventsModalHtml}
                        ${memoHtml}
                        <button onclick="closeChildDayDetail()" style="margin-top:16px; width:100%; background:linear-gradient(135deg, #ff758c 0%, #ff7eb3 100%); color:white; border:none; padding:10px 18px; border-radius:14px; font-weight:bold; font-family:'Jua', sans-serif; cursor:pointer;">확인 💖</button>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
        }

        function closeChildDayDetail() {
            const modal = document.getElementById('child-day-modal');
            if (modal) modal.remove();
        }

        initStats()
        loadWords()
