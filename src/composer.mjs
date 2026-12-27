import { pictures, images, pictureOptions } from './pictures.mjs'
import { tagLine, pickTag } from './tag-editor.mjs'
import {
  userButton,
  blockLibrary,
  editDefinition,
  viewLibrary,
  assignView,
  viewTags,
} from './catalog.mjs'
import { directTags, inherited, project } from '../core.mjs'

import { avatar, appearance, imageControl } from './identity.mjs'
import { renderResource, resourceForm, configureRole } from './resource-ui.mjs'
import { valueInteraction, records, policy, guardInline } from './interaction.mjs'
import {
  Draft,
  isResource,
  resourceInstance,
  slotIndex,
  resource,
  collection,
  roleOf,
  sheet,
  applySheet,
  share,
  detachSheet,
  appendEvent,
} from '../core.mjs'
import {
  node,
  reference,
  uid,
  slot,
  group,
  walk,
  find,
  parent,
  detach,
  tidy,
  combine,
  ungroup,
  plan,
  compatible,
  view,
  template,
  instantiate,
  add,
  remove,
  fork,
  field,
  block,
  byKey,
  ensure,
  nameOf,
} from '../core.mjs'
import {
  el,
  div,
  input,
  btn,
  select,
  ask,
  form,
  menu,
  context,
  theme,
  themes,
  notice,
} from './ui.mjs'
import { pickItem, pickNode } from './picker.mjs'
import { linkAt, chip, richText, dropTarget } from './references.mjs'
import { bindHandle } from './gesture.mjs'
const entries = (map) => Array.from(map, ([id, x]) => [id, x.label])
const locate = (owner, id) => (owner.blocks ?? owner.fields).find((x) => x.id === id)
const named = (v) => {
  ensure(v.trim(), 'Введите название')
  return v.trim()
}
export function chooseTemplate(d, a, kind, use) {
  const items = d.store
    .values('templates')
    .filter((t) => t.kind === kind)
    .map((t) => ({ ...t, detail: (t.native ? 'Встроенный' : 'Мой шаблон') + ' · v' + t.version }))
  pickItem(d.store, a, 'template', items, {
    title: 'Шаблоны',
    pick: (id) => use(d.store.get('templates', id)),
  })
}
export function saveTemplate(d, a, obj) {
  ask(a, 'Название шаблона', obj.label || nameOf(obj), (name) => {
    const t = template(name, obj, d.store.registry)
    d.store.transact('template.create', (tx) => tx.put('templates', t))
    notice('Шаблон сохранён без значений экземпляра')
  })
}
function fieldForm(d, a, owner, v, initial = 'text', anchor) {
  form(
    a,
    'Новое поле',
    (p) => {
      const title = input(p, '', 'Название поля')
      const detail = div(p)
      const kind = select(p, entries(d.store.registry.types), initial, update, 'Тип поля')
      p.insertBefore(kind, detail)
      const values = { title, kind }
      function update() {
        detail.replaceChildren()
        const def = d.store.registry.types.get(kind.value)
        if (['multi', 'term'].includes(kind.value)) {
          const domains = d.domains()
          values.domain = select(
            detail,
            [...domains.map((x) => [x.id, x.name]), ['', '＋ Новый словарь']],
            domains[0]?.id ?? '',
            (id) => (values.newName.hidden = !!id),
            'Словарь',
          )
          values.newName = input(detail, '', 'Название словаря')
          values.newName.hidden = !!values.domain.value
        } else if (['text', 'integer', 'number', 'date', 'rich'].includes(kind.value)) {
          values.initial = input(detail, def.initial, 'Начальное значение')
          if (['number', 'integer'].includes(kind.value)) values.initial.type = 'number'
          if (kind.value === 'date') values.initial.type = 'date'
        }
      }
      update()
      return values
    },
    (x) => {
      const type = x.kind.value,
        f = field(
          named(x.title.value),
          type,
          structuredClone(d.store.registry.types.get(type).initial),
        )
      if (['integer', 'number'].includes(type)) f.value = Number(x.initial.value)
      if (['date', 'text'].includes(type)) f.value = x.initial.value
      if (type === 'rich') f.value = [x.initial.value]
      let domain
      if (['term', 'multi'].includes(type)) {
        f.domain = x.domain.value
        if (!f.domain) {
          domain = { id: uid(), name: named(x.newName.value), values: [] }
          f.domain = domain.id
        }
      }
      d.edit(() => {
        if (domain) d.draft.state.extra.push(['domains', domain])
        add(owner, f, v)
        if (anchor) v.root = plan(v.root, v.root.children.at(-1).id, anchor.id, 'bottom')
      })
    },
    'Добавить',
  )
}
function addMenu(d, a, owner, v, anchor) {
  const isNode = !!owner.blocks
  const insert = (obj) => {
    add(owner, obj, v)
    if (anchor) v.root = plan(v.root, v.root.children.at(-1).id, anchor.id, 'bottom')
  }
  const options = [
    isNode && ['Из определений и шаблонов'],
    isNode && ['Из библиотеки блоков…', () => blockLibrary(d, a, (b) => d.edit(() => insert(b)))],
    isNode && [
      'Создать определение…',
      () => editDefinition(d, a, null, '', (b) => d.edit(() => insert(b))),
    ],
    isNode && ['Создать данные'],
    isNode && [
      'Заметка',
      () => d.edit(() => insert(block('Заметка', [field('Запись', 'rich', [''])]))),
    ],
    isNode && [
      'Число…',
      () =>
        ask(a, 'Название', '', (label) =>
          d.edit(() => insert(block(label, [field(label, 'number', 0)]))),
        ),
    ],
    isNode && ['＋ Событие', () => d.edit(() => appendEvent(owner, v))],
    isNode && [
      'Изображения…',
      () =>
        ask(a, 'Название блока', 'Изображения', (label) =>
          menu(a, [
            ['Одно изображение', () => d.edit(() => insert(images(label, true)))],
            ['Коллекция изображений', () => d.edit(() => insert(images(label)))],
          ]),
        ),
    ],
    isNode && [
      'Блок из шаблона…',
      () => chooseTemplate(d, a, 'block', (t) => d.edit(() => insert(instantiate(t)))),
    ],
    isNode && ['Счётчик ресурса…', () => resourceForm(d, a, resource(), true, v)],
    isNode && [
      'Новая коллекция…',
      () =>
        ask(a, 'Название коллекции', '', (label) => {
          const b = collection(label, [field('Название')])
          d.edit(() => insert(b))
          d.configure(b)
        }),
    ],
    isNode
      ? [
          'Новый блок…',
          () =>
            ask(a, 'Название блока', '', (label) => {
              const b = block(label)
              d.edit(() => insert(b))
              d.configure(b)
            }),
        ]
      : ['Новое поле…', () => fieldForm(d, a, owner, v, 'text', anchor)],
    isNode
      ? ['Связь с узлом', () => d.edit(() => insert(block('Связь', [field('Узел', 'node', null)])))]
      : ['Ссылка на узел…', () => fieldForm(d, a, owner, v, 'node', anchor)],
    [
      'Показать существующий…',
      () => {
        const items = (owner.blocks ?? owner.fields).map((x) => ({
          id: x.id,
          name: x.label,
          detail: x.fields
            ? x.single
              ? 'Уникальный блок'
              : 'Блок'
            : d.store.registry.types.get(x.type).label,
        }))
        pickItem(d.store, a, isNode ? 'block' : 'field', items, {
          title: 'Добавить представление',
          pick: (id) => d.layout(() => v.root.children.push(slot(id))),
        })
      },
    ],
    ['Пустая группа', () => d.layout(() => v.root.children.push(group()))],
  ]
  if (d.design && isNode) {
    const optionsForView = options.slice(-2)
    optionsForView.push([
      'Вход из библиотеки…',
      () =>
        blockLibrary(d, a, (b) =>
          d.layout(() => {
            const existing = owner.blocks.find((x) => x.defId === b.defId && slotIndex(x) === 0)
            const i = slot(existing?.id)
            if (!existing) {
              delete i.target
              i.missing = { key: b.defId, index: 0 }
              i.input = b
              i.absent = 'empty'
            }
            v.root.children.push(i)
          }),
        ),
    ])
    optionsForView.push(
      [
        'Неразмещённые блоки',
        () => d.layout(() => v.root.children.push({ id: uid(), dynamic: true })),
      ],
      [
        'Вложенный вид…',
        () =>
          viewLibrary(
            d,
            a,
            owner,
            (t) => {
              ensure(t.id !== v.shared, 'Нельзя вложить вид в себя')
              d.layout(() => v.root.children.push({ id: uid(), nested: t.id }))
            },
            true,
          ),
      ],
    )
    return menu(a, optionsForView)
  }
  const known = !isNode && d.store.get('definitions', owner.defId)
  if (known)
    return menu(a, [
      ['Общее определение…', () => editDefinition(d, a, owner.defId)],
      ...(d.design ? options.slice(-2) : []),
    ])
  menu(a, d.design ? options.slice(-2) : options.slice(0, -2))
}
function policyMenu(d, a, obj) {
  menu(
    a,
    [
      ['inherit', 'Наследовать'],
      ['read', 'Только чтение'],
      ['inline', 'По карандашу'],
      ['always', 'Всегда активно'],
    ].map(([key, name]) => [name, () => d.layout(() => (obj.policy = key))]),
  )
}
function visualMenu(d, a, owner, v) {
  const items = owner.blocks ?? owner.fields
  menu(a, [
    ['Совместное использование'],
    !v.shared && [
      'Сделать вид общим…',
      () =>
        ask(a, 'Название общего вида', v.name, (name) => {
          const t = sheet(name, owner, v, d.store.registry)
          t.layout.name = name
          d.layout(() => {
            v.name = name
            share(t, v)
            if (owner.blocks) d.shared = t.id
            d.draft.state.extra.push(['templates', t])
            notice('Нажмите «Сохранить», чтобы вид появился в библиотеке')
          })
        }),
    ],
    ['Применить общий вид…', () => viewLibrary(d, a, owner, (t) => assignView(d, owner, t), true)],
    v.shared &&
      d.store.get('templates', v.shared) && [
        'Рекомендации по тегам…',
        () => viewTags(d, a, d.store.get('templates', v.shared)),
      ],
    v.shared && [
      'Отделить от общего вида',
      () =>
        d.layout(() => {
          detachSheet(v)
          if (owner.blocks) d.shared = undefined
        }),
    ],
    ['Отображение'],
    ['Действия в карточке…', () => policyMenu(d, a, v)],
    [
      v.hideEmpty ? 'Показывать пустые поля' : 'Скрывать пустые поля',
      () => d.layout(() => (v.hideEmpty = !v.hideEmpty)),
    ],
    [
      'Новый пустой вид…',
      () =>
        ask(a, 'Название вида', '', (name) => {
          const next = view(name, [])
          d.layout(() => {
            owner.views.push(next)
            d.chooseView(owner, next.id)
            d.design = true
          })
        }),
    ],
    [
      'Переименовать вид…',
      () => ask(a, 'Название вида', v.name, (x) => d.layout(() => (v.name = x))),
    ],
    [
      'Тема…',
      () =>
        menu(
          a,
          themes.map(([t, l]) => [l, () => d.layout(() => (v.theme = t))]),
        ),
    ],
    [
      'Вид коллекции…',
      () =>
        menu(
          a,
          entries(d.store.registry.layouts).map(([key, title]) => [
            title,
            () => d.layout(() => (v.layout = key)),
          ]),
        ),
    ],
    owner.kind !== 'identification' && ['Сохранить как шаблон…', () => saveTemplate(d, a, owner)],
    [
      'Дублировать вид',
      () => {
        const next = structuredClone(v)
        detachSheet(next)
        next.id = uid()
        next.name += ' · копия'
        for (const c of walk(next.root)) c.id = uid()
        d.layout(() => {
          owner.views.push(next)
          d.chooseView(owner, next.id)
        })
      },
    ],
    [
      'Сбросить расположение',
      () => {
        if (confirm('Вернуть порядок данных и показать все элементы?'))
          d.layout(() => {
            v.root = view(v.name, items).root
            v.layout = 'spatial'
          })
      },
    ],
    [
      d.preview ? 'К компоновке' : 'Предпросмотр',
      () => {
        d.preview = !d.preview
        d.render()
      },
    ],
  ])
}
function itemMenu(d, a, owner, v, item, obj, point) {
  const tree = v.root,
    container = !!item.children
  const mutate = (fn) =>
    d.layout(() => {
      fn()
      d.selection.clear()
    })
  const groupIds = d.selection.has(item.id) ? [...d.selection] : [item.id]
  const themeItem = [
    'Тема…',
    () =>
      menu(
        a,
        themes.map(([key, l]) => [l, () => mutate(() => (item.theme = key))]),
      ),
  ]
  const movement = [
    'Переместить…',
    () => {
      const targets = [...walk(tree)].filter((c) => c !== tree && !find(item, c.id))
      pickItem(
        d.store,
        a,
        'slot',
        targets.map((c, i) => ({
          id: c.id,
          name: c.children ? 'Группа ' + (i + 1) : (locate(owner, c.target)?.label ?? 'Область'),
        })),
        {
          title: 'Относительно элемента',
          pick: (id) => {
            menu(
              a,
              [
                ['left', 'Слева'],
                ['right', 'Справа'],
                ['top', 'Сверху'],
                ['bottom', 'Снизу'],
                ['inside', 'Внутрь группы'],
              ]
                .filter(([key]) => key !== 'inside' || find(tree, id).children)
                .map(([key, l]) => [
                  l,
                  () => mutate(() => (v.root = plan(tree, item.id, id, key))),
                ]),
            )
          },
        },
      )
    },
  ]
  const size = [
    'Пропорция…',
    () =>
      menu(
        a,
        [1, 2, 3, 4].map((x) => [String(x), () => mutate(() => (item.weight = x))]),
      ),
  ]
  const condition = item.when
    ? ['Снять условие', () => mutate(() => delete item.when)]
    : ['Показывать для тега…', () => pickTag(d.store, a, (key) => mutate(() => (item.when = key)))]
  const missing = [
    'Если нет данных…',
    () =>
      menu(
        a,
        [
          ['hide', 'Скрыть'],
          ['empty', 'Подпись'],
          ['space', 'Оставить место'],
          ['offer', 'Предложить добавить'],
        ].map(([k, title]) => [title, () => mutate(() => (item.absent = k))]),
      ),
  ]
  if (!container && !obj)
    return menu(
      a,
      [
        size,
        condition,
        item.missing && missing,
        movement,
        ['Убрать из вида', () => mutate(() => detach(tree, item.id)), 'danger'],
      ],
      point,
    )
  if (container)
    return menu(
      a,
      [
        [
          'Настройки группы…',
          () =>
            form(
              a,
              'Композиция группы',
              (p) => {
                const name = input(p, item.label, 'Название группы')
                const setting = (title, options, value) => {
                  const row = el(p, 'label', 'line')
                  el(row, 'span', 'grow', title)
                  return select(row, options, value, () => {}, title)
                }
                const axis = setting(
                  'Направление',
                  [
                    ['column', 'Столбец'],
                    ['row', 'Строка'],
                  ],
                  item.axis,
                )
                const arrange = setting(
                  'Размещение',
                  [
                    ['linear', 'По направлению'],
                    ['tabs', 'Вкладки'],
                    ['grid', 'Сетка'],
                  ],
                  item.arrange ?? 'linear',
                )
                const weight = setting(
                  'Пропорция',
                  [['', 'Авто'], ...[1, 2, 3, 4].map((i) => [i, i])],
                  item.weight ?? '',
                )
                const scheme = setting('Тема', themes, item.theme ?? 'inherit')
                return () =>
                  mutate(() => {
                    if (name.value.trim()) item.label = name.value.trim()
                    else delete item.label
                    item.axis = axis.value
                    item.arrange = arrange.value
                    item.theme = scheme.value
                    if (weight.value) item.weight = +weight.value
                    else delete item.weight
                  })
              },
              (run) => run(),
              'Применить к черновику',
            ),
        ],
        condition,
        movement,
        ['Разгруппировать', () => mutate(() => ungroup(tree, item.id))],
      ],
      point,
    )
  const blockLevel = !!obj.fields

  const representations = [...d.store.registry.renderers].filter(([, def]) => compatible(def, obj))
  menu(
    a,
    [
      ['Отображение'],
      ['Действия в карточке…', () => policyMenu(d, a, item)],
      size,
      condition,
      missing,
      obj.kind === 'images' && ['Показ изображений…', () => pictureOptions(d, a, item, mutate)],
      blockLevel &&
        d.configure &&
        !['tags', 'images'].includes(obj.kind) && [
          'Настроить блок',
          () => d.configure(obj, item.view),
        ],
      blockLevel && [
        'Общий вид блока…',
        () => viewLibrary(d, a, obj, (t) => mutate(() => (item.blockView = t.id)), true),
      ],
      item.blockView && ['Стандартный вид блока', () => mutate(() => delete item.blockView)],
      [
        'Представление…',
        () =>
          menu(a, [
            ...(obj.views ?? []).map((x) => [
              x.name,
              () =>
                mutate(() => {
                  item.view = x.id
                  item.renderer = 'auto'
                }),
            ]),
            ...representations.map(([key, def]) => [
              def.label,
              () => mutate(() => (item.renderer = key)),
            ]),
          ]),
      ],
      themeItem,
      ['Композиция'],
      [
        'Дублировать вид элемента',
        () =>
          mutate(() => {
            const siblings = parent(tree, item.id).children
            siblings.splice(siblings.indexOf(item) + 1, 0, { ...item, id: uid() })
          }),
      ],
      ['Добавить ниже…', () => addMenu(d, a, owner, v, item)],
      movement,
      [
        d.selection.has(item.id) ? 'Снять выделение' : 'Выделить для группы',
        () => d.toggle(item.id),
      ],
      ['Сгруппировать (' + groupIds.length + ')', () => mutate(() => combine(tree, groupIds))],
      parent(tree, item.id) !== tree && [
        'Разгруппировать',
        () => mutate(() => ungroup(tree, parent(tree, item.id).id)),
      ],
      [
        'Скрыть в этом виде',
        () =>
          mutate(() => {
            detach(tree, item.id)
            tidy(tree)
          }),
      ],
    ],
    point,
  )
}
function termPicker(d, a, f) {
  const domain = d.domains().find((x) => x.id === f.domain)
  const multi = f.type === 'multi'
  const choose = (id) =>
    d.edit(() => {
      f.value = multi
        ? f.value.includes(id)
          ? f.value.filter((x) => x !== id)
          : [...f.value, id]
        : id
    })
  pickItem(
    d.store,
    a,
    'value',
    domain.values.map((x) => ({
      id: x.id,
      name: (multi && f.value.includes(x.id) ? '✓ ' : '') + x.label,
    })),
    {
      title: domain.name,
      selected: f.value,
      pick: choose,
      create:
        d.editing &&
        ((q) =>
          ask(a, 'Новое значение', q, (label) => {
            const term = { id: uid(), label }
            if (d.store.get('domains', domain.id)) {
              d.store.transact('term.create', (tx) =>
                tx.edit('domains', domain.id).values.push(term),
              )
              choose(term.id)
            } else
              d.edit(() => {
                domain.values.push(term)
                f.value = multi ? [...f.value, term.id] : term.id
              })
          })),
    },
  )
}
function renderField(d, p, f, item, editable) {
  const reg = d.store.registry.types.get(f.type)
  const label = el(p, 'div', 'caption', f.label)
  if (
    editable &&
    ['number', 'integer'].includes(f.type) &&
    !d.model.blocks.some((b) => isResource(b) && b.fields.includes(f))
  ) {
    btn(
      label,
      f.unknown ? 'Указать значение' : '?',
      () =>
        d.edit(() => {
          if (f.unknown) delete f.unknown
          else f.unknown = true
        }),
      'small',
      f.unknown ? 'Указать значение' : 'Значение неизвестно',
    )
  }
  if (f.unknown) return div(p, 'muted', 'Неизвестно')
  if (item.renderer === 'inspector') label.textContent += ' · ' + reg.label
  if (item.renderer === 'meter') {
    const m = el(p, 'meter')
    m.min = Math.min(0, f.value)
    m.max = Math.max(20, f.value)
    m.value = f.value
  }
  if (f.type === 'rich') return richText(d, p, f, editable)
  if (f.type === 'node') {
    if (f.value) chip(d, p, f.value, f, 0, editable)
    else if (!editable) div(p, 'muted', '—')
    if (editable) {
      dropTarget(d, p, (r) => (f.value = r))
      btn(
        p,
        f.value ? 'Заменить' : 'Выбрать узел',
        (_, b) => linkAt(d, b, (r) => (f.value = r), '', f.value?.target),
        'small',
      )
    }
    return
  }
  if (['term', 'multi'].includes(f.type)) {
    const domain = d.domains().find((x) => x.id === f.domain)
    const text = domain?.values
      .filter((x) => (f.type === 'multi' ? f.value.includes(x.id) : x.id === f.value))
      .map((x) => x.label)
      .join(', ')
    if (editable) btn(p, text || 'Выбрать · ' + domain?.name, (_, a) => termPicker(d, a, f))
    else div(p, 'value', text || '—')
    return
  }
  if (f.type === 'asset') {
    if (f.value?.image) avatar(p, f.value)
    if (editable)
      btn(p, f.value ? 'Заменить ресурс' : 'Указать ресурс', (_, a) =>
        form(
          a,
          'Локальное изображение',
          (p) => imageControl(p, f.value, d.assets),
          (read) => {
            const image = read()
            d.edit(() => (f.value = image ? { kind: 'asset', image } : null))
          },
        ),
      )
    else div(p, 'value', f.value ? 'Ресурс привязан' : '—')
    return
  }
  if (!editable || reg.readonly) {
    div(
      p,
      'value',
      reg.format?.(f.value) ??
        (f.type === 'boolean' ? (f.value ? 'Да' : 'Нет') : f.value === '' ? '—' : f.value),
    )
    if (reg.readonly) div(p, 'muted', reg.provenance ?? 'Вычисляемое поле')
    return
  }
  const control = input(
    p,
    f.value,
    f.label,
    f.type === 'text' && !['name', 'aliases'].includes(f.key) ? 'textarea' : 'input',
  )
  if (f.type === 'boolean') {
    control.type = 'checkbox'
    control.checked = f.value
  }
  if (['integer', 'number'].includes(f.type)) {
    control.type = 'number'
    control.step = f.type === 'number' ? 'any' : '1'
  }
  if (f.type === 'date') control.type = 'date'
  control.dataset.field = f.id
  if (
    !d.inline &&
    !d.model.blocks.some((b) => b.fields.includes(f) && d.store.get('definitions', b.defId)) &&
    f.type === 'text' &&
    !['name', 'summary', 'aliases'].includes(f.key) &&
    !d.model.blocks.some(
      (b) => b.records && (b.fields.includes(f) || b.records.some((r) => r.fields.includes(f))),
    )
  ) {
    control.addEventListener('contextmenu', (e) => {
      const a = control.selectionStart,
        b = control.selectionEnd
      if (a === b) return
      e.preventDefault()
      e.stopPropagation()
      const text = control.value,
        label = text.slice(a, b)
      const link = (r) => {
        f.type = 'rich'
        f.value = [text.slice(0, a), r, text.slice(b)]
      }
      menu(
        control,
        [
          ['Связать с узлом…', () => linkAt(d, control, link, label)],
          label.trim() && [
            'Создать узел из выделения',
            () =>
              d.edit(() => {
                const n = node(label.trim())
                d.draft.state.extra.push(['nodes', n])
                link(reference(n))
              }),
          ],
        ],
        e,
      )
    })
  }
  control.oninput = () =>
    d.edit(
      () => {
        delete f.unknown
        f.value = reg.parse
          ? reg.parse(control.value)
          : f.type === 'boolean'
            ? control.checked
            : ['integer', 'number'].includes(f.type)
              ? control.valueAsNumber
              : control.value
      },
      'data',
      control,
    )
}
function renderBlock(d, p, b, item, editable, outer) {
  p.dataset.blockId = b.id
  const nested = d.store.get('templates', item.blockView)
  const visual = editable
    ? view(b.label, b.fields)
    : nested && nested.role === b.defId
      ? project(nested, b)
      : (b.views.find((v) => v.id === item.view) ?? b.views[0])
  theme(p, item.theme === 'inherit' ? visual.theme : item.theme)
  p.dataset.occurrence = item.id
  const head = div(p, 'line blockname')
  el(head, 'h3', 'grow', b.label)
  const mode = policy(d, outer, visual.policy, item.policy)
  if (b.kind === 'identification') {
    head.prepend(avatar(null, appearance(d.model)))
    head.querySelector('h3').textContent = editable ? 'Об объекте' : 'Карточка'
  }
  if (editable && !d.inline) {
    d.folded ??= new Set()
    const collapse = () => {
      const folded = d.folded.has(b.id)
      p.classList.toggle('folded', folded)
      caret.textContent = folded ? '▸' : '▾'
      caret.setAttribute('aria-expanded', !folded)
    }
    const caret = btn(
      head,
      '',
      () => {
        if (!d.folded.delete(b.id)) d.folded.add(b.id)
        collapse()
        d.remember()
      },
      'bare',
      'Свернуть · ' + b.label,
    )
    head.prepend(caret)
    collapse()
  }
  if (editable && !d.inline && !['tags', 'identification'].includes(b.kind)) {
    const open = (a, point) =>
      menu(
        a,
        [
          !d.store.get('definitions', b.defId) && ['Поля блока…', () => d.configure(b)],
          isResource(b) && [
            'Настроить счётчик…',
            () => resourceForm(d, a, b, false, d.model.views[0]),
          ],
          isResource(b) && [
            'Ещё один экземпляр…',
            () =>
              ask(a, 'Название экземпляра', '', (label) =>
                d.edit(() => {
                  const indices = d.model.blocks.filter((x) => x.defId === b.defId).map(slotIndex)
                  const other = resourceInstance(b, Math.max(...indices) + 1, label)
                  add(d.model, other)
                }),
              ),
          ],
          isResource(b) && [
            'Создать другой ресурс…',
            () => resourceForm(d, a, b, true, d.model.views[0]),
          ],
          !isResource(b) &&
            roleOf(b) !== 'journal' && ['Роль блока…', () => configureRole(d, a, b)],
          ['Сохранить блок как шаблон…', () => saveTemplate(d, a, b)],
          d.store.get('definitions', b.defId) && [
            'Общее определение…',
            () => editDefinition(d, a, b.defId),
          ],
          [
            'Удалить данные',
            () => {
              if (confirm('Удалить блок из объекта?')) d.edit(() => remove(d.model, b))
            },
            'danger',
          ],
        ],
        point,
      )
    const trigger = btn(head, '⌄', (_, a) => open(a), 'bare block-tools', 'Действия блока')
    context(p, (point) => open(trigger, point))
  }
  if (b.kind === 'tags') return tagLine(d, p, b, editable)
  if (b.kind === 'images') return pictures(d, p, b, item, editable, mode)
  if (b.kind === 'collection') return records(d, p, b, item, editable, mode, renderField, visual)
  if (isResource(b) && item.renderer !== 'inspector') {
    renderResource(d, p, b, item, mode)
    if (editable) return renderTree(d, p, b, visual, false, true, item.renderer, mode)
    if (!['auto', 'interactive'].includes(item.renderer)) return
    if (!b.fields.some((f) => !['hp', 'max', 'temp'].includes(f.key))) return
    return renderTree(d, p, b, visual, false, editable, item.renderer, mode, true)
  }
  if (
    b.kind === 'identification' &&
    !editable &&
    item.renderer === 'auto' &&
    visual.layout === 'spatial' &&
    visual.root.children.length === 3 &&
    visual.root.children.every(
      (c, i) => c.target === b.fields[i].id && c.renderer === 'auto' && c.theme === 'inherit',
    )
  ) {
    const aliases = byKey(b, 'aliases').value
    const headline = div(p, 'line')
    el(headline, 'h2', '', nameOf(d.model))
    if (
      !d.editing &&
      mode !== 'read' &&
      mode !== 'always' &&
      !visual.root.children.some((s) => s.policy === 'always')
    ) {
      for (const f of b.fields) {
        const c = visual.root.children.find((x) => x.target === f.id)
        const box = div(p, 'identity-inline')
        valueInteraction(
          d,
          box,
          f,
          c,
          policy(d, mode, c.policy),
          (ctx, host, field, slot, edit) => {
            if (edit) renderField(ctx, host, field, slot, true)
            else if (field.key !== 'name' && field.value)
              div(host, field.key === 'aliases' ? 'accent' : 'prose', field.value)
          },
        )
        if (f.key === 'name' && !box.querySelector('.inline-form')) headline.append(box)
      }
      return
    }
    if (aliases) div(p, 'accent', aliases)
    const summary = byKey(b, 'summary').value
    if (summary) div(p, 'prose', summary)
    return
  }
  renderTree(d, p, b, visual, false, editable, item.renderer, mode)
}
// Preview the declared inputs in isolation. Never attach a view to a real
// object or use a project object as fallback when a view lacks consumers.
function sampleInputs(store, t) {
  const model = node('Образец')
  const inputs = structuredClone(t.schema)
  let owner = model
  if (t.level === 'node') {
    for (const { definition: b, index } of inputs) {
      if (index) b.resourceSlot = index
      if (['identification', 'tags'].includes(b.kind))
        model.blocks = model.blocks.filter((x) => x.kind !== b.kind)
      if (b.kind === 'identification') byKey(b, 'name').value = 'Образец'
      model.blocks.push(b)
    }
  } else {
    owner = block(
      t.name,
      inputs.map((x) => x.definition),
    )
    owner.defId = t.role
    model.blocks.push(owner)
  }
  const ctx = {
    store,
    model,
    target: model.id,
    editing: false,
    static: true,
    preview: true,
    allowed: () => false,
    frames: new Map(),
    tabs: new Map(),
    domains: () => store.values('domains'),
  }
  return { ctx, owner }
}
export function renderSample(store, p, t) {
  const { ctx, owner } = sampleInputs(store, t)
  theme(p, t.layout.theme)
  if (!t.layout.root.children.length) return div(p, 'empty', 'Пустой вид')
  renderTree(ctx, p, owner, project(t, owner), false, false, null, 'read')
}

