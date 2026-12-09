// ===================================================================
// 📓 오늘 꼭 알자! 기말고사 16대 핵심 워크북 데이터 (전 6과목 완주)
// ===================================================================
// - 학생의 실제 Supabase/로컬 오답·진도 로그를 실시간 분석하여
//   매일 [필수 2개 (약점 격파 + 사각지대/임박) + 보너스 1개] 자동 추천
// - 각 주제: Step 1 핵심 개념 → Step 2 빈칸 채우기 → Step 3 함정 OX → Step 4 실전 확인 2문제

const EXAM_WORKBOOK_TOPICS = [
    // ===============================================================
    // 📖 국어 (1일차 · 12/14 월 1교시)
    // ===============================================================
    {
        id: 'WB_KOR_1',
        subject: '국어',
        icon: '📖',
        examDay: 1,
        title: '논증 방법 3가지 (귀납 · 연역 · 유추) 완벽 구별',
        subtitle: '4.(1) 논증 방법 파악하며 읽기 · 시험 단골 구별 & 오류',
        estMinutes: 5,
        units: ['4.(1) 논증 방법 파악하며 읽기'],
        concepts: [
            {
                heading: '① 연역 논증 (큰 원리 → 작은 결론)',
                points: [
                    '이미 참으로 인정되는 <strong>일반적 원리(대전제)</strong>에서 <strong>구체적 결론</strong>을 이끌어 내는 방법 (삼단논법)',
                    '예: 모든 사람은 죽는다(대전제) → 소크라테스는 사람이다(소전제) → 소크라테스는 죽는다(결론)',
                    '특징: 전제가 참이면 <strong>결론이 반드시 참</strong>이지만, 새로운 지식을 발견하기는 어려움'
                ]
            },
            {
                heading: '② 귀납 논증 (구체적 사례들 → 일반적 원리)',
                points: [
                    '여러 가지 <strong>구체적인 사실·사례·실험</strong>을 모아 공통점을 찾아 <strong>일반적 원리</strong>를 도출',
                    '특징: 새로운 지식을 넓히는 데 유리하지만, 사례가 부족하면 <strong>성급한 일반화의 오류</strong> 발생!'
                ]
            },
            {
                heading: '③ 유추 논증 (비슷한 두 대상 비교 추론)',
                points: [
                    '두 대상이 여러 면에서 비슷하다는 점을 근거로, <strong>한쪽의 속성이 다른 쪽에도 있을 것</strong>이라고 추론',
                    '예: 자동차 엔진도 쉬지 않고 달리면 과열돼 고장 난다 → 사람도 쉬지 않고 일하면 병이 난다'
                ]
            }
        ],
        blanks: [
            {
                sentence: '구체적인 여러 사례로부터 공통된 일반적 원리를 이끌어 내는 논증 방법은 ___ 논증이다.',
                answer: '귀납',
                choices: ['귀납', '연역', '유추'],
                hint: '사례들을 모아(歸) 결론을 끌어냄!'
            },
            {
                sentence: '이미 참으로 인정되는 일반적 원리(대전제)를 바탕으로 개별적 결론을 이끌어 내는 방법은 ___ 논증이다.',
                answer: '연역',
                choices: ['귀납', '연역', '유추'],
                hint: '큰 법칙에서 작은 결론으로 내려오는 삼단논법!'
            },
            {
                sentence: '두 대상의 비슷한 점(유사성)을 근거로 다른 속성도 같을 것이라고 미루어 짐작하는 방법은 ___ 논증이다.',
                answer: '유추',
                choices: ['귀납', '연역', '유추'],
                hint: '비슷할 유(類) + 미루어 생각할 추(推)!'
            },
            {
                sentence: '귀납 논증에서 근거로 든 사례의 수가 지나치게 적을 때 발생하는 오류를 ___의 오류라고 한다.',
                answer: '성급한 일반화',
                choices: ['성급한 일반화', '순환 논증', '인신공격'],
                hint: '몇 개만 보고 성급하게 전체를 단정!'
            }
        ],
        oxList: [
            {
                statement: '연역 논증은 전제가 참이면 결론도 반드시 참이 된다.',
                answer: 'O',
                explanation: '연역 논증은 이미 참인 대전제 속에 결론이 포함되어 있으므로 전제가 참이면 결론이 필연적으로 참입니다.'
            },
            {
                statement: '"자동차도 쉬지 않으면 고장 나듯, 사람도 쉬어야 한다"는 귀납 논증의 예이다.',
                answer: 'X',
                explanation: '자동차와 사람이라는 비슷한 두 대상을 비교해 추론했으므로 "유추 논증"입니다!'
            },
            {
                statement: '귀납 논증은 구체적 사례가 많고 대표성이 있을수록 결론의 설득력이 높아진다.',
                answer: 'O',
                explanation: '사례가 충분하고 편향되지 않아야 "성급한 일반화의 오류"를 피하고 설득력을 높일 수 있습니다.'
            }
        ]
    },
    {
        id: 'WB_KOR_2',
        subject: '국어',
        icon: '📖',
        examDay: 1,
        title: '한글 창제 원리 & 사라진 옛글자 4자',
        subtitle: '2.(2) 국어의 문자 체계 · 자음 5자·모음 3자·가획·이체자',
        estMinutes: 5,
        units: ['2.(2) 국어의 문자 체계'],
        concepts: [
            {
                heading: '① 한글 창제 정신 3가지',
                points: [
                    '<strong>애민 정신</strong>: 글을 몰라 억울한 백성을 가엾게 여김',
                    '<strong>자주 정신</strong>: 중국 한자와 다른 우리말에 맞는 고유 문자 창제',
                    '<strong>실용 정신</strong>: 누구나 쉽게 배워 날마다 편하게 쓰도록 만듦'
                ]
            },
            {
                heading: '② 자음 기본자 5자 (발음 기관 상형) + 가획 + 이체자',
                points: [
                    '기본자 5자: <strong>ㄱ</strong>(혀뿌리) · <strong>ㄴ</strong>(혀끝) · <strong>ㅁ</strong>(입 모양) · <strong>ㅅ</strong>(이 모양) · <strong>ㅇ</strong>(목구멍)',
                    '<strong>가획의 원리</strong>: 소리가 세질수록 획 추가 (ㄱ→ㅋ, ㄴ→ㄷ→ㅌ, ㅁ→ㅂ→ㅍ, ㅅ→ㅈ→ㅊ, ㅇ→ㆆ→ㅎ)',
                    '<strong>이체자 3자</strong>(가획 규칙 예외): <strong>ㆁ</strong>(옛이응), <strong>ㄹ</strong>, <strong>ㅿ</strong>(반치음)'
                ]
            },
            {
                heading: '③ 모음 기본자 3자 (천·지·인) & 사라진 옛글자 4자',
                points: [
                    '모음 기본자: <strong>ㆍ</strong>(하늘·둥근 모양), <strong>ㅡ</strong>(땅·평평한 모양), <strong>ㅣ</strong>(사람·서 있는 모양) → 합성의 원리로 초출자(ㅗㅏㅜㅓ)·재출자(ㅛㅑㅠㅕ) 생성',
                    '현대에 사라진 옛글자 4자: <strong>ㆍ(아래아), ㅿ(반치음), ㆆ(여린히읗), ㆁ(옛이응)</strong>'
                ]
            }
        ],
        blanks: [
            {
                sentence: '한글 자음 기본자 5자(ㄱ, ㄴ, ㅁ, ㅅ, ㅇ)는 사람의 ___ 모양을 본떠(상형) 만들었다.',
                answer: '발음 기관',
                choices: ['발음 기관', '하늘과 땅', '손가락'],
                hint: '혀뿌리, 혀끝, 입, 이, 목구멍!'
            },
            {
                sentence: '한글 모음 기본자 3자(ㆍ, ㅡ, ㅣ)는 각각 하늘, 땅, ___을 본떠 만들었다.',
                answer: '사람',
                choices: ['사람', '바다', '바람'],
                hint: '천(天)·지(地)·인(人)!'
            },
            {
                sentence: '자음 기본자에서 소리가 세질수록 획을 하나씩 더해 글자를 만드는 원리를 ___의 원리라고 한다.',
                answer: '가획',
                choices: ['가획', '상형', '병서'],
                hint: '획을 더한다(加劃)!'
            },
            {
                sentence: '현대 국어에서 쓰이지 않고 사라진 옛글자 4자는 ㆍ, ㅿ, ㆆ, ___ 이다.',
                answer: 'ㆁ(옛이응)',
                choices: ['ㆁ(옛이응)', 'ㄹ(리을)', 'ㅁ(미음)'],
                hint: '꼭지 달린 옛이응!'
            }
        ],
        oxList: [
            {
                statement: '자음 "ㄹ"은 "ㄴ"에 획을 더해 만든 전형적인 가획자이다.',
                answer: 'X',
                explanation: '"ㄹ"은 소리의 세기와 관계없이 모양을 달리 만든 "이체자(ㆁ, ㄹ, ㅿ)"에 해당합니다! (함정 1순위!)'
            },
            {
                statement: '한글은 자음과 모음을 체계적으로 조합해 적는 소리글자(표음 문자)이다.',
                answer: 'O',
                explanation: '한글은 음소 단위로 소리를 적는 표음 문자이며, 자음과 모음을 모아쓰기 합니다.'
            },
            {
                statement: '모음 "ㅗ, ㅏ, ㅜ, ㅓ"는 기본자 ㆍ, ㅡ, ㅣ를 한 번 결합해 만든 초출자이다.',
                answer: 'O',
                explanation: 'ㆍ가 한 번 결합하면 초출자(ㅗㅏㅜㅓ), 두 번 결합하면 재출자(ㅛㅑㅠㅕ)가 됩니다.'
            }
        ]
    },
    {
        id: 'WB_KOR_3',
        subject: '국어',
        icon: '📖',
        examDay: 1,
        title: '복합양식 자료 비판적 읽기 & 발표 표현',
        subtitle: '3.(1) 복합양식 자료 읽기 · 4.(2) 이해하기 쉽게 발표하기',
        estMinutes: 4,
        units: ['3.(1) 복합양식 자료 읽기', '4.(2) 이해하기 쉽게 발표하기'],
        concepts: [
            {
                heading: '① 복합양식 자료 & 비판적 읽기 3대 체크',
                points: [
                    '<strong>복합양식 자료</strong>: 글(문자) + 사진·영상·그래프·소리 등 <strong>둘 이상의 양식</strong>이 결합된 자료 (인터넷 뉴스, 광고, 카드뉴스)',
                    '<strong>비판적 읽기 체크</strong>: ① 본문과 다른 <strong>과장·자극적 제목</strong> ② <strong>세로축을 잘라</strong> 차이를 부풀린 그래프 왜곡 ③ <strong>출처·신뢰성·편향성</strong> 확인'
                ]
            },
            {
                heading: '② 이해하기 쉽게 발표하기 구성 & 청중 분석',
                points: [
                    '발표 전 <strong>청중의 관심·배경지식·수준</strong>을 먼저 분석해야 함',
                    '구성: <strong>도입</strong>(흥미 유발·주제 안내) → <strong>전개</strong>(핵심 내용·시각 자료 제시) → <strong>정리</strong>(내용 요약·마무리)'
                ]
            },
            {
                heading: '③ 준언어적 표현 vs 비언어적 표현 (시험 단골 함정!)',
                points: [
                    '<strong>준언어적 표현 (목소리·음성)</strong>: 목소리 크기, 말하기 속도, 억양, 휴지(잠깐 멈춤)',
                    '<strong>비언어적 표현 (몸짓·시각)</strong>: 표정, 시선 처리, 손짓(제스처), 자세, 옷차림'
                ]
            }
        ],
        blanks: [
            {
                sentence: '문자 외에 사진·영상·소리·그래프 등 둘 이상의 표현 양식이 결합된 자료를 ___ 자료라고 한다.',
                answer: '복합양식',
                choices: ['복합양식', '단일양식', '구술'],
                hint: '여러 양식이 복합적으로 결합!'
            },
            {
                sentence: '발표할 때 목소리의 크기, 말의 속도, 억양처럼 음성과 관련된 표현을 ___ 표현이라고 한다.',
                answer: '준언어적',
                choices: ['준언어적', '비언어적', '문자적'],
                hint: '언어(말소리)에 준하는 음성 요소!'
            },
            {
                sentence: '발표할 때 표정, 시선, 손짓, 자세처럼 몸의 움직임으로 뜻을 전하는 표현을 ___ 표현이라고 한다.',
                answer: '비언어적',
                choices: ['준언어적', '비언어적', '구어적'],
                hint: '말소리가 아닌(非) 시각적 몸짓!'
            }
        ],
        oxList: [
            {
                statement: '그래프의 세로축 시작점을 0이 아닌 중간 숫자부터 자르면 실제보다 차이가 훨씬 커 보이게 왜곡될 수 있다.',
                answer: 'O',
                explanation: '복합양식 자료에서 가장 자주 나오는 통계 왜곡 수법이므로 축의 눈금과 단위를 꼭 확인해야 합니다.'
            },
            {
                statement: '발표 시 청중을 골고루 바라보는 "시선 처리"는 준언어적 표현에 해당한다.',
                answer: 'X',
                explanation: '시선, 표정, 손짓, 자세는 목소리가 아닌 몸의 표현이므로 "비언어적 표현"입니다!'
            },
            {
                statement: '인터넷 뉴스의 제목이 자극적이라면 본문 내용과 출처를 꼼꼼히 대조해 사실 여부를 따져 보아야 한다.',
                answer: 'O',
                explanation: '클릭을 유도하는 과장된 제목(낚시성 제목)에 속지 않도록 비판적으로 읽어야 합니다.'
            }
        ]
    },

    // ===============================================================
    // 🔬 과학 (1일차 · 12/14 월 2교시)
    // ===============================================================
    {
        id: 'WB_SCI_1',
        subject: '과학',
        icon: '🔬',
        examDay: 1,
        title: '마찰 전기 · 검전기 · 전류의 방향',
        subtitle: 'Ⅶ. 전기와 자기 ① · 오직 전자(-)만 이동한다!',
        estMinutes: 5,
        units: ['전기와 자기'],
        quizIds: ['EXAM_SCI_E01', 'EXAM_SCI_E02', 'EXAM_SCI_E03', 'EXAM_SCI_E04', 'EXAM_SCI_E05', 'EXAM_SCI_E06', 'EXAM_SCI_E07', 'EXAM_SCI_E23', 'EXAM_SCI_E24'],
        concepts: [
            {
                heading: '① 마찰 전기 & 전기력 (절대 원칙: 전자만 이동!)',
                points: [
                    '두 물체를 마찰하면 <strong>원자핵(+)은 절대 움직이지 않고, 전자(-)만 이동</strong>함!',
                    '전자를 <strong>잃은 물체 → (+)전하</strong> / 전자를 <strong>얻은 물체 → (-)전하</strong>',
                    '<strong>전기력</strong>: 같은 전하(+와 +, -와 -)는 <strong>밀어냄(척력)</strong> · 다른 전하(+와 -)는 <strong>끌어당김(인력)</strong>'
                ]
            },
            {
                heading: '② 정전기 유도 & 검전기 원리',
                points: [
                    '대전체를 금속 가까이 → 금속 속 <strong>전자(-)가 이동·재배치</strong>됨 (가까운 쪽은 반대 전하, 먼 쪽은 같은 전하)',
                    '검전기 금속판에 (-)대전체 가까이 → 전자가 금속박으로 밀려 내려감 → 두 금속박이 (-)전하를 띠어 <strong>벌어짐</strong>',
                    '(-)대전체 가까이 둔 채 <strong>손가락 접지</strong> 후 치우면 → 전자가 빠져나가 검전기 전체가 <strong>(+)전하로 대전</strong>!'
                ]
            },
            {
                heading: '③ 전류의 방향 vs 실제 전자의 이동 방향',
                points: [
                    '금속 도선에서 실제로 움직이는 입자: <strong>전자(-)</strong> (전지 <strong>-극 → +극</strong>으로 이동)',
                    '약속된 <strong>전류의 방향</strong>: 전지 <strong>+극 → -극</strong> (실제 전자 이동 방향과 <strong>서로 반대!</strong>)'
                ]
            }
        ],
        blanks: [
            {
                sentence: '두 물체를 마찰할 때 원자핵은 이동하지 않고 오직 ___만 이동하여 전기를 띠게 된다.',
                answer: '전자',
                choices: ['전자', '원자핵', '양성자'],
                hint: '가볍고 자유롭게 움직이는 (-)입자!'
            },
            {
                sentence: '대전체를 금속 가까이에 가져갈 때 금속 내부의 전하가 이동해 재배치되는 현상을 ___라고 한다.',
                answer: '정전기 유도',
                choices: ['정전기 유도', '전자기 차단', '전기 분해'],
                hint: '가까이 대기만 해도 전하가 유도됨!'
            },
            {
                sentence: '금속 도선에서 전류의 방향(+극→-극)과 실제 전자의 이동 방향(-극→+극)은 서로 ___이다.',
                answer: '반대',
                choices: ['반대', '같음', '수직'],
                hint: '전류는 +→-, 전자는 -→+!'
            }
        ],
        oxList: [
            {
                statement: '털가죽과 플라스틱 막대를 마찰할 때 플라스틱이 (-)전하를 띠는 것은 (+)원자핵이 털가죽으로 이동했기 때문이다.',
                answer: 'X',
                explanation: '원자핵(+)은 무거워서 절대 이동하지 않습니다! 털가죽의 전자(-)가 플라스틱으로 이동한 것입니다.'
            },
            {
                statement: '대전되지 않은 검전기 금속판에 (-)대전체를 가까이 대면 금속박이 서로 밀어내어 벌어진다.',
                answer: 'O',
                explanation: '금속판의 전자가 금속박으로 밀려 내려가 두 금속박이 모두 (-)전하를 띠며 척력으로 벌어집니다.'
            },
            {
                statement: '양(+)전하를 띤 물체 두 개를 가까이 두면 서로 밀어내는 전기력이 작용한다.',
                answer: 'O',
                explanation: '같은 종류의 전하(+와 +, -와 -)끼리는 서로 밀어내고, 다른 종류(+와 -)끼리는 끌어당깁니다.'
            }
        ]
    },
    {
        id: 'WB_SCI_2',
        subject: '과학',
        icon: '🔬',
        examDay: 1,
        title: '옴의 법칙 · 직렬 vs 병렬 · 전동기',
        subtitle: 'Ⅶ. 전기와 자기 ② · V=IR 계산과 회로·자기장 핵심',
        estMinutes: 5,
        units: ['전기와 자기'],
        quizIds: ['EXAM_SCI_E08', 'EXAM_SCI_E09', 'EXAM_SCI_E10', 'EXAM_SCI_E11', 'EXAM_SCI_E12', 'EXAM_SCI_E13', 'EXAM_SCI_E14', 'EXAM_SCI_E15', 'EXAM_SCI_E16', 'EXAM_SCI_E17', 'EXAM_SCI_E18', 'EXAM_SCI_E19', 'EXAM_SCI_E20', 'EXAM_SCI_E21', 'EXAM_SCI_E22', 'EXAM_SCI_E25', 'EXAM_SCI_E26', 'EXAM_SCI_E27'],
        concepts: [
            {
                heading: '① 옴의 법칙 ($V = I \\times R$)',
                points: [
                    '<strong>전류($I$) = 전압($V$) ÷ 저항($R$)</strong> / <strong>전압($V$) = 전류($I$) × 저항($R$)</strong>',
                    '전류의 세기는 전압에 <strong>비례</strong>하고, 저항에 <strong>반비례</strong>한다',
                    '예: 전압 $6\\text{ V}$, 저항 $3\\ \\Omega$ → 전류 $I = 6 / 3 = 2\\text{ A}$'
                ]
            },
            {
                heading: '② 직렬연결 vs 병렬연결 완벽 비교',
                points: [
                    '<strong>직렬연결</strong>: 길 1개 · <strong>전류 일정</strong> · 전체 저항 <strong>커짐</strong> · 하나 끊기면 <strong>모두 꺼짐</strong> · 전압은 저항에 비례',
                    '<strong>병렬연결 (가정용!)</strong>: 길 여러 개 · <strong>전압 일정</strong> · 전체 저항 <strong>작아짐</strong> · 하나 끊겨도 <strong>독립 작동</strong>'
                ]
            },
            {
                heading: '③ 전류의 자기 작용 & 전동기(모터)',
                points: [
                    '코일 자기장 세기 ↑: <strong>전류 세기 ↑</strong>, <strong>감은 수 ↑</strong>, <strong>철심 넣기</strong>',
                    '전동기 회전 방향 반대로 바꾸기: <strong>전류 방향</strong> 또는 <strong>자석의 극(자기장)</strong> 중 <strong>하나만 반대로!</strong> (둘 다 바꾸면 원래대로!)'
                ]
            }
        ],
        blanks: [
            {
                sentence: '저항이 4 Ω인 도선에 2 A의 전류가 흐를 때, 이 도선에 걸린 전압은 V = I × R = ___ V이다.',
                answer: '8',
                choices: ['2', '6', '8'],
                hint: '2 A × 4 Ω = ?'
            },
            {
                sentence: '가정용 전기 기구는 각 기구에 같은 전압이 걸리고 독립적으로 작동하도록 ___ 연결한다.',
                answer: '병렬',
                choices: ['직렬', '병렬', '혼합'],
                hint: '하나 꺼도 다른 기구가 켜져 있어야 함!'
            },
            {
                sentence: '전동기(모터)의 회전 방향을 반대로 바꾸려면 전류 방향과 자기장 방향 중 ___만 반대로 바꾼다.',
                answer: '하나',
                choices: ['하나', '둘 다', '아무것도 안'],
                hint: '마이너스 × 마이너스 = 플러스처럼 둘 다 바꾸면 원래 방향!'
            }
        ],
        oxList: [
            {
                statement: '저항을 병렬로 여러 개 연결하면 전체 저항은 각 저항보다 더 커진다.',
                answer: 'X',
                explanation: '병렬연결은 전류가 흐를 길이 넓어지므로 전체 저항이 각 저항보다 "작아집니다"! (직렬이 커짐)'
            },
            {
                statement: '직렬연결에서는 각 저항에 흐르는 전류의 세기가 어느 곳이나 같다.',
                answer: 'O',
                explanation: '직렬연결은 전류가 흐르는 길이 한 줄이므로 모든 곳에 같은 세기의 전류가 흐릅니다.'
            },
            {
                statement: '전동기에서 전류의 방향과 자석의 N·S극을 동시에 모두 반대로 바꾸면 코일이 반대 방향으로 회전한다.',
                answer: 'X',
                explanation: '둘 다 동시에 반대로 바꾸면 힘의 방향이 원래와 같아져 회전 방향이 변하지 않습니다! 하나만 바꿔야 합니다.'
            }
        ]
    },
    {
        id: 'WB_SCI_3',
        subject: '과학',
        icon: '🔬',
        examDay: 1,
        title: '연주 시차 · 별의 등급 · 색과 성단 · 우리은하',
        subtitle: 'Ⅷ. 별과 우주 · 사각지대 완전 정복 핵심 공식!',
        estMinutes: 5,
        units: ['별과 우주'],
        concepts: [
            {
                heading: '① 연주 시차 & 별까지의 거리',
                points: [
                    '원인: 지구가 태양 주위를 <strong>공전</strong>하여 관측 위치가 달라지기 때문',
                    '공식: <strong>거리($\\text{pc}$) = $1 \\div$ 연주시차(초)</strong> → 시차가 <strong>클수록 가까운 별!</strong> (예: $0.2"$ → $1/0.2 = 5\\text{ pc}$)'
                ]
            },
            {
                heading: '② 겉보기 등급 vs 절대 등급 & 밝기 비',
                points: [
                    '등급 숫자가 <strong>작을수록 밝은 별!</strong> (1등급 차 ≈ 2.5배 · <strong>5등급 차 = 100배</strong>)',
                    '<strong>겉보기 등급</strong>: 지구에서 본 밝기 / <strong>절대 등급</strong>: <strong>10 pc</strong> 거리에 놓았을 때의 실제 밝기',
                    '거리 판별: <strong>겉보기 < 절대 → 10 pc보다 가깝다</strong> / 같음 → 10 pc / 겉보기 > 절대 → 10 pc보다 멀다'
                ]
            },
            {
                heading: '③ 별의 색 · 성단 · 우리은하 · 우주 팽창',
                points: [
                    '표면 온도: <strong>푸른색(고온) > 흰색 > 노란색 > 붉은색(저온)</strong>',
                    '<strong>산개 성단</strong>(푸른 젊은 별·엉성) vs <strong>구상 성단</strong>(붉은 늙은 별·공 모양 빽빽)',
                    '<strong>우리은하</strong>: <strong>막대 나선 은하</strong>, 태양계는 중심에서 약 8.5 kpc(3만 광년) 나선팔에 위치 · 풍선 점 모형 = 은하 사이 공간이 커지는 <strong>우주 팽창</strong>'
                ]
            }
        ],
        blanks: [
            {
                sentence: '어떤 별의 연주 시차가 0.2초일 때 지구에서 이 별까지의 거리는 1 ÷ 0.2 = ___ pc이다.',
                answer: '5',
                choices: ['0.2', '5', '20'],
                hint: '1 ÷ 0.2 = 10 ÷ 2!'
            },
            {
                sentence: '1등급인 별은 6등급인 별(5등급 차이)보다 정확히 ___배 더 밝다.',
                answer: '100',
                choices: ['5', '25', '100'],
                hint: '5등급 차 = 100배 (시험 100% 출제!)'
            },
            {
                sentence: '어떤 별의 겉보기 등급(1등급)이 절대 등급(4등급)보다 작다면, 이 별은 10 pc보다 ___ 있다.',
                answer: '가까이',
                choices: ['가까이', '멀리', '정확히 10 pc에'],
                hint: '지구에서 더 밝게(작은 등급) 보인다는 건 가까이 있다는 뜻!'
            },
            {
                sentence: '표면 온도가 가장 높은 별의 색깔은 ___색 계열이다.',
                answer: '푸른',
                choices: ['푸른', '노란', '붉은'],
                hint: '가스레인지 불꽃도 파란 불꽃이 제일 뜨거워요!'
            }
        ],
        oxList: [
            {
                statement: '연주 시차가 큰 별일수록 지구에서 더 멀리 떨어져 있는 별이다.',
                answer: 'X',
                explanation: '연주 시차와 거리는 반비례합니다! 연주 시차가 클수록 지구에서 "가까운" 별입니다.'
            },
            {
                statement: '구상 성단은 주로 붉은색의 나이 많은 별들이 공 모양으로 빽빽하게 모여 있다.',
                answer: 'O',
                explanation: '구상 성단 = 붉은 늙은 별·공 모양 빽빽 / 산개 성단 = 푸른 젊은 별·엉성하게 분포!'
            },
            {
                statement: '태양계는 우리은하의 정중앙에 고정되어 있다.',
                answer: 'X',
                explanation: '태양계는 막대 나선 은하인 우리은하 중심에서 약 8.5 kpc(약 3만 광년) 떨어진 나선팔에 위치합니다.'
            }
        ]
    },

    // ===============================================================
    // 📜 역사 (2일차 · 12/15 화 1교시)
    // ===============================================================
    {
        id: 'WB_HIS_1',
        subject: '역사',
        icon: '📜',
        examDay: 2,
        title: '냉전 체제(미국 vs 소련) · 제3 세계 · 냉전 해체',
        subtitle: 'Ⅶ-01. 냉전 체제와 제3 세계 · 오답 1위 단원 완전 정복!',
        estMinutes: 5,
        units: ['냉전과 제3 세계'],
        concepts: [
            {
                heading: '① 냉전의 뜻 & 미국 진영 vs 소련 진영 완벽 대비',
                points: [
                    '<strong>냉전</strong>: 제2차 세계 대전 후 미국·소련이 직접 전면전(열전) 없이 이념·군사·경제적으로 대립한 상태 (단, 한국·베트남 전쟁 같은 지역 전쟁 발생)',
                    '<strong>🇺🇸 미국 진영 (제1 세계)</strong>: <strong>자본주의·자유 민주주의</strong> · 트루먼 독트린 · 마셜 계획 · 군사동맹 <strong>NATO(북대서양 조약 기구)</strong>',
                    '<strong>🚩 소련 진영 (제2 세계)</strong>: <strong>사회주의(공산주의)</strong> · 코민포름 · 군사동맹 <strong>바르샤바 조약 기구</strong>'
                ]
            },
            {
                heading: '② 제3 세계 & 비동맹 운동',
                points: [
                    '<strong>제3 세계</strong>: 제2차 세계 대전 이후 독립한 <strong>아시아·아프리카 신생 독립국</strong> 중심',
                    '미·소 어느 쪽에도 속하지 않는 <strong>비동맹 독자 노선</strong> 추구 → <strong>1955년 반둥 회의</strong>에서 <strong>평화 10원칙</strong> 채택!'
                ]
            },
            {
                heading: '③ 냉전의 종식 (해체) — 시험 최다 출제!',
                points: [
                    '1980년대 말 <strong>동유럽 사회주의권의 변화</strong>(베를린 장벽 붕괴 등)와 <strong>1991년 소련 해체</strong>를 계기로 냉전 체제 종식!'
                ]
            }
        ],
        blanks: [
            {
                sentence: '냉전 시기 미국은 ___ 진영(NATO), 소련은 사회주의 진영(바르샤바 조약 기구)의 중심이었다.',
                answer: '자본주의',
                choices: ['자본주의', '봉건주의', '비동맹'],
                hint: '자유 민주주의와 시장 경제!'
            },
            {
                sentence: '아시아·아프리카 신생 독립국들이 미·소 어느 진영에도 속하지 않고 독자 노선을 추구한 흐름을 ___라고 한다.',
                answer: '제3 세계',
                choices: ['제3 세계', '제1 세계', '북대서양 조약 기구'],
                hint: '1세계(미국), 2세계(소련) 밖의 비동맹 노선!'
            },
            {
                sentence: '제3 세계 국가들은 1955년 ___ 회의를 열어 식민지 반대와 평화 공존을 담은 평화 10원칙을 채택했다.',
                answer: '반둥',
                choices: ['반둥', '파리', '베를린'],
                hint: '인도네시아의 도시 이름!'
            },
            {
                sentence: '냉전 질서가 완전히 무너지는 결정적 전환점이 된 사건은 동유럽의 변화와 1991년 ___ 해체이다.',
                answer: '소련',
                choices: ['소련', '미국', '유엔'],
                hint: '1991년 사회주의 진영의 중심 국가가 해체됨!'
            }
        ],
        oxList: [
            {
                statement: '냉전 시기에는 미국과 소련이 서로 직접 핵전쟁과 전면전을 계속 벌였다.',
                answer: 'X',
                explanation: '직접 전면전 없이 대립한 것이 "냉전"입니다! 실제 무력 충돌은 한국·베트남 같은 지역 전쟁으로 나타났습니다.'
            },
            {
                statement: 'NATO(북대서양 조약 기구)는 미국 중심 자본주의 진영의 군사 동맹이다.',
                answer: 'O',
                explanation: '미국 중심은 NATO, 소련 중심은 바르샤바 조약 기구로 짝지어 외우세요!'
            },
            {
                statement: '냉전 체제는 제1차 세계 대전이 끝나면서 해체되었다.',
                answer: 'X',
                explanation: '냉전은 제2차 세계 대전 이후에 시작되어, 동유럽 변화와 1991년 소련 해체로 종식되었습니다!'
            }
        ]
    },
    {
        id: 'WB_HIS_2',
        subject: '역사',
        icon: '📜',
        examDay: 2,
        title: '민주주의·인권 운동 & 세계화의 과제',
        subtitle: 'Ⅶ-02~03. 세계 인권 선언 · 차별 철폐 · WTO·EU·파리 협정',
        estMinutes: 4,
        units: ['민주주의와 인권', '세계화'],
        concepts: [
            {
                heading: '① 민주주의 vs 인권 개념 구별',
                points: [
                    '<strong>민주주의</strong>: 국민이 정치에 참여하고 권력을 통제하는 <strong>정치 운영 원리</strong>',
                    '<strong>인권</strong>: 인간이라는 이유만으로 누구나 누려야 할 <strong>기본적 권리</strong> (1948년 유엔 <strong>세계 인권 선언</strong> 채택)'
                ]
            },
            {
                heading: '② 전후 차별 철폐 운동 핵심 인물 2명',
                points: [
                    '미국 흑인 민권 운동: <strong>마틴 루서 킹</strong> (비폭력 운동)',
                    '남아프리카 공화국 인종차별(<strong>아파르트헤이트</strong>) 폐지: <strong>넬슨 만델라</strong>'
                ]
            },
            {
                heading: '③ 세계화의 촉진·기구·양면성',
                points: [
                    '촉진 요인: <strong>교통·정보 통신의 발달</strong> / 대표 기구: <strong>WTO</strong>(세계 무역 기구·자유무역), <strong>EU</strong>(유럽 연합)',
                    '긍정: 국가 간 교류·협력 확대 / <strong>과제</strong>: 국가·계층 간 <strong>경제·정보 격차</strong>, 경제 위기·감염병 확산, 기후 변화 → <strong>파리 협정</strong>'
                ]
            }
        ],
        blanks: [
            {
                sentence: '1948년 유엔(UN)은 모든 인간의 기본 권리를 명시한 ___ 선언을 채택하였다.',
                answer: '세계 인권',
                choices: ['세계 인권', '독립', '평화 10원칙'],
                hint: '전 세계 사람의 인권을 선언!'
            },
            {
                sentence: '남아프리카 공화국의 인종 차별 정책(아파르트헤이트) 폐지를 이끈 인물은 ___이다.',
                answer: '넬슨 만델라',
                choices: ['넬슨 만델라', '마틴 루서 킹', '트루먼'],
                hint: '남아공 최초의 흑인 대통령!'
            },
            {
                sentence: '자유 무역 질서를 관리하는 대표적인 국제 경제 기구는 ___(세계 무역 기구)이다.',
                answer: 'WTO',
                choices: ['WTO', 'NATO', 'WHO'],
                hint: 'World Trade Organization!'
            }
        ],
        oxList: [
            {
                statement: '민주주의는 정치 권력을 구성·행사하는 원리이고, 인권은 모든 사람이 누려야 할 기본 권리이다.',
                answer: 'O',
                explanation: '두 개념은 밀접하게 연결되어 있지만 "정치 원리(민주주의)"와 "기본 권리(인권)"로 구분됩니다.'
            },
            {
                statement: '세계화가 진행되면서 국가 간 경제 격차와 문화 충돌 문제는 완전히 사라졌다.',
                answer: 'X',
                explanation: '세계화는 교류 확대라는 긍정적 면과 함께 빈부·정보 격차, 위기 확산, 환경 문제 등의 과제도 함께 가져왔습니다.'
            },
            {
                statement: '전 지구적 기후 변화에 대응하기 위해 국제 사회가 맺은 대표적 협약은 파리 협정이다.',
                answer: 'O',
                explanation: '기후 변화·온실가스 감축을 위해 국제 사회가 체결한 협약이 파리 협정입니다.'
            }
        ]
    },

    // ===============================================================
    // 🔤 영어 (2일차 · 12/15 화 2교시)
    // ===============================================================
    {
        id: 'WB_ENG_1',
        subject: '영어',
        icon: '🔤',
        examDay: 2,
        title: '7과 가주어 It(for/of) · 5형식 call · 계절 축제',
        subtitle: "Lesson 7. Let's Enjoy Festivals · 함정 1순위 of vs for!",
        estMinutes: 5,
        units: ["Lesson 7. Let's Enjoy Festivals"],
        concepts: [
            {
                heading: '① 가주어 It + 진주어 to부정사 (for vs of 핵심 함정!)',
                points: [
                    '구조: <strong>It is + 형용사 + (for / of + 목적격) + to부정사</strong> (It은 해석 X, to~가 진짜 주어)',
                    '일반 형용사(easy, hard, important, fun) → <strong>for + 목적격</strong>',
                    '<strong>사람의 성품 형용사(kind, nice, wise, polite, careless, foolish)</strong> → 무조건 <strong>of + 목적격</strong>! ★'
                ]
            },
            {
                heading: '② 5형식 동사 call / name + A + B',
                points: [
                    '<strong>call + 목적어(A) + 명사(B)</strong> = "A를 B라고 부르다"',
                    '예: People <strong>call it the Midsummer festival</strong>. (목적어와 명사 사이에 to나 as를 넣지 않음!)'
                ]
            },
            {
                heading: '③ 본문 4대 계절 축제 & 의사소통',
                points: [
                    '선호 묻기: <strong>Which do you like more(better), A or B?</strong> → I like A more.',
                    '봄 <strong>스페인 파야스</strong>(거대 인형 불태움) · 여름 <strong>스웨덴 미드소마</strong>(꽃 화환·춤) · 가을 <strong>멕시코 망자의 날</strong>(조상 기림) · 겨울 <strong>알래스카 퍼 론디</strong>(개썰매)'
                ]
            }
        ],
        blanks: [
            {
                sentence: 'It is very kind ___ you to help me. (성품 형용사 kind 뒤 전치사는?)',
                answer: 'of',
                choices: ['for', 'of', 'to'],
                hint: 'kind, nice, wise, careless = 사람 성품 → 무조건 of!'
            },
            {
                sentence: 'It is important ___ students to read books every day.',
                answer: 'for',
                choices: ['for', 'of', 'with'],
                hint: 'important는 사람 성품이 아닌 일반 형용사!'
            },
            {
                sentence: 'People ___ this celebration the Midsummer festival. (A를 B라고 부르다)',
                answer: 'call',
                choices: ['call', 'say', 'tell'],
                hint: '5형식 동사 call + 목적어 + 목적격보어(명사)!'
            }
        ],
        oxList: [
            {
                statement: '"It is careless for him to lose his key."는 문법적으로 옳은 문장이다.',
                answer: 'X',
                explanation: 'careless(부주의한)는 사람의 성품을 나타내는 형용사이므로 for가 아니라 "of him"을 써야 합니다!'
            },
            {
                statement: '"It is fun to enjoy festivals around the world."에서 It은 가주어, to enjoy 이하는 진주어이다.',
                answer: 'O',
                explanation: 'to부정사 주어가 길 때 맨 앞에 가주어 It을 두고 진주어를 뒤로 보냅니다.'
            },
            {
                statement: '본문에서 겨울에 개썰매 경주가 열리는 축제는 알래스카의 Fur Rendezvous(퍼 론디)이다.',
                answer: 'O',
                explanation: '봄 스페인 파야스 / 여름 스웨덴 미드소마 / 가을 멕시코 망자의 날 / 겨울 알래스카 퍼 론디!'
            }
        ]
    },
    {
        id: 'WB_ENG_2',
        subject: '영어',
        icon: '🔤',
        examDay: 2,
        title: '8과 현재완료(been/gone) & -thing+형용사 어순',
        subtitle: 'Lesson 8. Time Travel · 아람이 오답 집중 구간 완전 돌파!',
        estMinutes: 5,
        units: ['Lesson 8. Time Travel'],
        concepts: [
            {
                heading: '① 현재완료 (have / has + p.p.) 3가지 용법 & 의문·부정',
                points: [
                    '<strong>계속</strong>(for+기간 / since+시점) · <strong>경험</strong>(ever / never / before / twice) · <strong>완료</strong>(just / already / yet) · <strong>결과</strong>(has lost → 지금도 없음)',
                    '의문문: <strong>Have / Has + 주어 + (ever) + p.p.?</strong> / 부정문: <strong>have not(haven\'t) + p.p.</strong>',
                    '★ <strong>절대 금지!</strong> <code>yesterday, ~ ago, last night, in 2020</code> 같은 명백한 과거 부사와 함께 못 씀!'
                ]
            },
            {
                heading: '② have been to vs have gone to (오답 1순위!)',
                points: [
                    '<strong>have been to + 장소</strong>: "~에 <strong>가 본 적이 있다</strong>" (경험 · 지금은 여기 있음 · I/You 가능!)',
                    '<strong>have gone to + 장소</strong>: "~에 <strong>가 버리고 지금 여기 없다</strong>" (결과 · <strong>I/You 주어에는 못 씀!</strong>)',
                    '예: "나는 파리에 두 번 가본 적이 있다" = <strong>I have been to Paris twice.</strong>'
                ]
            },
            {
                heading: '③ -thing + 형용사 + (to부정사) 어순 (오답 1순위!)',
                points: [
                    '<code>something / anything / nothing</code>은 <strong>형용사가 반드시 뒤에서 수식!</strong>',
                    '순서 공식: <strong>[something / anything / nothing] + [형용사] + [to + 동사원형]</strong>',
                    '예: 읽을 흥미로운 무언가 = <strong>something interesting to read</strong> (interesting something ❌!)'
                ]
            }
        ],
        blanks: [
            {
                sentence: '나는 파리에 두 번 가 본 적이 있다 → I have ___ to Paris twice.',
                answer: 'been',
                choices: ['been', 'gone', 'went'],
                hint: '가본 적 있다(경험) = have been to!'
            },
            {
                sentence: '읽을 흥미로운 무언가 → something ___ to read',
                answer: 'interesting',
                choices: ['interesting', 'to interesting', 'interestingly'],
                hint: '-thing + 형용사 + to부정사 어순!'
            },
            {
                sentence: 'A: ___ you ever ridden a horse? B: Yes, I have.',
                answer: 'Have',
                choices: ['Have', 'Did', 'Are'],
                hint: '현재완료(p.p. = ridden)의 의문문은 Have/Has로 시작!'
            },
            {
                sentence: 'I have lived in Seoul ___ five years. (기간 앞 전치사)',
                answer: 'for',
                choices: ['for', 'since', 'ago'],
                hint: '숫자 기간(five years) 앞은 for, 시작 시점(2020) 앞은 since!'
            }
        ],
        oxList: [
            {
                statement: '"I have met him yesterday."는 문법적으로 올바른 현재완료 문장이다.',
                answer: 'X',
                explanation: 'yesterday는 명백한 과거 시점이므로 현재완료와 함께 쓸 수 없고 "I met him yesterday."로 써야 합니다!'
            },
            {
                statement: '"I have gone to Jeju Island twice."는 "제주도에 두 번 가 본 적이 있다"라는 뜻으로 맞다.',
                answer: 'X',
                explanation: 'have gone to는 "가버리고 지금 없다"는 뜻이라 주어 I와 함께 못 씁니다! "I have been to~"가 정답!'
            },
            {
                statement: '"I want to drink something cold."처럼 -thing 대명사는 형용사가 뒤에서 꾸며 준다.',
                answer: 'O',
                explanation: 'something/anything/nothing + 형용사 (+ to부정사) 어순을 꼭 기억하세요!'
            }
        ]
    },

    // ===============================================================
    // 📐 수학 (3일차 · 12/16 수 1교시)
    // ===============================================================
    {
        id: 'WB_MATH_1',
        subject: '수학',
        icon: '📐',
        examDay: 3,
        title: '피타고라스 정리 & 단골 직각삼각형 수 암기',
        subtitle: 'Ⅴ. 피타고라스 정리 · 8-15-17 오답 7회 여기서 끝내자!',
        estMinutes: 5,
        units: ['피타고라스 정리'],
        concepts: [
            {
                heading: '① 피타고라스 정리 핵심 공식',
                points: [
                    '직각삼각형에서 직각을 낀 두 변이 $a, b$이고 가장 긴 <strong>빗변이 $c$</strong>일 때: $$a^2 + b^2 = c^2$$',
                    '<strong>주의!</strong> 구하려는 변이 빗변이면 <strong>제곱해서 더하기($a^2+b^2$)</strong>, 짧은 변이면 <strong>제곱해서 빼기($c^2-a^2$)</strong>!'
                ]
            },
            {
                heading: '② 계산 시간 10배 줄이는 "필수 피타고라스 수" 5세트!',
                points: [
                    '<strong>$(3,\\ 4,\\ 5)$</strong> → 2배: <strong>$(6,\\ 8,\\ 10)$</strong> · 3배: <strong>$(9,\\ 12,\\ 15)$</strong>',
                    '<strong>$(5,\\ 12,\\ 13)$</strong> → $25 + 144 = 169 = 13^2$',
                    '<strong>$(8,\\ 15,\\ 17)$</strong> → $64 + 225 = 289 = 17^2$ ★ (아람이 7번 틀린 단골 수!)'
                ]
            },
            {
                heading: '③ 직각삼각형 넓이 & 판별 문제 요령',
                points: [
                    '직각삼각형 넓이 = $\\frac{1}{2} \\times \\text{(직각을 낀 두 변의 곱)}$ (빗변은 넓이 계산에 쓰지 않음!)',
                    '예: 빗변 $13$, 한 변 $5$ → 나머지 직각변은 $12$ → 넓이 = $\\frac{1}{2} \\times 5 \\times 12 = 30$'
                ]
            }
        ],
        blanks: [
            {
                sentence: '직각을 낀 두 변이 8 cm와 15 cm인 직각삼각형의 빗변 길이는 ___ cm이다. (64 + 225 = 289)',
                answer: '17',
                choices: ['16', '17', '19'],
                hint: '(8, 15, 17) 세트 꼭 외우기! 17 × 17 = 289!'
            },
            {
                sentence: '직각을 낀 두 변이 5 cm와 12 cm인 직각삼각형의 빗변 길이는 ___ cm이다.',
                answer: '13',
                choices: ['13', '14', '15'],
                hint: '(5, 12, 13) 세트! 25 + 144 = 169!'
            },
            {
                sentence: '빗변이 10 cm, 한 변이 6 cm인 직각삼각형의 나머지 한 변은 ___ cm이다.',
                answer: '8',
                choices: ['4', '8', '9'],
                hint: '(6, 8, 10) = (3, 4, 5)의 2배! 100 - 36 = 64!'
            },
            {
                sentence: '직각을 낀 두 변이 9 cm와 12 cm인 직각삼각형의 빗변 길이는 ___ cm이다.',
                answer: '15',
                choices: ['14', '15', '18'],
                hint: '(9, 12, 15) = (3, 4, 5)의 3배!'
            }
        ],
        oxList: [
            {
                statement: '세 변의 길이가 8 cm, 15 cm, 17 cm인 삼각형은 직각삼각형이다.',
                answer: 'O',
                explanation: '$8^2 + 15^2 = 64 + 225 = 289 = 17^2$이므로 완벽한 직각삼각형입니다!'
            },
            {
                statement: '세 변의 길이가 4 cm, 5 cm, 6 cm인 삼각형은 직각삼각형이다.',
                answer: 'X',
                explanation: '$4^2 + 5^2 = 16 + 25 = 41 \\neq 36(6^2)$이므로 직각삼각형이 아닙니다!'
            },
            {
                statement: '빗변이 13 cm이고 한 변이 5 cm인 직각삼각형의 넓이는 $\\frac{1}{2} \\times 13 \\times 5 = 32.5\\text{ cm}^2$이다.',
                answer: 'X',
                explanation: '넓이는 "직각을 낀 두 변"으로 구해야 합니다! 나머지 변이 12 cm이므로 $\\frac{1}{2} \\times 5 \\times 12 = 30\\text{ cm}^2$입니다!'
            }
        ]
    },
    {
        id: 'WB_MATH_2',
        subject: '수학',
        icon: '📐',
        examDay: 3,
        title: '삼각형 닮음 조건 · 닮음비(넓이·부피) · 무게중심',
        subtitle: 'Ⅴ. 도형의 닮음 · 사각지대 핵심 공식 3개 한 방 정리!',
        estMinutes: 5,
        units: ['닮음과 닮음비', '삼각형의 무게중심', '삼각형과 넓이의 비', '평행사변형과 넓이'],
        concepts: [
            {
                heading: '① 삼각형의 닮음 조건 3가지',
                points: [
                    '<strong>SSS 닮음</strong>: 세 쌍의 대응변의 길이의 비가 같을 때',
                    '<strong>SAS 닮음</strong>: 두 쌍의 대응변 길이의 비가 같고, 그 <strong>끼인각</strong>이 같을 때',
                    '<strong>AA 닮음</strong>: 두 쌍의 대응각의 크기가 각각 같을 때 (★ 시험 최빈출!)'
                ]
            },
            {
                heading: '② 닮음비 → 둘레비 · 넓이비 · 부피비 (제곱·세제곱 주의!)',
                points: [
                    '닮음비가 $a : b$이면 → <strong>둘레의 비 $= a : b$</strong>',
                    '<strong>넓이의 비 $= a^2 : b^2$</strong> (예: 닮음비 $2:3$ → 넓이비 $4:9$)',
                    '<strong>부피의 비 $= a^3 : b^3$</strong> (예: 닮음비 $2:3$ → 부피비 $8:27$)'
                ]
            },
            {
                heading: '③ 삼각형의 무게중심 G & 중점연결정리',
                points: [
                    '<strong>무게중심 G</strong>: 세 중선의 교점 · 각 중선을 꼭짓점 쪽부터 <strong>$2 : 1$</strong>로 나눔 · 세 중선은 삼각형 넓이를 <strong>6등분!</strong>',
                    '<strong>중점연결정리</strong>: 두 변의 중점을 이은 선분 $MN \\parallel BC$이고, $MN = \\frac{1}{2} BC$'
                ]
            }
        ],
        blanks: [
            {
                sentence: '두 닮은 도형의 닮음비가 2 : 3일 때, 넓이의 비는 ___ 이다.',
                answer: '4 : 9',
                choices: ['2 : 3', '4 : 9', '8 : 27'],
                hint: '넓이비는 닮음비의 제곱 ($2^2 : 3^2$)!'
            },
            {
                sentence: '두 닮은 입체도형의 닮음비가 1 : 2일 때, 부피의 비는 ___ 이다.',
                answer: '1 : 8',
                choices: ['1 : 2', '1 : 4', '1 : 8'],
                hint: '부피비는 닮음비의 세제곱 ($1^3 : 2^3$)!'
            },
            {
                sentence: '삼각형의 무게중심 G는 세 중선의 길이를 꼭짓점으로부터 각각 ___로 나눈다.',
                answer: '2 : 1',
                choices: ['1 : 1', '2 : 1', '3 : 1'],
                hint: '꼭짓점 쪽이 2, 변의 중점 쪽이 1!'
            },
            {
                sentence: '삼각형에서 두 쌍의 대응각의 크기가 각각 같으면 두 삼각형은 ___ 닮음이다.',
                answer: 'AA',
                choices: ['SSS', 'SAS', 'AA'],
                hint: '각(Angle) 2개만 같아도 닮음!'
            }
        ],
        oxList: [
            {
                statement: '두 닮은 삼각형의 닮음비가 3 : 4이면, 넓이의 비도 3 : 4이다.',
                answer: 'X',
                explanation: '둘레의 비가 3 : 4이고, 넓이의 비는 제곱인 9 : 16입니다!'
            },
            {
                statement: '삼각형의 세 중선에 의해 나누어지는 6개의 작은 삼각형의 넓이는 모두 같다.',
                answer: 'O',
                explanation: '무게중심 G를 지나는 세 중선은 삼각형의 넓이를 정확히 6등분합니다.'
            },
            {
                statement: '삼각형의 두 변의 중점을 연결한 선분의 길이는 나머지 한 변의 길이의 $\\frac{1}{2}$이다.',
                answer: 'O',
                explanation: '삼각형의 중점연결정리: 나머지 한 변과 평행하고 길이는 정확히 절반입니다.'
            }
        ]
    },
    {
        id: 'WB_MATH_3',
        subject: '수학',
        icon: '📐',
        examDay: 3,
        title: '경우의 수(합·곱·대표 뽑기) & 확률(여사건)',
        subtitle: 'Ⅵ. 확률 · 사각지대 필수 공식 & 함정 ÷2 / 1-p 완벽 정리!',
        estMinutes: 5,
        units: ['경우의 수', '확률의 뜻과 성질', '확률의 계산'],
        concepts: [
            {
                heading: '① 경우의 수: 더하기(+) vs 곱하기(×)',
                points: [
                    '<strong>"또는 / ~이거나"</strong> (동시에 일어나지 않음) → <strong>합의 법칙 (+)</strong>',
                    '<strong>"동시에 / 연이어 / 그리고"</strong> → <strong>곱의 법칙 (×)</strong>',
                    '한 줄 세우기 $n$명: $n \\times (n-1) \\times \\cdots \\times 1$'
                ]
            },
            {
                heading: '② 대표 뽑기 (자격이 다를 때 vs 같을 때 ★)',
                points: [
                    '<strong>자격이 다른 대표 2명</strong> (회장·부회장): $n \\times (n-1)$',
                    '<strong>자격이 같은 대표 2명</strong> (청소 당번 2명): $\\dfrac{n \\times (n-1)}{2}$ ★ (순서 중복 $\\div 2$ 잊지 말기!)'
                ]
            },
            {
                heading: '③ 확률의 성질 & 여사건("적어도 하나")',
                points: [
                    '확률의 범위: $0 \\le p \\le 1$ (절대 안 일어남 $= 0$, 반드시 일어남 $= 1$)',
                    '<strong>"적어도 하나 ~", "~하지 않을 확률"</strong> → <strong>$1 - (\\text{반대 사건의 확률})$</strong> ★',
                    '<strong>비복원 추출</strong>(꺼낸 공을 다시 넣지 않음): 두 번째 뽑을 때 분모(전체)와 남은 개수가 1씩 줄어듦!'
                ]
            }
        ],
        blanks: [
            {
                sentence: '두 사건 A, B가 동시에 일어나지 않을 때, A 또는 B가 일어나는 경우의 수는 두 경우의 수를 서로 ___한다.',
                answer: '더',
                choices: ['더', '곱', '빼'],
                hint: '"또는" → 합의 법칙(+)!'
            },
            {
                sentence: '5명 중에서 자격이 같은 청소 당번 2명을 뽑는 경우의 수는 (5 × 4) ÷ 2 = ___가지이다.',
                answer: '10',
                choices: ['10', '20', '25'],
                hint: 'A-B와 B-A가 같으므로 2로 나누기!'
            },
            {
                sentence: '동전 2개를 동시에 던질 때 "적어도 한 개는 앞면"이 나올 확률은 1 - (모두 뒷면: 1/4) = ___이다.',
                answer: '3/4',
                choices: ['1/4', '1/2', '3/4'],
                hint: '여사건 공식: 1 - 1/4 = 3/4!'
            }
        ],
        oxList: [
            {
                statement: '5명 중 회장 1명과 부회장 1명을 뽑는 경우의 수는 5 × 4 ÷ 2 = 10가지이다.',
                answer: 'X',
                explanation: '회장과 부회장은 "자격이 다르므로" 2로 나누면 안 됩니다! 5 × 4 = 20가지입니다.'
            },
            {
                statement: '어떤 사건이 절대로 일어나지 않을 확률은 0이고, 반드시 일어날 확률은 1이다.',
                answer: 'O',
                explanation: '모든 확률 $p$는 항상 $0 \\le p \\le 1$ 범위에 있습니다.'
            },
            {
                statement: '주머니에서 공을 하나 꺼내고 "다시 넣지 않고" 두 번째 공을 꺼낼 때도 전체 공의 개수는 처음과 같다.',
                answer: 'X',
                explanation: '다시 넣지 않았으므로(비복원 추출) 두 번째 뽑을 때는 전체 공의 개수가 1개 줄어듭니다!'
            }
        ]
    },

    // ===============================================================
    // 漢 한문 (3일차 · 12/16 수 2교시)
    // ===============================================================
    {
        id: 'WB_HAN_1',
        subject: '한문',
        icon: '漢',
        examDay: 3,
        title: '15과 자(字)·호(號) & 16과 양심·청렴 성어',
        subtitle: '15~16과 원문 구문(何益·不如不償) & 헷갈리는 청렴 사자성어',
        estMinutes: 5,
        units: ['15과 자(字)와 호(號)', '16과 옛사람의 삶과 바른 태도'],
        concepts: [
            {
                heading: '① 15과 자(字)와 호(號) 핵심 원문',
                points: [
                    '<strong>古之人, 以字代名者, 多矣</strong>: 옛사람 중 자(字)로써 이름(名)을 대신하는 사람이 많았다 (以=~로써, 者=~하는 사람)',
                    '<strong>名</strong>(부모가 지은 본명, 남이 부르면 失禮) / <strong>字</strong>(성인 후 본명 대신 부름) / <strong>號</strong>(스스로·남이 짓는 별칭)',
                    '성어: <strong>名不虛傳</strong>(명불허전) · <strong>人死留名</strong>(인사유명)'
                ]
            },
            {
                heading: '② 16과 본문 핵심 구문 (아람이 최근 미해결 오답!)',
                points: [
                    '<strong>何益?</strong>: 무슨 이익이 있겠는가? (설의법 → 이익이 없다)',
                    '<strong>不如不償</strong>: 값을 치르지 않는 것만 못하다 (치르지 않는 게 낫다)',
                    '<strong>吾心得安</strong>: 내 마음이 편안해질 수 있다 (여기서 <strong>得 = 可(~할 수 있다)</strong>!)'
                ]
            },
            {
                heading: '③ 16과 양심·청렴 성어 완벽 구별 (오답 5회 구간!)',
                points: [
                    '<strong>三馬太守(삼마태수)</strong> = <strong>淸白吏(청백리)</strong>: 청렴하고 검소한 관리',
                    '<strong>淸廉潔白(청렴결백)</strong>: 마음이 맑고 깨끗하며 재물 욕심이 없음',
                    '<strong>公明正大(공명정대)</strong>: 하는 일이나 태도가 공평하고 명백하며 정당함',
                    '<strong>禮義廉恥(예의염치)</strong>: 예절·의리·청렴·부끄러움을 아는 마음'
                ]
            }
        ],
        blanks: [
            {
                sentence: '16과 본문 "人必取去, 何益? ___."에서 밑줄은 "값을 치르지 않는 것만 못하다"라는 뜻이다.',
                answer: '不如不償',
                choices: ['不如不償', '吾心得安', '以字代名'],
                hint: '不(아니) 如(같을) 不(아니) 償(갚을)!'
            },
            {
                sentence: '마음이 맑고 깨끗하며 재물에 대한 탐욕이 없음을 뜻하는 성어는 ___(청렴결백)이다.',
                answer: '淸廉潔白',
                choices: ['淸廉潔白', '公明正大', '名不虛傳'],
                hint: '맑을 청(淸), 청렴할 렴(廉), 깨끗할 결(潔), 흰 백(白)!'
            },
            {
                sentence: '하는 일이나 태도가 사사로움이 없이 공평하고 정당함을 뜻하는 성어는 ___(공명정대)이다.',
                answer: '公明正大',
                choices: ['公明正大', '三馬太守', '人死留名'],
                hint: '공평할 공(公), 밝을 명(明), 바를 정(正), 클 대(大)!'
            }
        ],
        oxList: [
            {
                statement: '옛사람들은 성인이 된 뒤에도 어른의 본명(名)을 직접 부르는 것을 예의라고 여겼다.',
                answer: 'X',
                explanation: '본명(名)을 직접 부르는 것은 失禮(실례)로 여겨, 본명 대신 자(字)나 호(號)를 불렀습니다!'
            },
            {
                statement: '16과 "吾心得安"에서 "得"은 "~을 얻다"보다 "~할 수 있다(可)"의 뜻으로 풀이한다.',
                answer: 'O',
                explanation: '"내 마음이 편안해질 수 있다"로 풀이하는 핵심 출제 포인트입니다!'
            },
            {
                statement: '三馬太守(삼마태수)는 청렴하고 검소한 관리(淸白吏)를 상징하는 성어이다.',
                answer: 'O',
                explanation: '송흠이 말 세 필만 거느리고 검소하게 부임한 고사에서 유래한 청렴의 상징입니다.'
            }
        ]
    },
    {
        id: 'WB_HAN_2',
        subject: '한문',
        icon: '漢',
        examDay: 3,
        title: '17과 만덕의 선행 & 18과 황희와 말 관련 성어',
        subtitle: '17~18과 之의 쓰임 · 상대자(此↔彼) · 말 성어 4종 구별',
        estMinutes: 5,
        units: ['17과 만덕의 선행', '18과 비교와 공정한 마음'],
        concepts: [
            {
                heading: '① 17과 만덕의 선행 (之의 두 가지 쓰임!)',
                points: [
                    '<strong>萬德, 取十之一</strong>: 10분의 1만 남기고 곡식을 내놓음 (여기서 <strong>之 = ~의</strong>)',
                    '<strong>聞之, 集官庭如雲</strong>: 그 소식을 듣고 관아 뜰에 구름처럼 모임 (여기서 <strong>之 = 그것을</strong>, <strong>如雲 = 구름처럼 많음</strong>)',
                    '성어: <strong>相扶相助</strong>(서로 도움·품앗이) · <strong>十匙一飯</strong>(열 숟가락 한 그릇) · <strong>殺身成仁</strong>(몸 바쳐 인을 이룸)'
                ]
            },
            {
                heading: '② 18과 황희와 두 소 (상대자 & 배려하는 말하기)',
                points: [
                    '<strong>雖畜物, 其心與人同也</strong>: 비록 짐승이라도 그 마음은 사람과 같다',
                    '<strong>此勝則彼劣</strong>: 이것이 나으면 저것이 못하다 (상대자 <strong>此↔彼, 勝↔劣</strong>)',
                    '<strong>使牛聞之, 寧無不平之心乎?</strong>: 소가 듣게 하면 어찌 불평하는 마음이 없겠는가?'
                ]
            },
            {
                heading: '③ 말 관련 성어 4종 구별 (성어 종합 오답 해결!)',
                points: [
                    '<strong>流言蜚語(유언비어)</strong>: 근거 없이 떠도는 헛소문',
                    '<strong>言中有骨(언중유골)</strong>: 예사로운 말 속에 단단한 뜻(뼈)이 있음',
                    '<strong>衆口難防(중구난방)</strong>: 뭇사람의 입(말)은 막기 어려움',
                    '<strong>甘言利說(감언이설)</strong>: 귀가 솔깃하도록 달콤하고 이로운 말로 남을 꾐'
                ]
            }
        ],
        blanks: [
            {
                sentence: '17과 "十之一(10분의 1)"에서 之는 "~의", "聞之(그것을 듣고)"에서 之는 ___로 풀이한다.',
                answer: '그것을',
                choices: ['그것을', '가다', '~보다'],
                hint: '동사 聞(듣다) 뒤의 목적어 대명사!'
            },
            {
                sentence: '남의 비위를 맞추며 달콤하고 이로운 말로 꾀는 것을 뜻하는 성어는 ___이다.',
                answer: '甘言利說',
                choices: ['甘言利說', '衆口難防', '言中有骨'],
                hint: '달 감(甘), 말씀 언(言), 이로울 리(利), 말씀 설(說)!'
            },
            {
                sentence: '서로 돕고 의지함(품앗이 정신)을 뜻하는 성어는 ___(상부상조)이다.',
                answer: '相扶相助',
                choices: ['相扶相助', '流言蜚語', '殺身成仁'],
                hint: '서로 상(相), 도울 부(扶), 서로 상(相), 도울 조(助)!'
            }
        ],
        oxList: [
            {
                statement: '衆口難防(중구난방)은 "달콤한 말로 남을 꾐"이라는 뜻이다.',
                answer: 'X',
                explanation: '달콤한 말로 꾀는 것은 甘言利說(감언이설)이고, 衆口難防은 "여러 사람의 입을 막기 어렵다"는 뜻입니다!'
            },
            {
                statement: '"此勝則彼劣"에서 此와 彼, 勝과 劣은 각각 서로 뜻이 반대되는 상대자 관계이다.',
                answer: 'O',
                explanation: '此(이것) ↔ 彼(저것), 勝(낫다/이기다) ↔ 劣(못하다)로 완벽한 대조를 이룹니다.'
            },
            {
                statement: '17과 "集官庭如雲"의 "如雲"은 사람들이 구름처럼 아주 많이 모여든 모습을 비유한 표현이다.',
                answer: 'O',
                explanation: '如(~와 같다) + 雲(구름) = 구름처럼 많이 모임!'
            }
        ]
    },
    {
        id: 'WB_HAN_3',
        subject: '한문',
        icon: '漢',
        examDay: 3,
        title: '23과 맹자의 인의(仁義) & 유의자·상대자·부수',
        subtitle: '23과 킬러 구문(其路=義/其心=仁) · 易地思之 · 어휘 원리 총정리',
        estMinutes: 5,
        units: ['23과 맹자의 인의(仁義)', '15~18·23과 어휘 원리', '15~18·23과 종합'],
        concepts: [
            {
                heading: '① 23과 맹자의 인의 (순서 함정 절대 주의!)',
                points: [
                    '<strong>仁, 人心也 · 義, 人路也</strong>: 인(仁)은 사람의 마음이요, 의(義)는 사람의 길이다',
                    '<strong>舍其路(義)而不由, 放其心(仁)而不知求, 哀哉!</strong>: 그 길(<strong>義</strong>)을 버리고 다니지 않으며, 그 마음(<strong>仁</strong>)을 놓아두고 찾을 줄 모르니 슬프구나!',
                    '<strong>己所不欲, 勿施於人</strong> = <strong>易地思之(역지사지)</strong>: 자기가 원치 않는 바를 남에게 베풀지 말라'
                ]
            },
            {
                heading: '② 만물 평등 구문 (허사 3종 세트)',
                points: [
                    '<strong>自天而視之, 人與物, 均也</strong>: 하늘에서 그것을 바라보면 사람과 사물은 고르다(모두 귀하다)',
                    '<strong>自</strong>(~에서) · <strong>之</strong>(그것을) · <strong>與</strong>(~와/과)'
                ]
            },
            {
                heading: '③ 유의자 vs 상대자 · 부수 · 헷갈리는 한자',
                points: [
                    '<strong>유의자</strong>(뜻 비슷): 喪-失(잃다), 崇高(높다), 永久(영원하다)',
                    '<strong>상대자</strong>(뜻 반대): 進退, 利害, 高低, 輕重, 新舊',
                    '<strong>부수</strong>: 言(말: 言論·有口無言) · 心/忄(마음: 哀惜·恩惠·仁慈) / <strong>晩</strong>(늦다 만) ≠ <strong>免</strong>(면하다 면)'
                ]
            }
        ],
        blanks: [
            {
                sentence: '맹자의 구절 "仁, ___也 · 義, 人路也"에서 仁은 사람의 마음, 義는 사람의 길이다.',
                answer: '人心',
                choices: ['人心', '人路', '人命'],
                hint: '仁 = 마음(心), 義 = 길(路)!'
            },
            {
                sentence: '"자기가 원하지 않는 바를 남에게 베풀지 말라(己所不欲, 勿施於人)"와 가장 통하는 성어는 ___이다.',
                answer: '易地思之',
                choices: ['易地思之', '名不虛傳', '三馬太守'],
                hint: '처지를 바꾸어 생각해 봄(역지사지)!'
            },
            {
                sentence: '"自天而視之, 人與物, 均也"에서 與(여)의 풀이로 알맞은 것은 ___이다.',
                answer: '~와/과',
                choices: ['~와/과', '~에서', '~보다'],
                hint: '사람(人)과 사물(物)을 이어 줌!'
            }
        ],
        oxList: [
            {
                statement: '"舍其路而不由, 放其心而不知求"에서 其路는 仁(인)을, 其心은 義(의)를 가리킨다.',
                answer: 'X',
                explanation: '거꾸로 된 함정입니다! 仁=人心(其心), 義=人路(其路)입니다!'
            },
            {
                statement: '喪失(상실), 崇高(숭고), 永久(영구)는 뜻이 비슷한 한자끼리 결합한 유의자 관계이다.',
                answer: 'O',
                explanation: '반대로 進退·利害·高低·輕重·新舊는 뜻이 반대인 상대자 관계입니다.'
            },
            {
                statement: '哀惜(애석), 恩惠(은혜), 仁慈(인자)에는 모두 마음(心/忄)과 관련된 부수가 들어 있다.',
                answer: 'O',
                explanation: '心(마음 심)과 忄(심방변) 부수는 모두 마음·감정과 관련된 뜻을 나타냅니다.'
            }
        ]
    }
];
