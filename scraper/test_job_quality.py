import unittest
from datetime import date

from job_quality import classify_job, is_expired, parse_deadline, remaining_label


class JobQualityTests(unittest.TestCase):
    def test_rejects_false_positive_search_hits(self):
        examples = [
            ("어학원 강사 모집", "경력무관", "전남 나주시"),
            ("AI 퍼포먼스 마케터 채용", "신입", "서울 구로구"),
            ("백엔드 개발자", "신입", "경기 성남시"),
            ("프론트엔드 개발자 (3년 이상)", "", "서울 마포구"),
            ("정밀도로지도 데이터 가공·검수 및 3D 모델링(신입 가능)", "신입", "서울 강남구"),
            ("AI 알고리즘 개발자", "신입", "경기 화성시 동탄구"),
            ("AI 알고리즘 개발자 (과장급/ 신입)", "신입", "서울 서초구"),
        ]
        for title, career, area in examples:
            with self.subTest(title=title):
                self.assertEqual(classify_job(title, career, area)[0], "exclude")

    def test_preserves_uncertain_and_relevant_jobs(self):
        self.assertEqual(classify_job("AI Agent 업무혁신 담당", "신입", "서울 강서구")[0], "review")
        self.assertEqual(classify_job("백엔드 개발자", "신입", "서울 영등포구")[0], "matched")
        self.assertEqual(classify_job("웹 개발자", "경력무관", "서울 전체")[0], "review")

    def test_year_rollover_and_expiry(self):
        self.assertEqual(parse_deadline("01/25(월) 마감", date(2026, 12, 9)), "2027-01-25")
        self.assertEqual(parse_deadline("~ 12/31(목)", date(2026, 12, 9)), "2026-12-31")
        self.assertEqual(remaining_label("D-15", date(2026, 12, 9)), "2026-12-24")
        self.assertTrue(is_expired({"deadlineDate": "2026-12-08"}, date(2026, 12, 9)))
        self.assertFalse(is_expired({"deadline": "상시채용"}, date(2026, 12, 9)))


if __name__ == "__main__":
    unittest.main()
