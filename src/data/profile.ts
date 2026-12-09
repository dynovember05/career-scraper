export interface UserProject {
  id: string;
  name: string;
  role: string;
  githubUrl: string;
  stack: string[];
  summary: string;
  highlights: string[];
}

export const USER_PROFILE = {
  targetRole: '신입 · 채용형 인턴',
  targetTracks: [
    '웹 개발',
    '백엔드 (Python · Java · Spring)',
    'AI 에이전트',
    'AI 엔지니어',
  ],
  departureStation: '부천 소새울역 (서해선)',
  commutePreference: '서울 서부권 ~ 최대 강남권',
  growthFocus:
    'AI 코딩 도구로 완성한 프로젝트의 핵심 코드 이해도 및 직접 수정·디버깅 역량 보완 중',
  skillTags: [
    'React / TypeScript',
    'Spring Boot / Java',
    'FastAPI / Python',
    'LangGraph / AI Agent',
    'Realtime 음성 대화',
    'AWS / Docker',
    'ML / 랜드마크 모델링',
    '팀장 · 아키텍처 설계',
  ],
  resumeHighlights: [
    '컴퓨터공학부 소프트웨어전공 · AI콘텐츠디자인 부전공',
    '클라우드 인프라·풀스택 개발 실무 5개월 (AWS ALB·CloudFront·Private Subnet)',
    '정보처리기사 · NAVER Cloud Platform Certified Associate',
  ],
  projects: [
    {
      id: 'kiosk-ai',
      name: 'AI 점원형 음성 대화 키오스크 (졸업작품)',
      role: '팀장 · 전체 아키텍처 기획 및 핵심 기능 통합',
      githubUrl: 'https://github.com/FusionCrew',
      stack: [
        'React',
        'TypeScript',
        'Spring',
        'FastAPI',
        'LangGraph',
        'Realtime Voice',
        'AWS',
        'Docker',
      ],
      summary:
        '실시간 음성 대화와 LangGraph 에이전트를 결합한 점원형 키오스크 시스템. 프론트엔드·백엔드·AI 서버 통합 주도.',
      highlights: [
        'LangGraph 기반 대화 상태 관리 및 도구 호출 흐름 설계',
        'Spring + FastAPI 멀티 백엔드 연동 및 Docker/AWS 배포 경험',
        'React + TypeScript 기반 실시간 음성 UI 통합',
      ],
    },
    {
      id: 'emotion-ml',
      name: '감정인식(불안/중립 분류) 모델 (Emotion_ML)',
      role: '개인/모델 개발 · 데이터 전처리 및 신경망 분류기 구현',
      githubUrl: 'https://github.com/dynovember05/Emotion_ML',
      stack: ['Python', 'Face Landmarks (478pt)', 'Neural Network', 'ML'],
      summary:
        '얼굴 랜드마크 478개 좌표를 피처로 활용해 불안/중립 감정을 분류하는 신경망 모델.',
      highlights: [
        '478개 3D 얼굴 랜드마크 좌표 추출 및 정규화 파이프라인 구성',
        'Python 기반 신경망 분류 모델 학습 및 성능 검증',
      ],
    },
  ] as UserProject[],
};
