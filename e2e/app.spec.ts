// 仕様書 6.2「進行と保存」を、実際の画面操作で確かめる
import { expect, test } from '@playwright/test';
import { correct, main, setStrokes, toSetup, total, wrong } from './helpers';

test('スタンダードを最後まで遊べる（C1 同点は全員が勝者、C4 1手戻す）', async ({ page }) => {
  await toSetup(page, ['あい', 'けん', 'さき']);
  await page.getByRole('radio', { name: 'あい', exact: true }).click();
  await main(page).click();

  // お題1：あい が回答者
  await expect(page.getByTestId('round-title')).toContainText('1 / 3');
  await expect(page.getByTestId('answerer')).toHaveText('あい');
  await expect(main(page)).toBeDisabled();
  await setStrokes(page, 'けん', 12);
  await setStrokes(page, 'さき', 5);
  await main(page).click();

  // 画数の少ない さき が先。不正解 → けん で正解
  await expect(page.getByTestId('now-card')).toContainText('さき');
  await expect(page.getByTestId('now-card')).toContainText('さき +2');
  await wrong(page).click();
  await expect(page.getByTestId('now-card')).toContainText('けん');
  await correct(page).click();
  await expect(total(page, 'p1')).toHaveText('2');
  await expect(total(page, 'p2')).toHaveText('2');

  // C4：正解の直後に1手戻すと、得点が消えて判定画面に戻る
  await page.getByRole('button', { name: /もどす/ }).click();
  await expect(page.getByTestId('now-card')).toContainText('けん');
  await page.getByRole('button', { name: /^.*とくてん$/ }).click();
  await expect(total(page, 'p1')).toHaveText('0');
  await main(page).click();
  // 判定の1手戻すで1枚目へ戻り、1枚目で正解にする → あい3、さき2
  await page.getByRole('button', { name: /もどす/ }).click();
  await expect(page.getByTestId('now-card')).toContainText('さき');
  await correct(page).click();
  await expect(total(page, 'p1')).toHaveText('3');
  await expect(total(page, 'p3')).toHaveText('2');

  // お題2：けん が回答者。1枚目（さき）で正解 → けん3、さき4
  await main(page).click();
  await expect(page.getByTestId('answerer')).toHaveText('けん');
  await setStrokes(page, 'さき', 2);
  await setStrokes(page, 'あい', 9);
  await main(page).click();
  await correct(page).click();

  // お題3：さき が回答者。2枚とも不正解 → 0点
  await main(page).click();
  await expect(page.getByTestId('answerer')).toHaveText('さき');
  await setStrokes(page, 'あい', 3);
  await setStrokes(page, 'けん', 3);
  await main(page).click();
  // 同じ画数は、回答者から時計回りに近い あい が先
  await expect(page.getByTestId('now-card')).toContainText('あい');
  await wrong(page).click();
  await wrong(page).click();
  await expect(page.getByTestId('score-title')).toContainText('3 / 3');

  await main(page).click();
  await expect(page.getByTestId('winners')).toContainText('さき');
  await expect(page.locator('[data-winner]')).toHaveCount(1);

  // 記録を直す：お題1を「最後まで不正解」にすると あい0・けん3・さき2 → 勝者は けん
  await page.getByRole('button', { name: /なおす/ }).click();
  await page.locator('[data-round="1"]').getByRole('button', { name: 'なおす' }).click();
  await page.getByRole('radio', { name: /さいごまで/ }).click();
  await main(page).click();
  await page.getByRole('button', { name: /もどる/ }).click();
  await expect(page.locator('[data-winner]')).toHaveText(['けん']);

  // お題2を「2枚目の あい の絵で正解」に直す → あい2・けん2・さき0 で同点の2人が勝者（C1）
  await page.getByRole('button', { name: /なおす/ }).click();
  await page.locator('[data-round="2"]').getByRole('button', { name: 'なおす' }).click();
  await page.getByRole('radio', { name: /あい/ }).click();
  await main(page).click();
  await page.getByRole('button', { name: /もどる/ }).click();
  await expect(page.locator('[data-winner]')).toHaveText(['あい', 'けん']);
  await expect(page.getByTestId('winners')).toContainText('同点');
});

