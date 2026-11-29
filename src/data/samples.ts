import type { ScriptLine } from '../lib/parseScript.ts'

export type SampleScript = {
  id: string
  title: string
  titleZh: string
  blurb: string
  lines: ScriptLine[]
}

function speech(speaker: string, text: string): ScriptLine {
  return { type: 'speech', speaker, text }
}

function direction(text: string): ScriptLine {
  return { type: 'direction', text }
}

export const SAMPLES: SampleScript[] = [
  {
    id: 'art-room',
    title: '図工室の窓',
    titleZh: '图工室的窗',
    blurb: '放学后，两个人对着调不出来的天空。',
    lines: [
      direction('（放課後。図工室には、絵の具の匂いがまだ残っている。窓の外は、薄い雲。）'),
      speech('小春', 'まだいるの。先生は、もう職員室に戻ったよ。'),
      speech('透', 'うん。この空の色が、どうしても混ぜられなくて。'),
      speech('小春', '青に白を足すと、すぐ灰色になっちゃうんだよね。'),
      speech('透', 'そうなんだ。本当は、雨の前の明るさが欲しい。'),
      speech('小春', 'じゃあ、黄色をほんの少し。怖がらないで。'),
      speech('透', '色を足すのは、失敗がこわいんだ。'),
      speech('小春', '失敗しても、紙はもう一枚ある。ね、やってみて。'),
      speech('透', '……小春は、そういうところ、ずるいよ。'),
      speech('小春', 'ずるくなんかない。ただ、透が描きたい空を、私も見てみたいだけ。'),
      direction('（透は筆を置いて、小さく息を吐く。）'),
      speech('透', '今日の補習、サボるつもりだったんだけど。'),
      speech('小春', '私も。でも、この絵が乾くまで、ここにいよ。'),
      speech('透', 'うん。一緒にいよう。'),
    ],
  },
  {
    id: 'last-train',
    title: '終電のホーム',
    titleZh: '终电的月台',
    blurb: '末班车进站之前，把告别说完。',
    lines: [
      direction('（夜。駅のホームは、ほとんど人がいない。案内放送が、遠くで同じ言葉を繰り返している。）'),
      speech('澪', '圭、本当に明日で最後なの。'),
      speech('圭', 'うん。母さんの具合が落ち着くまで、実家に帰る。'),
      speech('澪', 'どれくらい。一ヶ月？　それとも、もっと。'),
      speech('圭', '分からない。正直に言うと、少し怖い。'),
      speech('澪', '怖いのは、圭だけじゃない。私だって、朝の駅で圭を探さなくなるのが嫌だ。'),
      speech('圭', '手紙、書くよ。下手だけど。'),
      speech('澪', '下手でいい。上手な言葉より、圭の字が読みたい。'),
      direction('（風が、コートの裾を鳴らす。）'),
      speech('圭', '澪は、ここで何を続けるの。'),
      speech('澪', '大学と、アルバイトと、たまにこのホームで空を見ること。'),
      speech('圭', 'それ、寂しくない？'),
      speech('澪', '寂しいよ。でも、寂しいまま覚えておく。圭が戻ったとき、同じ気持ちで笑いたいから。'),
      speech('圭', '……終電、来ちゃう。'),
      speech('澪', '行って。そして、必ず帰ってきて。'),
      speech('圭', '約束する。澪、おやすみ。'),
      speech('澪', 'おやすみ。明日の朝も、この風、冷たいよ。気をつけて。'),
    ],
  },
  {
    id: 'used-books',
    title: '古本屋の二階',
    titleZh: '旧书店的二楼',
    blurb: '灰尘里的光，和一本刚到的书。',
    lines: [
      direction('（古本屋の二階。埃っぽい光が、段ボールの背表紙を照らしている。）'),
      speech('店主', 'その本、今日入ったばかりだよ。'),
      speech('生徒', 'この著者、授業で名前だけ出てきたんです。中を読んでいいですか。'),
      speech('店主', 'いいとも。立ち読みは、この店の隠れた入り口だから。'),
      speech('生徒', '結末が、最初の頁に漏れていませんか。'),
      speech('店主', '漏れてたら、それは本のほうの負けだ。ゆっくりお行き。'),
    ],
  },
  {
    id: 'bus-stop',
    title: '雨のバス停',
    titleZh: '雨里的车站',
    blurb: '伞还没干，下一班车还没来。',
    lines: [
      direction('（雨。バス停の屋根の下で、二人は濡れた傘を畳んでいる。）'),
      speech('蓮', 'まだ降ってるね。次のバス、いつ来るの。'),
      speech('葵', 'あと十分。時計を見て。'),
      speech('蓮', 'さっき、傘を貸してくれてありがとう。'),
      speech('葵', 'いいよ。蓮の靴、もうびしょびしょ。'),
      speech('蓮', '気にしないで。家に着いたら、すぐに乾かすから。'),
      direction('（バスのライトが、雨の中で滲んでいる。）'),
      speech('葵', '明日も、一緒に帰ろう。'),
      speech('蓮', 'うん。約束する。'),
    ],
  },
]
