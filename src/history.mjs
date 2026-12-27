// Summaries do not contain copies of text, images, or snapshots of the node.
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function informationChanges(changes) {
  const result = []
  for (const { table, id, before, after } of changes) {
    if (table !== 'nodes') continue
    const labels = []
    if (!before || !after) labels.push(before ? 'Удаление объекта' : 'Создание объекта')
    else {
      if (before.category !== after.category) labels.push('Категория')
      if (before.secret !== after.secret) labels.push('Доступ')
      const old = new Map(before.blocks.map((b) => [b.id, b]))
      for (const b of after.blocks) {
        const prev = old.get(b.id)
        old.delete(b.id)
        if (!prev) {
          labels.push('Добавлен блок · ' + b.label)
          continue
        }
        const info = ({ views, updatedAt, createdAt, appearance, ...data }) => data
        if (prev.appearance?.image !== b.appearance?.image) labels.push('Изображение объекта')
        if (equal(info(prev), info(b))) continue
        const names = []
        for (const f of b.fields) {
          const prior = prev.fields.find((x) => x.id === f.id)
          if (prior && !equal(prior.value, f.value)) {
            const numeric = [prior.value, f.value].every(Number.isFinite)
            names.push(f.label + (numeric ? ' ' + prior.value + ' → ' + f.value : ''))
          }
        }
        labels.push(b.label + (names.length ? ' · ' + names.join(', ') : ''))
      }
      for (const b of old.values()) labels.push('Удалён блок · ' + b.label)
    }
    if (labels.length) result.push({ id, labels })
  }
  return result
}
export function objectHistory(journal, id) {
  return journal
    .slice()
    .reverse()
    .flatMap((e) => {
      if (e.lane !== 'data' || e.undoOf || e.redoOf || ['undo', 'redo'].includes(e.commandType))
        return []
      if (e.information) {
        const match = e.information.find((x) => x.id === id)
        return match ? [{ ...e, labels: match.labels }] : []
      }
      return e.targetIds.includes(id) &&
        [
          'node.save',
          'node.create',
          'field',
          'health',
          'resource',
          'record',
          'picture.select',
        ].includes(e.commandType)
        ? [e]
        : []
    })
}