test('C2: 1つ目の正誤を3つ目の途中で直すと、累計が変わり途中の入力は残る', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C', 'D']);
  await page.getByRole('radio', { name: 'A', exact: true }).click();
  await main(page).click();

  for (const round of [
    { B: 3, C: 9, D: 14 },
    { C: 4, D: 5, A: 6 },
  ]) {
    for (const [name, v] of Object.entries(round)) await setStrokes(page, name, v);
    await main(page).click();
    await correct(page).click(); // 1枚目で正解
    await main(page).click();
  }
  // お題3の途中（回答者は C）
  await setStrokes(page, 'D', 7);
  await page.getByRole('button', { name: /とくてん$/ }).click();
  await expect(total(page, 'p1')).toHaveText('3');
  await expect(total(page, 'p2')).toHaveText('5');

  // お題1を「3枚目の D で正解」に直す → A2, B3, D2
  await page.getByRole('button', { name: /なおす/ }).click();
  await page.locator('[data-round="1"]').getByRole('button', { name: 'なおす' }).click();
  await page.getByRole('radio', { name: /D/ }).click();
  await main(page).click();
  await page.getByRole('button', { name: /もどる/ }).click();
  await expect(total(page, 'p1')).toHaveText('2');
  await expect(total(page, 'p2')).toHaveText('3');
  await expect(total(page, 'p4')).toHaveText('2');
  await expect(page.locator('[data-key="p2"] .rank')).toHaveText('1');

  // 途中の入力は残っている
  await main(page).click();
  await expect(page.getByTestId('round-title')).toContainText('3 / 4');
  await expect(page.getByRole('button', { name: /^D の画数 7/ })).toBeVisible();
});

test('記録の修正で公開順が変わったら、正解の絵を選び直す', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C']);
  await page.getByRole('radio', { name: 'A', exact: true }).click();
  await main(page).click();
  await setStrokes(page, 'B', 3);
  await setStrokes(page, 'C', 9);
  await main(page).click();
  await correct(page).click();

  await page.getByRole('button', { name: /なおす/ }).click();
  await page.locator('[data-round="1"]').getByRole('button', { name: 'なおす' }).click();
  await setStrokes(page, 'B', 20);
  await expect(page.getByRole('alert')).toContainText('えらびなおして');
  await expect(main(page)).toBeDisabled();
  await page.getByRole('radio', { name: /C/ }).click();
  await main(page).click();
  await page.getByRole('button', { name: /もどる/ }).click();
  await expect(total(page, 'p3')).toHaveText('2');
  await expect(total(page, 'p1')).toHaveText('3');
});

test('C3: 判定の途中で閉じて開き直しても、同じ場面から再開できる', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C', 'D']);
  await page.getByRole('radio', { name: 'B', exact: true }).click();
  await main(page).click();
  await setStrokes(page, 'A', 30);
  await setStrokes(page, 'C', 2);
  await setStrokes(page, 'D', 11);
  await main(page).click();
  await wrong(page).click();
  await expect(page.getByTestId('now-card')).toContainText('D');

  await page.reload();
  await expect(page.getByTestId('round-title')).toContainText('1 / 4');
  await expect(page.getByTestId('now-card')).toContainText('2まいめ');
  await expect(page.getByTestId('now-card')).toContainText('D');

  // ホームに戻ってから「つづきから」でも同じ
  await page.evaluate(() => {
    const key = 'ponkotsu-score:progress';
    const p = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...p, screen: 'home' }));
  });
  await page.reload();
  await expect(page.getByTestId('suspended')).toContainText('A、B、C、D');
  await page.getByRole('button', { name: 'つづきから' }).click();
  await expect(page.getByTestId('now-card')).toContainText('D');
});

test('C5: 参加者が7人なら、チーム戦と紅白だけを選べる', async ({ page }) => {
  await toSetup(page, ['', '', '', '', '', '', '']);
  await expect(page.locator('[data-mode="standard"]')).toBeDisabled();
  await expect(page.locator('[data-mode="duet"]')).toBeDisabled();
  await expect(page.locator('[data-mode="team"]')).toBeEnabled();
  await expect(page.locator('[data-mode="redwhite"]')).toBeEnabled();
  // 7人のチーム戦は 2〜3チーム。お題数の初期値は 多いチームの人数×2
  await expect(page.getByRole('radio', { name: /チーム$/ })).toHaveText(['2チーム', '3チーム']);
  await expect(page.getByTestId('total-rounds')).toHaveText('8');
  await page.getByRole('radio', { name: '3チーム' }).click();
  await expect(page.getByTestId('total-rounds')).toHaveText('6');
});

