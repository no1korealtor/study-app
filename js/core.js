// [js/core.js] Supabase client, auth, global state, navigation, core card renderer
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

