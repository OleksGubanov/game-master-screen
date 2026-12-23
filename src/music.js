'use strict'
// В фонотеке, файлах и на пульте один каталог. В очереди только идентификаторы.
function readLists(raw) {
  const seen = new Set(),
    lists = []
  for (const q of listOf(raw?.lists)) {
    if (!safe(q?.id) || seen.has(q.id) || !lineOf(q.name)) continue
    seen.add(q.id)
    lists.push({ id: q.id, name: lineOf(q.name), tracks: [...new Set(listOf(q.tracks).filter(safe))] })
  }
  const byScene = Object.fromEntries(
    Object.entries(raw?.byScene || {}).filter(([id, key]) => safe(id) && seen.has(key)),
  )
  return {
    lists,
    byScene,
    repeat18: ['all', 'single', 'end'].includes(raw?.repeat18) ? raw.repeat18 : 'all',
  }
}
function sceneList18() {
  const l = mixer.library
  return l.lists.find((v) => v.id === l.byScene[s.page])
}
function playList18(ids, start) {
  const queue = [...new Set(ids)]
  if (queue.length) playAudio(start || queue[0], false, queue)
  else toast('В этой подборке нет звуков')
}
function musicWindow() {
  return `<div class="music18">
 <div class="bar transport18">
 ${iconBtn('previous', 'Предыдущая композиция', 'nextTrack(-1)')}<span class="play18"></span>
 ${iconBtn('forward', 'Следующая композиция', 'nextTrack(1)')}
 ${iconBtn('stop', 'Остановить фон', 'stopTrack();syncMixer()')}
 <strong></strong>
 ${option(
   [
     ['all', 'По кругу'],
     ['end', 'До конца'],
     ['single', 'Один трек'],
   ],
   mixer.library.repeat18,
   'repeat18(this.value)',
   'Повтор очереди',
 )}
 ${iconBtn('vertical', 'Настроить каналы', 'busPanel()')}
 </div><div class="timeline" hidden><input aria-label="Позиция музыки" type="range" data-timeline="track" step=".1" oninput="seekMedia(this)"><output></output></div>
 <div class="files16 tunes18"></div></div>`
}
function repeat18(v) {
  mixer.library.repeat18 = v
  if (mixer.track?.queue18) mixer.track.loop = v === 'single'
  saveMedia()
  syncTracks18()
}
function syncTracks18() {
  const m = mixer
  for (const root of document.querySelectorAll('.music18')) {
    const track = m.track,
      playing = track && !track.paused
    root.querySelector('.transport18 strong').textContent =
      mediaEntry(track?.mediaId)?.name || sceneList18()?.name || 'Фон остановлен'
    root.querySelector('.transport18 select').value = m.library.repeat18
    fillPart(
      root.querySelector('.play18'),
      iconBtn(
        playing ? 'pause' : 'play',
        playing ? 'Приостановить фон' : 'Играть фон',
        'nextTrack()',
        'primary',
      ),
    )
    for (const row of root.querySelectorAll('.file16')) {
      const id = row.dataset.file.split('/')[1]
      row.classList.toggle('playing18', !!playing && track.mediaId === id)
      row.querySelector('.hit18')?.setAttribute('aria-pressed', m.effects.has(id))
    }
  }
}
function musicTools18({ root, action, select, state, reset, refresh, query, type, sort }) {
  const m = mixer,
    lib = m.library,
    top = root.querySelector('.filesTop16')
  const route = select(top, [['', 'Все каналы'], ...Object.entries(m.buses)], 'Фильтр по каналу')
  route.onchange = reset
  top.insertAdjacentHTML(
    'beforeend',
    `<label class="button tiny">＋ Аудио<input type="file" accept="audio/*" multiple hidden></label>`,
  )
  top.querySelector('label input').onchange = (e) =>
    importMedia(e.target, type.value === 'effect' ? 'effect' : 'music', '')
  const controls = document.createElement('div')
  controls.className = 'bar playlist18'
  top.after(controls)
  const current = () => lib.lists.find((q) => q.id === state.list18)
  function open(list) {
    state.list18 = list?.id || ''
    state.folder16 = '*'
    query.value = type.value = route.value = ''
    reset()
  }
  function edit(ids, existing) {
    if (!canPrepare()) return
    modal(
      'edit18',
      existing ? 'Название плейлиста' : 'Новый плейлист',
      `<form class="bar"><input required maxlength="80" aria-label="Название плейлиста" placeholder="Например, таверна" value="${esc(existing?.name || '')}"><button class="primary" type="submit">Сохранить</button></form>`,
    )
    const form = $('edit18').querySelector('form')
    form.querySelector('input').select()
    form.onsubmit = (e) => {
      e.preventDefault()
      const name = form.querySelector('input').value.trim()
      if (!name || m !== mixer) return
      const q = existing || { id: uid('list'), tracks: ids }
      q.name = name
      if (!existing) lib.lists.push(q)
      closeDialog('edit18')
      open(q)
      refresh()
    }
  }
  function tree(nav) {
    const label = document.createElement('b')
    label.textContent = 'Плейлисты'
    nav.append(label)
    for (const q of lib.lists) {
      const b = action(
        nav,
        (q === sceneList18() ? '★ ' : '') + q.name + ' · ' + q.tracks.length,
        () => open(q),
        q === current() ? 'tiny on' : 'tiny',
      )
      b.title = q.name
    }
    const folders = document.createElement('b')
    folders.textContent = 'Папки'
    nav.append(folders)
  }
  function actions(shown, checked) {
    controls.replaceChildren()
    const q = current(),
      picked = shown.filter((r) => checked.has(r.key)).map((v) => v.id)
    const ids = picked.length ? picked : shown.map((v) => v.id)
    if (ids.length)
      action(
        controls,
        (picked.length ? 'Играть выбранные' : 'Играть всё') + ' · ' + ids.length,
        () => playList18(ids),
        'primary tiny',
      )
    if (sceneList18() && sceneList18() !== q)
      action(controls, '♫ ' + sceneList18().name, () => playList18(sceneList18().tracks))
    if (!editing) return
    action(controls, picked.length ? '＋ Плейлист из выбранных' : '＋ Плейлист', () => edit(picked))
    if (picked.length && lib.lists.some((l) => l !== q)) {
      const to = select(
        controls,
        [['', 'Добавить в…'], ...lib.lists.filter((l) => l !== q).map((l) => [l.id, l.name])],
        'Добавить в плейлист',
      )
      to.onchange = () => {
        const dest = lib.lists.find((l) => l.id === to.value)
        if (dest) {
          dest.tracks = [...new Set([...dest.tracks, ...picked])]
          refresh()
          toast('Добавлено · ' + dest.name)
        }
      }
    }
    if (!q) return
    if (picked.length)
      action(controls, 'Изъять из списка', () => {
        const set = new Set(picked)
        q.tracks = q.tracks.filter((id) => !set.has(id))
        refresh()
      })
    const active = sceneList18() === q
    action(
      controls,
      (active ? '★ ' : '☆ ') + d.book[s.page].title,
      () => {
        if (active) delete lib.byScene[s.page]
        else lib.byScene[s.page] = q.id
        refresh()
      },
      active ? 'tiny on' : 'tiny',
    ).title = 'Для этой сцены · без автозапуска'
    action(controls, 'Переименовать', () => edit([], q))
    action(controls, 'Удалить список', async () => {
      if (!(await ask('Удалить плейлист «' + q.name + '»? Аудиофайлы останутся.')) || mixer !== m) return
      lib.lists = lib.lists.filter((l) => l !== q)
      for (const id of Object.keys(lib.byScene)) if (lib.byScene[id] === q.id) delete lib.byScene[id]
      open()
      refresh()
    })
  }
  function rowActions(row, r, shown) {
    const q = current()
    row.querySelector('.resource16').onclick = () =>
      playList18(
        shown.map((v) => v.id),
        r.id,
      )
    const add = (icon, title, fn, cls = '') => {
      row.insertAdjacentHTML('beforeend', iconBtn(icon, title, '', cls))
      row.lastElementChild.onclick = fn
      return row.lastElementChild
    }
    add('wave', 'Звук поверх фона · ' + r.name, () => playAudio(r.id, true), 'hit18')
    if (editing) {
      add('pin', 'Закрепить звук на пульте · ' + r.name, () => pinSound(r.id))
      if (q) {
        const i = q.tracks.indexOf(r.id)
        for (const [step, name] of [
          [-1, 'Выше'],
          [1, 'Ниже'],
        ]) {
          const b = action(row, step < 0 ? '↑' : '↓', () => {
            q.tracks.splice(i, 1)
            q.tracks.splice(i + step, 0, r.id)
            refresh()
          })
          b.title = name
          b.disabled = !q.tracks[i + step]
        }
      }
    }
  }
  function filter(items) {
    const q = current()
    const buses = JSON.stringify(m.buses)
    if (route.dataset.buses !== buses) {
      const prior = route.value
      route.dataset.buses = buses
      route.replaceChildren(
        new Option('Все каналы', ''),
        ...Object.entries(m.buses).map(([id, label]) => new Option(label, id)),
      )
      if (Object.hasOwn(m.buses, prior)) route.value = prior
    }
    sort.hidden = !!q
    const index = new Map(q?.tracks.map((id, i) => [id, i]))
    const byId = new Map(m.items.map((v) => [v.id, v]))
    const sounds = items.filter(
      (r) =>
        ['music', 'effect'].includes(r.kind) &&
        (!q || index.has(r.id)) &&
        (!route.value || resolveBus(byId.get(r.id))[0] === route.value),
    )
    return q ? sounds.sort((a, b) => index.get(a.id) - index.get(b.id)) : sounds
  }
  return { current, tree, actions, rowActions, filter }
}
