// [js/parent-report.js] Parent quiz history & wrong-answer report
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