// An unbound constructor shares the same menus, gesture planner and renderer.
// Stage only a projected layout, never a node in the project.
export function designSheet(d, a, id, users) {
  const { store } = d
  const t = store.get('templates', id)
  const { ctx, owner } = sampleInputs(store, t)
  const draft = new Draft(project(t, owner))
  const editor = form(
    a,
    'Конструктор по схеме',
    (p) => {
      const name = input(p, t.name, 'Название вида')
      const toolbar = div(p, 'line wrap')
      const body = div(p, 'content')
      const build = () =>
        sheet(
          named(name.value),
          owner,
          { ...draft.state.node, name: named(name.value), inputs: t.schema },
          store.registry,
        )
      const add = btn(toolbar, '＋ Элемент', (_, b) => addMenu(ctx, b, owner, draft.state.node))
      const toggle = btn(toolbar, 'Просмотр', () => {
        ctx.preview = !ctx.preview
        draw()
      })
      const travel = (redo) => {
        draft.travel(redo)
        ctx.selection.clear()
        draw()
      }
      const back = btn(toolbar, '↶', () => travel(false), 'small', 'Отменить в виде')
      const forward = btn(toolbar, '↷', () => travel(true), 'small', 'Повторить в виде')
      Object.assign(ctx, {
        app: d.app,
        design: true,
        editing: true,
        preview: false,
        selection: new Set(),
        render: draw,
        toggle(key) {
          if (!ctx.selection.delete(key)) ctx.selection.add(key)
          for (const item of body.querySelectorAll('[data-slot]'))
            item.classList.toggle('chosen', ctx.selection.has(item.dataset.slot))
        },
        layout(change) {
          draft.change('layout', change)
          draw()
        },
      })
      function draw() {
        const preview = ctx.preview && build()
        body.replaceChildren()
        if (draft.dirty || name.value !== t.name) p.parentElement.dataset.unsaved = 'true'
        else delete p.parentElement.dataset.unsaved
        add.hidden = !!preview
        back.disabled = !draft.past.length
        forward.disabled = !draft.future.length
        toggle.textContent = preview ? 'К компоновке' : 'Просмотр'
        if (preview) renderSample(store, body, preview)
        else {
          theme(body, t.layout.theme)
          renderTree(ctx, body, owner, draft.state.node, true, false, null, 'read')
        }
      }
      draw()
      return { name, build }
    },
    ({ name, build }) => {
      ensure(store.get('templates', id) === t, 'Вид изменён в другом доке. Откройте его заново')
      if (!draft.dirty && name.value === t.name) return
      const next = build()
      const count = users().length
      if (count && !confirm('Изменить общий вид? Потребителей · ' + count)) return false
      store.transact(
        'view.save',
        (tx) => tx.put('templates', { ...t, ...next, id, version: t.version + 1 }),
        { lane: 'layout' },
      )
    },
    'Сохранить вид',
  )
  editor.panel.classList.add('schema-designer')
}

