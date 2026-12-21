// [js/habit-state.js] Daily habit, schedule, reward state & DB helpers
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