test('みんなでチーム戦：最少画数は正解したチームだけで比べる（T2）', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C', 'D', 'E', 'F']);
  await page.locator('[data-mode="team"]').click();
  await page.getByRole('radio', { name: '3チーム' }).click();
  await main(page).click();

  await expect(page.locator('[data-team="t1"]')).toContainText('A');
  await setStrokes(page, 'あかチーム', 3);
  await setStrokes(page, 'あおチーム', 7);
  await setStrokes(page, 'きいろチーム', 9);
  await page.locator('[data-team="t1"]').getByRole('radio', { name: /✕/ }).click();
  await expect(main(page)).toBeDisabled();
  await page.locator('[data-team="t2"]').getByRole('radio', { name: /○/ }).click();
  await page.locator('[data-team="t3"]').getByRole('radio', { name: /○/ }).click();
  await main(page).click();
  await expect(total(page, 't1')).toHaveText('0');
  await expect(total(page, 't2')).toHaveText('2');
  await expect(total(page, 't3')).toHaveText('1');

  // 次のお題では描く人が交代する
  await main(page).click();
  await expect(page.locator('[data-team="t1"]')).toContainText('D');
});

test('紅白：人数差があると図形カードは自動でオン（R3）、同じ画数は同時に公開', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C', 'D', 'E']);
  await page.locator('[data-mode="redwhite"]').click();
  // 席順で配ると あか=A・C・E、しろ=B・D
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(page.getByRole('checkbox')).toBeDisabled();
  await expect(page.getByTestId('figure-cards')).toHaveText('●あか 2まい ／ ○しろ 6まい');
  await main(page).click();

  // 回答者は A と B。描く人は C・E（あか）と D（しろ）
  await expect(main(page)).toBeDisabled();
  await page.locator('[data-team="t2"]').getByRole('checkbox').check();
  await expect(page.locator('[data-team="t2"]')).toContainText('のこり 6まい');
  await setStrokes(page, 'C', 4);
  await setStrokes(page, 'E', 2);
  await setStrokes(page, 'D', 4);
  await main(page).click();

  // 2画の E → 不正解で、4画の C・D を同時に公開
  await expect(page.locator('[data-drawer]')).toHaveCount(1);
  await page.locator('[data-drawer="p5"]').getByRole('button', { name: /✕/ }).click();
  await expect(page.locator('[data-drawer]')).toHaveCount(2);
  await page.locator('[data-drawer="p3"]').getByRole('button', { name: /✕/ }).click();
  await page.locator('[data-drawer="p4"]').getByRole('button', { name: /○/ }).click();
  await expect(total(page, 't2')).toHaveText('1');
  await expect(total(page, 't1')).toHaveText('0');

  // 使った図形カードは戻らない
  await main(page).click();
  await expect(page.locator('[data-team="t2"]')).toContainText('のこり 5まい');
  await expect(page.locator('[data-team="t1"]')).toContainText('のこり 2まい');
});

test('デュエット：合計16画は進めない（D2）、7セット全問正解で最高のコンビ（D3）', async ({ page }) => {
  await toSetup(page, ['はな', 'そら']);
  await expect(page.locator('[data-mode="duet"]')).toHaveAttribute('aria-checked', 'true');
  await main(page).click();

  await setStrokes(page, 'はな', 8);
  await setStrokes(page, 'そら', 8);
  await page.locator('[data-player="p1"]').getByRole('radio', { name: /○/ }).click();
  await page.locator('[data-player="p2"]').getByRole('radio', { name: /○/ }).click();
  await expect(page.getByTestId('duet-total')).toContainText('16');
  await expect(page.getByRole('alert')).toContainText('15まで');
  await expect(main(page)).toBeDisabled();

  await setStrokes(page, 'そら', 7);
  await expect(page.getByTestId('duet-total')).toContainText('のこり 0');
  await main(page).click();
  await expect(page.getByTestId('total-pair')).toHaveText('3');

  for (let set = 2; set <= 7; set++) {
    await main(page).click();
    await expect(page.getByTestId('round-title')).toContainText(`${set} / 7`);
    await setStrokes(page, 'はな', 5);
    await setStrokes(page, 'そら', 5);
    await page.locator('[data-player="p1"]').getByRole('radio', { name: /○/ }).click();
    await page.locator('[data-player="p2"]').getByRole('radio', { name: /○/ }).click();
    await main(page).click();
  }
  await expect(page.getByTestId('total-pair')).toHaveText('21');
  await main(page).click();
  await expect(page.getByTestId('duet-rank')).toContainText('コンビ');
});

