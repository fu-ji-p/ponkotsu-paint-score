import { Fragment } from 'react';

/**
 * ふりがな付きの文。「{漢字|かんじ}」と書いた部分にふりがなを付ける。
 * 例: <F t="{画数|かくすう}を いれる" />
 */
export function F({ t }: { t: string }) {
  const parts = t.split(/(\{[^|{}]+\|[^{}]+\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\{([^|]+)\|(.+)\}$/.exec(part);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        return (
          <ruby key={i}>
            {m[1]}
            <rp>(</rp>
            <rt>{m[2]}</rt>
            <rp>)</rp>
          </ruby>
        );
      })}
    </>
  );
}
