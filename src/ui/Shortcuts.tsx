import { shortcutColumns, type ShortcutGroup } from '../lib/shortcuts.ts'

function ShortcutList({ groups }: { groups: ShortcutGroup[] }) {
  return (
    <>
      {groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.rows.map((row) => (
              <li key={`${group.title}-${row.label}`}>
                <span className="shortcut-keys">
                  {row.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </span>
                <span className="shortcut-label">{row.label}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

export function Shortcuts({ onClose }: { onClose: () => void }) {
  const columns = shortcutColumns()
  return (
    <div className="shortcut-shade" onClick={onClose}>
      <div
        className="shortcut-card"
        role="dialog"
        aria-modal="true"
        aria-label="快捷键"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="shortcut-title">快捷键</p>
        <div className="shortcut-columns">
          <div className="shortcut-col">
            <ShortcutList groups={columns.reading} />
          </div>
          <div className="shortcut-col">
            <ShortcutList groups={columns.rest} />
          </div>
        </div>
      </div>
    </div>
  )
}
