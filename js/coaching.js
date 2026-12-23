// [js/coaching.js] Parent & child coaching, calendar, tasks, promises, rewards UI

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
            // 모든 날짜의 기록을 순회하며 활성 과제와 약속을 수집 (하드코딩 기본 미션 없음)
            const activeAssignments = [];
            const activePromises = [];
            const isDadEditMode = (userNickname === '아빠' && !isDadPreviewMode);

            // 1. 아빠 편집 모드에서는 현재 선택된 날짜의 draft 항목 우선 반영
            if (isDadEditMode) {
                draftAssignments.forEach((t, idx) => {
                    activeAssignments.push({
                        ...t,
                        _dateStr: selectedHabitDate,
                        _idx: idx,
                        _isDraft: true
                    });
                });
                draftPromises.forEach((p, idx) => {
                    activePromises.push({
                        ...p,
                        _dateStr: selectedHabitDate,
                        _idx: idx,
                        _isDraft: true
                    });
                });
            }

            // 2. 저장된 날짜별 기록에서 미완료(done: false) 과제/약속 취합
            const sortedDates = Object.keys(habitRecordsMap).sort().reverse();
            sortedDates.forEach(dateStr => {
                // 아빠 편집 모드에서 선택된 날짜는 이미 1번(draft)에서 반영했으므로 중복 제외
                if (isDadEditMode && dateStr === selectedHabitDate) return;

                const rec = habitRecordsMap[dateStr];
                if (rec) {
                    if (Array.isArray(rec.assignments)) {
                        rec.assignments.forEach((t, idx) => {
                            if (!t.done) {
                                activeAssignments.push({
                                    ...t,
                                    _dateStr: dateStr,
                                    _idx: idx,
                                    _isDraft: false
                                });
                            }
                        });
                    }
                    if (Array.isArray(rec.promises)) {
                        rec.promises.forEach((p, idx) => {
                            if (!p.done) {
                                activePromises.push({
                                    ...p,
                                    _dateStr: dateStr,
                                    _idx: idx,
                                    _isDraft: false
                                });
                            }
                        });
                    }
                }
            });

            return {
                assignments: activeAssignments,
                promises: activePromises
            };
        }

        function generateChildMissionBoxHtml() {
            const { assignments, promises } = getActiveTasksAndPromises();

            if (assignments.length === 0 && promises.length === 0) {
                return '';
            }

            const isDad = (userNickname === '아빠' && !isDadPreviewMode);

            let taskItemsHtml = '';
            assignments.forEach((task) => {
                const showRegDate = task._dateStr && task._dateStr !== selectedHabitDate;
                taskItemsHtml += `
                    <div class="child-task-card ${task.done ? 'done' : ''}">
                        <div class="child-task-left">
                            <span class="child-task-icon">${task.done ? '✅' : '📌'}</span>
                            <div class="child-task-text-wrap">
                                <span class="child-task-title ${task.done ? 'completed' : ''}">${escapeHtml(task.text)}</span>
                                <div class="child-task-meta">
                                    ${task.dueDate ? `<span class="child-task-due">~${task.dueDate.slice(5)} 마감</span>` : ''}
                                    ${showRegDate ? `<span class="child-task-reg-date">${task._dateStr.slice(5)} 등록</span>` : ''}
                                </div>
                            </div>
                        </div>
                        <div class="child-task-actions">
                            <button type="button" class="child-task-status-badge ${task.done ? 'done' : 'ing'} clickable" onclick="toggleMissionItem('assignment', '${task._dateStr}', ${task._idx}, ${task._isDraft})" title="클릭하여 완료/진행 중 전환">
                                ${task.done ? '완료 🎉' : '진행 중 ⏳'}
                            </button>
                            ${isDad ? `<button type="button" class="task-del-btn" onclick="deleteMissionItem('assignment', '${task._dateStr}', ${task._idx}, ${task._isDraft})" title="미션 삭제">✕</button>` : ''}
                        </div>
                    </div>
                `;
            });

            let promiseItemsHtml = '';
            promises.forEach((p) => {
                const showRegDate = p._dateStr && p._dateStr !== selectedHabitDate;
                promiseItemsHtml += `
                    <div class="child-task-card ${p.done ? 'done' : ''}">
                        <div class="child-task-left">
                            <span class="child-task-icon">${p.done ? '🤝' : '🌱'}</span>
                            <div class="child-task-text-wrap">
                                <span class="child-task-title ${p.done ? 'completed' : ''}">${escapeHtml(p.text)}</span>
                                ${showRegDate ? `<div class="child-task-meta"><span class="child-task-reg-date">${p._dateStr.slice(5)} 등록</span></div>` : ''}
                            </div>
                        </div>
                        <div class="child-task-actions">
                            <button type="button" class="child-task-status-badge ${p.done ? 'done' : 'ing'} clickable" onclick="toggleMissionItem('promise', '${p._dateStr}', ${p._idx}, ${p._isDraft})" title="클릭하여 실천 완료 전환">
                                ${p.done ? '실천 완료! 💖' : '약속 지키기 ✨'}
                            </button>
                            ${isDad ? `<button type="button" class="task-del-btn" onclick="deleteMissionItem('promise', '${p._dateStr}', ${p._idx}, ${p._isDraft})" title="약속 삭제">✕</button>` : ''}
                        </div>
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
                        <div style="font-size:13px; font-weight:bold; color:#7c2d12; margin-bottom:8px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:4px 8px;">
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

                        <div style="display:flex; flex-wrap:wrap; gap:8px;">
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

        async function persistHabitRecordToDb(dateStr, rec) {
            const { id, rawCreatedAt, ...cleanRec } = rec;
            cleanRec.updated_at = new Date().toISOString();
            const { error } = await supabaseClient
                .from('study_words')
                .upsert({
                    word: dateStr,
                    meaning: JSON.stringify(cleanRec),
                    subject: 'DAILY_HABIT',
                    category: '아람',
                    example: userNickname || '아빠'
                }, { onConflict: 'word' });
            if (error) throw error;
        }

        function findMatchingMissionIndex(list, target) {
            if (!Array.isArray(list) || !target) return -1;
            if (target.id !== undefined && target.id !== null) {
                const byId = list.findIndex(item => item.id === target.id);
                if (byId !== -1) return byId;
            }
            return list.findIndex(item => item.text === target.text);
        }

        // 특별 미션 & 과제 카드에서 바로 완료/진행 중 토글 (DB 즉시 반영)
        async function toggleMissionItem(type, dateStr, idx, isDraft) {
            const field = (type === 'assignment') ? 'assignments' : 'promises';
            let targetRecToPersist = null;

            if (isDraft && dateStr === selectedHabitDate) {
                const draftList = (type === 'assignment') ? draftAssignments : draftPromises;
                if (!draftList[idx]) return;
                draftList[idx].done = !draftList[idx].done;

                const savedRec = habitRecordsMap[dateStr];
                if (savedRec && Array.isArray(savedRec[field])) {
                    const matchIdx = findMatchingMissionIndex(savedRec[field], draftList[idx]);
                    if (matchIdx !== -1) {
                        savedRec[field][matchIdx].done = draftList[idx].done;
                        targetRecToPersist = savedRec;
                    }
                }
            } else {
                const rec = habitRecordsMap[dateStr];
                if (!rec || !Array.isArray(rec[field]) || !rec[field][idx]) return;
                rec[field][idx].done = !rec[field][idx].done;
                targetRecToPersist = rec;
            }

            renderHabitSection();

            if (targetRecToPersist) {
                try {
                    await persistHabitRecordToDb(dateStr, targetRecToPersist);
                } catch (e) {
                    console.error("Mission toggle save error:", e);
                    alert("상태 변경 저장 중 오류가 발생했습니다: " + (e.message || e));
                }
            }
        }

        // 특별 미션 & 과제 카드에서 바로 삭제 (DB 즉시 반영)
        async function deleteMissionItem(type, dateStr, idx, isDraft) {
            const field = (type === 'assignment') ? 'assignments' : 'promises';
            let targetItem = null;

            if (isDraft && dateStr === selectedHabitDate) {
                const draftList = (type === 'assignment') ? draftAssignments : draftPromises;
                targetItem = draftList[idx];
            } else {
                const rec = habitRecordsMap[dateStr];
                if (rec && Array.isArray(rec[field])) {
                    targetItem = rec[field][idx];
                }
            }

            if (!targetItem) return;
            if (!confirm(`"${targetItem.text}" 항목을 삭제하시겠습니까?`)) return;

            let targetRecToPersist = null;

            if (isDraft && dateStr === selectedHabitDate) {
                const draftList = (type === 'assignment') ? draftAssignments : draftPromises;
                const removed = draftList.splice(idx, 1)[0];

                const savedRec = habitRecordsMap[dateStr];
                if (savedRec && Array.isArray(savedRec[field])) {
                    const matchIdx = findMatchingMissionIndex(savedRec[field], removed);
                    if (matchIdx !== -1) {
                        savedRec[field].splice(matchIdx, 1);
                        targetRecToPersist = savedRec;
                    }
                }
            } else {
                const rec = habitRecordsMap[dateStr];
                if (!rec || !Array.isArray(rec[field]) || !rec[field][idx]) return;
                rec[field].splice(idx, 1);
                targetRecToPersist = rec;
            }

            renderHabitSection();

            if (targetRecToPersist) {
                try {
                    await persistHabitRecordToDb(dateStr, targetRecToPersist);
                } catch (e) {
                    console.error("Mission delete save error:", e);
                    alert("삭제 저장 중 오류가 발생했습니다: " + (e.message || e));
                }
            }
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