test('途中で終了すると確認が出て、「途中終了」と表示する', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C']);
  await main(page).click();
  await page.getByRole('button', { name: /とくてん$/ }).click();
  await page.getByRole('button', { name: 'とちゅうで おわる' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'おわる' }).click();
  await expect(page.getByTestId('ended-early')).toBeVisible();

  // 同じメンバーでもう一度
  await main(page).click();
  await expect(page.locator('[data-mode="standard"]')).toHaveAttribute('aria-checked', 'true');
  await main(page).click();
  await expect(page.getByTestId('round-title')).toContainText('1 / 3');
});

test('保存データが壊れていても止まらず、知らせる', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('ponkotsu-score:game', '{こわれた'));
  await page.reload();
  await expect(page.getByRole('status')).toContainText('こわれていた');
  await page.getByRole('status').getByRole('button', { name: 'OK' }).click();
  await expect(main(page)).toBeVisible();
});

test('C6: 一度開いたあとは、オフラインでも開いて遊べる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await main(page).click();
  await main(page).click();
  // 「おまかせ」だとプレイヤー2が回答者になることがあるので、固定する
  await page.getByRole('radio', { name: 'プレイヤー1', exact: true }).click();
  await main(page).click();
  await expect(page.getByTestId('round-title')).toContainText('1 / 3');
  await setStrokes(page, 'プレイヤー2', 3);
});

test('スタンダード：2周を選ぶと、1周で終わらず最初の回答者に戻る', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C']);
  await page.getByRole('radio', { name: 'A', exact: true }).click();
  await expect(page.getByRole('radio', { name: '1周' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: '2周' }).click();
  await expect(page.getByTestId('lap-note')).toContainText('6');
  await main(page).click();

  const names = ['A', 'B', 'C'];
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('round-title')).toContainText(`${i + 1} / 6`);
    await expect(page.getByTestId('answerer')).toHaveText(names[i % 3]);
    for (const n of names) if (n !== names[i % 3]) await setStrokes(page, n, 3);
    await main(page).click();
    await correct(page).click();
    await main(page).click();
  }
  await expect(page.getByTestId('winners')).toBeVisible();
});

test('チーム戦：周数でお題数が決まり、＋／−で細かく直せる', async ({ page }) => {
  await toSetup(page, ['', '', '', '', '', '']);
  await page.locator('[data-mode="team"]').click();
  const rounds = page.getByTestId('total-rounds');
  await expect(rounds).toHaveText('6');
  await page.getByRole('radio', { name: '3周' }).click();
  await expect(rounds).toHaveText('9');
  await page.getByLabel('お題を ふやす').click();
  await expect(rounds).toHaveText('10');
  await expect(page.getByRole('radio', { name: '3周' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('radio', { name: '1周' }).click();
  await main(page).click();
  await expect(page.getByTestId('round-title')).toContainText('1 / 3');
});

test('画数は −5／＋5 でも変えられ、範囲の端で止まる', async ({ page }) => {
  await toSetup(page, ['A', 'B', 'C']);
  await page.getByRole('radio', { name: 'A', exact: true }).click();
  await main(page).click();
  const btn = (label: string) => page.getByRole('button', { name: label, exact: true });
  const value = (n: number) => expect(page.getByRole('button', { name: new RegExp(`^B の画数 ${n}$`) })).toBeVisible();

  await expect(btn('B 5へらす')).toBeDisabled();
  await btn('B 5ふやす').click(); // まだ空なら 5 になる
  await value(5);
  await btn('B 5ふやす').click();
  await btn('B ふやす').click();
  await value(11);
  await btn('B 5へらす').click();
  await btn('B 5へらす').click();
  await value(1);
  await btn('B 5ふやす').click();
  await value(6);
  await btn('B 5へらす').click();
  await expect(btn('B 5へらす')).toBeDisabled();
  await setStrokes(page, 'B', 97);
  await btn('B 5ふやす').click();
  await value(99);
  await expect(btn('B 5ふやす')).toBeDisabled();

  // 幅320pxのスマホでも横にはみ出さない
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const box = await btn('B 5ふやす').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(320);
});
