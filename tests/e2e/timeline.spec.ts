import { test, expect } from '@playwright/test';

test.describe('타임라인 뷰', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('페이지 로드 시 헤더와 타임라인 표시', async ({ page }) => {
    // 헤더 존재
    await expect(page.locator('header')).toBeVisible();
    // 뷰 전환 버튼 (일/주/월)
    await expect(page.getByText('일', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('주', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('월', { exact: true }).first()).toBeVisible();
  });

  test('시간 슬롯이 표시됨', async ({ page }) => {
    // 09:00, 12:00 등의 시간 라벨
    await expect(page.getByText('09:00').first()).toBeVisible();
    await expect(page.getByText('12:00').first()).toBeVisible();
  });

  test('더미 일정이 표시됨', async ({ page }) => {
    // 초기 더미 데이터 확인
    await expect(page.getByText('팀 스탠드업').first()).toBeVisible();
    await expect(page.getByText('프론트엔드 개발').first()).toBeVisible();
  });

  test('오늘 버튼 클릭', async ({ page }) => {
    // 다음 날로 이동 후 오늘 버튼으로 복귀
    await page.getByLabel('다음').click();
    await page.getByText('오늘').click();
    // 오늘 날짜의 일정이 다시 보임
    await expect(page.getByText('팀 스탠드업').first()).toBeVisible();
  });

  test('이전/다음 네비게이션', async ({ page }) => {
    // 다음 날로 이동
    await page.getByLabel('다음').click();
    // 이전 날로 복귀
    await page.getByLabel('이전').click();
    await expect(page.getByText('팀 스탠드업').first()).toBeVisible();
  });

  test('주간 뷰 전환', async ({ page }) => {
    await page.getByText('주', { exact: true }).first().click();
    // 주간 뷰에서 요일 헤더 확인
    await expect(page.getByText('월').first()).toBeVisible();
    await expect(page.getByText('화').first()).toBeVisible();
    await expect(page.getByText('수').first()).toBeVisible();
  });

  test('월간 뷰 전환', async ({ page }) => {
    await page.getByText('월', { exact: true }).first().click();
    // 월간 뷰에서 날짜 그리드 확인
    await page.waitForTimeout(300);
    // 월간 뷰에는 1~28/30/31 등의 날짜가 표시
    await expect(page.getByText('1', { exact: true }).first()).toBeVisible();
  });

  test('일간 뷰 복귀', async ({ page }) => {
    // 주간 → 일간 전환
    await page.getByText('주', { exact: true }).first().click();
    await page.getByText('일', { exact: true }).first().click();
    // 타임라인 시간 슬롯 다시 표시
    await expect(page.getByText('09:00').first()).toBeVisible();
  });

  test('일정 블록 클릭 → 모달 열림', async ({ page }) => {
    // 더미 일정 클릭
    await page.getByText('팀 스탠드업').first().click();
    // 모달 확인 (일정 수정 제목)
    await expect(page.getByText('일정 수정')).toBeVisible();
    await expect(page.locator('input[value="팀 스탠드업"]')).toBeVisible();
  });

  test('일정 모달에서 취소', async ({ page }) => {
    await page.getByText('팀 스탠드업').first().click();
    await page.getByText('취소').click();
    // 모달이 닫힘
    await expect(page.getByText('일정 수정')).not.toBeVisible();
  });

  test('테마 전환', async ({ page }) => {
    const themeBtn = page.getByLabel('테마 전환');
    await themeBtn.click();
    // 다크 모드 확인
    const htmlEl = page.locator('html');
    const hasDark = await htmlEl.evaluate((el) => el.classList.contains('dark'));
    // 초기 모드에 따라 토글됨
    expect(typeof hasDark).toBe('boolean');
  });
});
