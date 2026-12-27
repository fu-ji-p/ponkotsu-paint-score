import { expect, type Page } from '@playwright/test';

/** 画面下の主要ボタン（つぎへ・公開する・確定・次のお題へ など） */
export const main = (page: Page) => page.locator('.actions .btn.primary');
export const correct = (page: Page) => page.locator('.actions .btn.correct');
export const wrong = (page: Page) => page.locator('.actions .btn.wrong');

/** ホームから参加者を入れて、設定画面まで進む */
export async function toSetup(page: Page, names: string[]) {
  await page.goto('./');
  await main(page).click();
  for (let i = 3; i < names.length; i++) await page.getByRole('button', { name: /ふやす/ }).click();
  for (let i = names.length; i < 3; i++) await page.getByLabel('3ばんめを けす').click();
  for (const [i, name] of names.entries()) {
    if (name) await page.getByLabel(`${i + 1}ばんめの なまえ`).fill(name);
  }
  await main(page).click();
}

/** 数字パッドで画数を入れる（キーボードは開かない） */
export async function setStrokes(page: Page, name: string, value: number) {
  await page.getByRole('button', { name: new RegExp(`^${name} の画数`) }).click();
  const pad = page.locator('.numpad');
  for (const d of String(value)) await pad.getByRole('button', { name: d, exact: true }).click();
  await expect(pad.getByTestId('numpad-value')).toHaveText(String(value));
  await pad.getByRole('button', { name: 'OK' }).click();
}

export const total = (page: Page, key: string) => page.getByTestId(`total-${key}`);