export function renderTree(
  d,
  p,
  owner,
  v,
  design,
  editable,
  variant,
  outer,
  extraOnly = false,
  depth = 0,
) {
  const canvas = div(p, design ? 'canvas' : 'projection')
  const collection = owner.blocks ?? owner.fields
  const reg = d.store.registry
  function paint(host, item) {
    const obj = locate(owner, item.target)
    if (
      !design &&
      item.when &&
      !inherited(directTags(d.model), (id) => d.store.get('tags', id)).has(item.when)
    )
      return
    if (!design && item.missing && (!item.absent || item.absent === 'hide')) return
    if (obj && extraOnly && ['hp', 'max', 'temp'].includes(obj.key)) return
    if (
      !editable &&
      v.hideEmpty &&
      obj &&
      !obj.fields &&
      ([null, '', undefined].includes(obj.value) ||
        (Array.isArray(obj.value) && obj.value.every((x) => x === '')))
    )
      return
    const mode = policy(d, outer, v.policy, item.policy)
    const box = div(host, item.children ? 'group' : obj?.fields || !obj ? 'card' : 'field')
    if (item.weight) {
      box.style.flexGrow = item.weight
      box.style.flexBasis = '0'
      box.style.minWidth = 'min(100%,120px)'
    }
    if (item !== v.root && design) {
      box.tabIndex = 0
      box.dataset.slot = item.id
      box.classList.add('design')
      box.classList.toggle('chosen', d.selection.has(item.id))
      const controls = div(box, 'line tools')
      const handle = btn(
        controls,
        '',
        () => d.toggle(item.id),
        'handle',
        'Переместить или выделить',
      )
      const title = div(
        controls,
        'grow muted',
        item.children
          ? item.label || 'Группа'
          : !obj
            ? 'Область'
            : obj.fields
              ? 'Блок'
              : reg.types.get(obj.type).label,
      )
      title.title = title.textContent
      const trigger = btn(
        controls,
        '⌄',
        (_, a) => itemMenu(d, a, owner, v, item, obj),
        'dots',
        'Действия элемента',
      )
      context(box, (point) => itemMenu(d, trigger, owner, v, item, obj, point))
      if (v.layout === 'spatial')
        bindHandle(handle, canvas, v, item, (next) => d.layout(() => (v.root = next)))
      else handle.hidden = true
      box.onclick = (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.stopPropagation()
          d.toggle(item.id)
        }
      }
    }
    theme(box, item.theme)
    if (item.children) {
      const children = div(box, 'flow ' + (item.arrange === 'grid' ? 'grid' : item.axis))
      if (item.arrange === 'tabs' && !design && item.children.length) {
        const tabs = div(box, 'line wrap')
        box.prepend(tabs)
        d.tabs ??= new Map()
        const visible = item.children.filter(
          (x) =>
            (!x.when ||
              inherited(directTags(d.model), (id) => d.store.get('tags', id)).has(x.when)) &&
            (!x.missing || (x.absent && x.absent !== 'hide')),
        )
        if (!visible.length) {
          box.remove()
          return
        }
        const active = visible.find((x) => x.id === d.tabs.get(item.id)) ?? visible[0]
        if (!d.static)
          for (const [i, x] of visible.entries())
            btn(
              tabs,
              x.label || locate(owner, x.target)?.label || 'Вкладка ' + (i + 1),
              () => {
                d.tabs.set(item.id, x.id)
                d.render()
              },
              active === x ? 'active' : 'small',
            )
        return paint(children, active)
      }
      if (item === v.root && v.layout !== 'spatial') {
        children.className = 'flow ' + v.layout
        const flat = [...walk(item)].filter((x) => !x.children)
        if (v.layout === 'timeline') {
          const date = (c) => {
            const obj = locate(owner, c.target)
            if (!obj) return 'Без даты'
            return roleOf(obj) === 'journal'
              ? 'Игровое время'
              : obj.fields?.find((f) => f.type === 'date')?.value || 'Без даты'
          }
          flat.sort((a, b) => date(a).localeCompare(date(b)))
          let last
          for (const c of flat) {
            if (last !== date(c)) {
              last = date(c)
              div(children, 'eyebrow', last)
            }
            paint(children, c)
          }
        } else for (const c of reg.layouts.get(v.layout).order?.(flat) ?? flat) paint(children, c)
      } else for (const c of item.children) paint(children, c)
      if (!item.children.length && design)
        div(
          children,
          'empty',
          item === v.root
            ? 'Добавьте элемент или покажите существующий'
            : 'Перетащите элемент в группу',
        )
      return
    }
    if (item.dynamic) {
      const placed = new Set([...walk(v.root)].map((x) => x.target))
      if (design) div(box, 'eyebrow', 'Неразмещённые блоки')
      const rest = collection.filter((x) => !placed.has(x.id))
      if (!rest.length && !design) box.remove()
      for (const x of rest)
        renderBlock(d, div(box, 'card'), x, { ...slot(x.id), id: item.id + x.id }, false, mode)
      return
    }
    if (item.nested) {
      const t = d.store.get('templates', item.nested)
      if (!t || depth >= 12) return div(box, 'muted', 'Предел вложенности')
      if (design) div(box, 'eyebrow', t.name)
      theme(box, t.layout.theme)
      return renderTree(
        d,
        box,
        owner,
        project(t, owner),
        false,
        false,
        null,
        mode,
        false,
        depth + 1,
      )
    }
    if (!obj) {
      const def = d.store.get('definitions', item.missing?.key)
      if (design || item.absent !== 'space')
        div(box, 'muted', 'Нет данных · ' + (def?.name ?? 'Поле'))
      else box.style.minHeight = '80px'
      if (def && d.editing && !d.preview && !d.static && item.absent === 'offer')
        btn(box, 'Добавить блок объекту', () =>
          d.edit(() =>
            add(
              owner,
              item.missing.index
                ? resourceInstance(def.schema, item.missing.index, item.input?.label ?? def.name)
                : fork(def.schema),
            ),
          ),
        )
      return
    }
    const renderer = reg.renderers.get(item.renderer)
    box.classList.add(item.renderer)
    if (['integer', 'number', 'boolean'].includes(obj.type)) box.classList.add('numeric')
    if (renderer.preferred) box.style.setProperty('--preferred', renderer.preferred + 'px')
    if (renderer.minimum) box.style.setProperty('--minimum', renderer.minimum + 'px')
    if (renderer.render)
      return renderer.render(box, structuredClone(obj), {
        editable,
        dispatch: (type, args) => {
          ensure(mode !== 'read' && !d.editing, 'Только чтение')
          return d.store.dispatch(type, args)
        },
      })
    if (obj.fields) renderBlock(d, box, obj, item, editable, mode)
    else if (!d.editing) valueInteraction(d, box, obj, item, mode, renderField)
    else renderField(d, box, obj, item, editable)
  }
  if (variant === 'inline' || variant === 'compact') canvas.classList.add(variant)
  paint(canvas, v.root)
}
export function compose(d, p, owner, v) {
  const design = d.editing && !d.preview && d.design
  const editable = d.editing && !d.preview && !design
  const bar = d.footer
  if (owner.fields)
    btn(
      bar,
      '‹ Узел',
      () => {
        d.blockId = null
        d.preview = false
        d.render()
      },
      'small',
    )
  if (d.editing && d.design) {
    if (!d.preview) {
      const scope = div(p, 'design-scope line')
      if (v.shared) userButton(d, scope, v.shared)
      div(scope, 'muted', v.shared ? 'Изменения затронут общий вид' : 'Локальный вид этого объекта')
    }
    const menuButton = btn(
      d.actions,
      '☰',
      (_, a) => visualMenu(d, a, owner, v),
      'bare',
      'Меню конструктора',
    )
    context(d.header.querySelector('.view-choice'), () => visualMenu(d, menuButton, owner, v))
    btn(
      bar,
      d.preview ? 'Вид' : 'Просмотр',
      () => {
        d.preview = !d.preview
        d.render()
      },
      'small',
    )
    if (!d.preview) {
      btn(
        bar,
        '',
        () => {
          d.structure = !d.structure
          d.render()
        },
        'tree-icon ' + (d.structure ? 'active' : ''),
        'Структура',
      )
      if (d.structure) {
        const tree = el(p, 'nav', 'structure')
        const visit = (i, level) => {
          const obj = locate(owner, i.target)
          const link = btn(
            tree,
            i.label || obj?.label || (i.children ? 'Группа' : 'Область'),
            () => {
              const box = [...p.querySelectorAll('[data-slot]')].find(
                (x) => x.dataset.slot === i.id,
              )
              box?.scrollIntoView({ block: 'center' })
              box?.focus({ preventScroll: true })
            },
            'small',
          )
          link.style.marginLeft = level * 10 + 'px'
          context(link, (point) => itemMenu(d, link, owner, v, i, obj, point))
          for (const child of i.children ?? []) visit(child, level + 1)
        }
        for (const child of v.root.children) visit(child, 0)
      }
    }
  }
  if (d.preview && d.editing) {
    btn(
      bar,
      d.schemaSample ? 'К своим данным' : 'По схеме',
      () => {
        d.schemaSample = !d.schemaSample
        d.sample = null
        d.render()
      },
      'small',
    )
  }
  if (owner.blocks && d.preview && d.editing) {
    btn(
      bar,
      d.sample ? 'Вернуть объект' : 'Другой объект…',
      (_, a) => {
        if (d.sample) {
          d.sample = null
          return d.render()
        }
        pickNode(d.store, a, {
          allowed: d.allowed,
          addCategory: null,
          pick: (id) => {
            d.schemaSample = false
            d.sample = id
            d.render()
          },
        })
      },
      'small',
    )
  }
  const content = div(p, 'content')
  theme(content, editable ? 'inherit' : v.theme)
  if (d.preview) {
    select(
      bar,
      [['0', 'По ширине'], ...[180, 240, 320, 480, 768, 1200].map((x) => [x, x + ' px'])],
      d.previewWidth ?? 0,
      (x) => {
        d.previewWidth = +x
        d.render()
      },
      'Ширина предпросмотра',
    )
    if (d.previewWidth) content.style.width = d.previewWidth + 'px'
  }
  const rank = (b) => ({ identification: 0, tags: 1 })[b.kind] ?? 2
  const dataItems = owner.blocks
    ? [...owner.blocks].sort((a, b) => rank(a) - rank(b))
    : owner.fields
  const dataView = editable ? view('Данные', dataItems) : v
  if (editable) for (const i of dataView.root.children) i.id = 'data-' + i.target
  const sample = owner.blocks && d.preview && d.editing && d.store.resolve(d.sample, d.allowed)
  if (sample || (d.preview && d.editing && d.schemaSample)) {
    const transient = sheet(
      v.name,
      owner,
      { ...v, inputs: d.store.get('templates', v.shared)?.schema },
      d.store.registry,
    )
    if (sample) {
      const ctx = Object.create(d, { model: { value: sample }, target: { value: sample.id } })
      div(content, 'eyebrow', 'Пример · ' + nameOf(sample))
      renderTree(ctx, content, sample, project(transient, sample), false, false, null, 'read')
    } else {
      div(content, 'eyebrow', 'Образец по схеме')
      renderSample(d.store, content, transient)
    }
  } else {
    renderTree(d, content, owner, dataView, design, editable)
    if (d.mode === 'viewer' && d.unplaced) {
      const placed = new Set(
        [...content.querySelectorAll('[data-block-id]')].map((x) => x.dataset.blockId),
      )
      const rest = owner.blocks.filter((x) => !placed.has(x.id))
      const section = div(content, 'unplaced')
      el(section, 'h3', '', 'Неразмещённые блоки · ' + rest.length)
      if (!d.readOnlyCard && !d.store.readOnly && !d.player) {
        btn(
          section,
          '＋ Добавить блок',
          () => {
            d.setMode('editor')
            d.footer.querySelector('.add')?.click()
          },
          'small',
        )
        if (rest.length)
          btn(
            section,
            'Разместить в виде…',
            () => {
              d.setMode('design')
              const choose = d.footer.querySelector('.add')
              if (!choose) return
              pickItem(
                d.store,
                choose,
                'block',
                rest.map((x) => ({ id: x.id, name: x.label })),
                {
                  title: 'Разместить блок в виде',
                  pick: (id) => {
                    const visual = d.model.views.find((x) => x.id === d.view)
                    ensure(visual, 'Сначала выберите вид')
                    d.layout(() => visual.root.children.push(slot(id)))
                  },
                },
              )
            },
            'small',
          )
      }
      for (const b of rest)
        renderBlock(
          d,
          div(section, 'card'),
          b,
          { ...slot(b.id), id: 'rest-' + b.id },
          false,
          'read',
        )
      content.prepend(section)
    }
  }
  if (!d.preview && d.editing) {
    if (owner.fields && d.store.get('definitions', owner.defId)) {
      btn(content, 'Изменить общее определение…', (_, a) => editDefinition(d, a, owner.defId))
      if (!design) return
    }

    const tail = d.footer
    btn(
      tail,
      owner.blocks
        ? design
          ? '＋ Добавить в вид'
          : '＋ Добавить блок'
        : design
          ? '＋ Добавить в вид'
          : '＋ Добавить поле',
      (_, a) => addMenu(d, a, owner, v),
      'add',
    )
  }
}
