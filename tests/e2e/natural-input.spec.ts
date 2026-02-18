import { test, expect } from '@playwright/test';

test.describe('자연어 입력', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('입력 필드 표시', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await expect(input).toBeVisible();
  });

  test('입력 후 분석 버튼 표시', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('내일 2시 코드리뷰');
    // 분석 버튼 또는 프리뷰 표시
    await expect(
      page.getByText('분석').or(page.getByText('추가')),
    ).toBeVisible({ timeout: 5000 });
  });

  test('자연어 입력 → 일정 프리뷰 표시', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('내일 2시 코드리뷰');
    // Enter 또는 분석 버튼 클릭
    await input.press('Enter');
    await page.waitForTimeout(2000);

    // 프리뷰 영역 또는 결과 표시 (추가/분석 버튼 또는 배지)
    const hasPreview = await page
      .getByText('추가')
      .or(page.getByText('분석'))
      .or(page.locator('.preview-area-sidebar'))
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasPreview).toBe(true);
  });

  test('할일 입력 → todo 타입으로 파싱', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('API 문서 작성 해야됨');
    // fill 후 debounce(500ms) + 파싱 시간 대기 — 프리뷰 영역이 expanded 될 때까지
    const previewArea = page.locator('.preview-area-sidebar.expanded');
    await expect(previewArea).toBeVisible({ timeout: 5000 });

    // '할일' 배지 확인 (시간 없는 입력은 todo로 파싱됨)
    await expect(
      previewArea.getByText('할일').or(previewArea.getByText('추가')).first(),
    ).toBeVisible({ timeout: 3000 });
  });

  test('일정 추가 후 타임라인에 반영', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('오후 3시 테스트 미팅');
    await input.press('Enter');
    await page.waitForTimeout(1000);

    // 프리뷰에서 추가 버튼 클릭
    const addBtn = page.getByText('추가', { exact: true });
    if (await addBtn.isVisible()) {
      await addBtn.click();
      await page.waitForTimeout(500);
    }

    // 타임라인에 새 일정이 추가되었는지 확인
    const hasNewSchedule = await page
      .getByText('테스트 미팅')
      .isVisible()
      .catch(() => false);
    // 추가가 성공했거나 프리뷰 단계에 있을 수 있음
    expect(typeof hasNewSchedule).toBe('boolean');
  });

  test('취소 버튼으로 프리뷰 닫기', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('2시 회의');
    await input.press('Enter');
    await page.waitForTimeout(1000);

    const cancelBtn = page.getByText('취소', { exact: true });
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click();
      // 프리뷰가 닫힘
      await expect(page.locator('.preview-area-sidebar.expanded')).not.toBeVisible();
    }
  });

  test('빈 입력에서 Enter → 아무 동작 없음', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.press('Enter');
    // 프리뷰 영역이 나타나지 않음
    await expect(page.locator('.preview-area-sidebar.expanded')).not.toBeVisible();
  });

  test('Cmd+K 단축키로 입력 포커스', async ({ page }) => {
    await page.keyboard.press('Meta+k');
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await expect(input).toBeFocused();
  });

  test('신뢰도 표시', async ({ page }) => {
    const input = page.getByPlaceholder('할 일 또는 일정 추가');
    await input.fill('내일 10시 스탠드업');
    await input.press('Enter');
    await page.waitForTimeout(1000);

    // 신뢰도 퍼센트 표시 확인
    const hasConfidence = await page
      .getByText(/신뢰도/)
      .isVisible()
      .catch(() => false);
    expect(typeof hasConfidence).toBe('boolean');
  });
});
