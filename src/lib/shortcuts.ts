export type ShortcutRow = {
  keys: string[]
  label: string
}

export type ShortcutGroup = {
  title: '阅读' | '复习' | '全局'
  rows: ShortcutRow[]
}

/** Wide sheets put 阅读 on the left and 复习 / 全局 on the right. */
export function shortcutColumns(): { reading: ShortcutGroup[]; rest: ShortcutGroup[] } {
  const groups = shortcutGroups()
  return {
    reading: groups.filter((group) => group.title === '阅读'),
    rest: groups.filter((group) => group.title !== '阅读'),
  }
}

export function shortcutGroups(): ShortcutGroup[] {
  return [
    {
      title: '阅读',
      rows: [
        { keys: ['←', '→'], label: '上一个词 / 下一个词' },
        { keys: ['j', 'k'], label: '上一个词 / 下一个词' },
        { keys: ['↑', '↓'], label: '上一句 / 下一句' },
        { keys: ['Enter'], label: '加入卡片' },
        { keys: ['K'], label: '标为已熟' },
        { keys: ['R'], label: '朗读这个词' },
        { keys: ['Shift', 'R'], label: '朗读这一句' },
        { keys: ['B'], label: '记下或取消书签' },
        { keys: ['T'], label: '译这句' },
        { keys: ['F'], label: '专注或退出' },
        { keys: ['Esc'], label: '取消选词，或退出专注' },
      ],
    },
    {
      title: '复习',
      rows: [
        { keys: ['Space', 'Enter'], label: '翻面' },
        { keys: ['1', '2', '3', '4'], label: '重来 / 困难 / 一般 / 容易' },
        { keys: ['R'], label: '重听词或例句' },
        { keys: ['A'], label: '慢速再听' },
        { keys: ['Z'], label: '撤回上一张' },
        { keys: ['S'], label: '稍后再看' },
        { keys: ['E'], label: '展开或收起改卡' },
        { keys: ['[', ']'], label: '上一种 / 下一种模式' },
      ],
    },
    {
      title: '全局',
      rows: [
        { keys: ['?'], label: '打开或收起这张表' },
        { keys: ['Esc'], label: '收起' },
      ],
    },
  ]
}

/** `?` toggles the sheet. Esc closes it. Typing in a field does neither. */
export function shortcutKey(
  key: string,
  tag: string | null | undefined,
  open: boolean,
): 'toggle' | 'close' | 'none' {
  const name = tag?.toUpperCase() ?? ''
  if (name === 'INPUT' || name === 'TEXTAREA' || name === 'SELECT') return 'none'
  if (key === '?' || key === '？') return 'toggle'
  if (key === 'Escape' && open) return 'close'
  return 'none'
}
