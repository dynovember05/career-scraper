// 잡플래닛 공개 기업 페이지에서 회사명을 대조해 확인한 최소 정보만 수동 기록.
// 개발 직군 연봉은 공개 화면에서 숫자를 확인하지 못해 null로 둔다.
export interface CompanyInsight {
  aliases: string[];
  rating: number;
  reviewCount: number;
  reviewUrl: string;
  salaryUrl: string;
  developerSalary: number | null; // 단위: 만원/년
  overallSalary: number | null; // 국민연금 기준 전체 직원 평균, 개발 직군 아님
  checkedAt: string;
}

export const COMPANY_INSIGHTS: CompanyInsight[] = [
  { aliases: ['(주)에프앤가이드', '에프앤가이드'], rating: 3.0, reviewCount: 129, reviewUrl: 'https://www.jobplanet.co.kr/companies/89178/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/89178/salaries/에프앤가이드', developerSalary: null, overallSalary: 6015, checkedAt: '2026-12-09' },
  { aliases: ['메리티움(주)', '메리티움'], rating: 2.3, reviewCount: 111, reviewUrl: 'https://www.jobplanet.co.kr/companies/338890/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/338890/salaries/메리티움', developerSalary: null, overallSalary: 3470, checkedAt: '2026-12-09' },
  { aliases: ['에이아이티스토리(주)', '에이아이티스토리'], rating: 3.5, reviewCount: 6, reviewUrl: 'https://www.jobplanet.co.kr/companies/400915/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/400915/salaries/에이아이티스토리', developerSalary: null, overallSalary: 4368, checkedAt: '2026-12-09' },
  { aliases: ['(주)이너버스', '이너버스'], rating: 2.2, reviewCount: 58, reviewUrl: 'https://www.jobplanet.co.kr/companies/59369/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/59369/salaries/이너버스', developerSalary: null, overallSalary: 4882, checkedAt: '2026-12-09' },
  { aliases: ['(주)힐링페이퍼', '힐링페이퍼'], rating: 3.5, reviewCount: 95, reviewUrl: 'https://www.jobplanet.co.kr/companies/322610/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/322610/salaries/힐링페이퍼', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['(주)비트컴퓨터', '비트컴퓨터'], rating: 2.4, reviewCount: 285, reviewUrl: 'https://www.jobplanet.co.kr/companies/74312/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/74312/salaries/비트컴퓨터', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['연합인포맥스'], rating: 3.4, reviewCount: 72, reviewUrl: 'https://www.jobplanet.co.kr/companies/63133/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/63133/salaries/연합인포맥스', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['에스케이증권주식회사', '에스케이증권'], rating: 3.5, reviewCount: 169, reviewUrl: 'https://www.jobplanet.co.kr/companies/20583/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/20583/salaries/에스케이증권', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['에이치디씨랩스'], rating: 2.5, reviewCount: 219, reviewUrl: 'https://www.jobplanet.co.kr/companies/264694/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/264694/salaries/에이치디씨랩스', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['펜타시스템테크놀러지'], rating: 3.2, reviewCount: 214, reviewUrl: 'https://www.jobplanet.co.kr/companies/5080/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/5080/salaries/펜타시스템테크놀러지', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
  { aliases: ['이노지스소프트'], rating: 5.0, reviewCount: 1, reviewUrl: 'https://www.jobplanet.co.kr/companies/503082/reviews', salaryUrl: 'https://www.jobplanet.co.kr/companies/503082/salaries/이노지스소프트', developerSalary: null, overallSalary: null, checkedAt: '2026-12-09' },
];

function normalizeCompany(name: string): string {
  return name.toLowerCase().replace(/\(주\)|㈜|주식회사|\s/g, '');
}

export function getCompanyInsight(company: string): CompanyInsight | undefined {
  const normalized = normalizeCompany(company);
  return COMPANY_INSIGHTS.find((insight) => insight.aliases.some((alias) => normalizeCompany(alias) === normalized));
}
