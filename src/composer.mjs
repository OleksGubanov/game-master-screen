import { avatar, appearance, imageControl } from './identity.mjs'
import { renderResource, resourceForm, configureRole } from './resource-ui.mjs'
import { valueInteraction, records, policy, guardInline } from './interaction.mjs'
import {
  isResource,
  resource,
  collection,
  roleOf,
  single,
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
import { pickItem } from './picker.mjs'
import { linkAt, chip, richText, dropTarget } from './references.mjs'
import { bindHandle } from './gesture.mjs'
const entries = (map) => Array.from(map, ([id, x]) => [id, x.label])
const locate = (owner, id) => (owner.blocks ?? owner.fields).find((x) => x.id === id)
const named = (v) => {
  ensure(v.trim(), 'Введите название')
  return v.trim()
}
const protectedField = (b, f) =>
  (b.kind === 'identification' && ['name', 'aliases', 'summary'].includes(f.key)) ||
  (roleOf(b) === 'journal' && ['date', 'story'].includes(f.key)) ||
  (isResource(b) && ['hp', 'max', 'temp'].includes(f.key))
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
function saveTemplate(d, a, obj) {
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
  menu(a, options)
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
  const options = d.store
    .values('templates')
    .filter(
      (t) =>
        t.kind === 'visualization' &&
        (owner.blocks ? t.level === 'node' : t.level === 'block' && roleOf(owner) === t.role),
    )
  menu(a, [
    [
      'Сделать вид общим…',
      () =>
        ask(a, 'Название общего вида', v.name, (name) => {
          const t = sheet(name, owner, v, d.store.registry)
          t.layout.name = name
          d.layout(() => {
            v.name = name
            share(t, v)
            d.draft.state.extra.push(['templates', t])
          })
        }),
    ],
    [
      'Применить общий вид…',
      () =>
        pickItem(d.store, a, 'visualization', options, {
          title: 'Общие виды',
          empty: 'Сохраните общий вид в редакторе другого узла или блока',
          pick: (id) => {
            const t = d.store.get('templates', id)
            const apply = (optional) =>
              d.edit(() => {
                const next = applySheet(t, owner, optional)
                d.chooseView(owner, next.id)
              })
            menu(a, [
              ['Добавить недостающие обязательные', () => apply(false)],
              ['Добавить и необязательные', () => apply(true)],
            ])
          },
        }),
    ],
    v.shared && ['Отделить от общего вида', () => d.layout(() => detachSheet(v))],
    ['Взаимодействие в Viewer…', () => policyMenu(d, a, v)],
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
          name: c.children ? 'Группа ' + (i + 1) : locate(owner, c.target).label,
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
  if (container)
    return menu(
      a,
      [
        [
          'Переименовать группу…',
          () => ask(a, 'Группа', item.label ?? '', (x) => mutate(() => (item.label = x))),
        ],
        [
          item.axis === 'row' ? 'В столбец' : 'В строку',
          () => mutate(() => (item.axis = item.axis === 'row' ? 'column' : 'row')),
        ],
        themeItem,
        movement,
        ['Разгруппировать', () => mutate(() => ungroup(tree, item.id))],
      ],
      point,
    )
  const blockLevel = !!obj.fields
  const locked = blockLevel ? obj.kind === 'identification' : protectedField(owner, obj)
  const representations = [...d.store.registry.renderers].filter(([, def]) => compatible(def, obj))
  menu(
    a,
    [
      ['Взаимодействие в Viewer…', () => policyMenu(d, a, item)],
      blockLevel &&
        isResource(obj) && ['Настроить счётчик…', () => resourceForm(d, a, obj, false, v)],
      blockLevel &&
        isResource(obj) && ['Создать другой ресурс…', () => resourceForm(d, a, obj, true, v)],
      blockLevel &&
        !isResource(obj) &&
        !locked &&
        roleOf(obj) !== 'journal' && ['Роль блока…', () => configureRole(d, a, obj)],
      blockLevel &&
        !locked && [
          obj.optional ? 'Сделать обязательным' : 'Сделать необязательным',
          () =>
            d.edit(() => {
              obj.optional = !obj.optional
              for (const occurrence of walk(v.root))
                if (occurrence.target === obj.id) occurrence.optional = obj.optional
            }),
        ],
      blockLevel && ['Настроить блок', () => d.configure(obj, item.view)],
      [
        'Переименовать ' + (blockLevel ? 'блок' : 'поле') + '…',
        () => ask(a, 'Название', obj.label, (x) => d.edit(() => (obj.label = x))),
      ],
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
      [
        'Дублировать вид элемента',
        () =>
          mutate(() => {
            const siblings = parent(tree, item.id).children
            siblings.splice(siblings.indexOf(item) + 1, 0, { ...item, id: uid() })
          }),
      ],
      !locked &&
        (!blockLevel || !single(obj)) && [
          'Создать копию данных',
          () =>
            d.edit(() => {
              const copy = fork(obj)
              copy.label += ' · копия'
              if (!blockLevel) copy.key = uid()
              add(owner, copy, v)
            }),
        ],
      blockLevel &&
        obj.kind !== 'identification' && [
          'Сохранить блок как шаблон…',
          () => saveTemplate(d, a, obj),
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
      !locked && [
        'Удалить данные',
        () => {
          if (confirm('Удалить «' + obj.label + '» из всех представлений?'))
            d.edit(() => remove(owner, obj))
        },
        'danger',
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
                const n = node(label.trim(), d.model.category)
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
      () =>
        (f.value = reg.parse
          ? reg.parse(control.value)
          : f.type === 'boolean'
            ? control.checked
            : ['integer', 'number'].includes(f.type)
              ? control.valueAsNumber
              : control.value),
      'data',
      control,
    )
}
function renderBlock(d, p, b, item, editable, outer) {
  const visual = b.views.find((v) => v.id === item.view) ?? b.views[0]
  theme(p, item.theme === 'inherit' ? visual.theme : item.theme)
  p.dataset.occurrence = item.id
  const head = div(p, 'line blockname')
  el(head, 'h3', 'grow', b.label)
  const mode = policy(d, outer, visual.policy, item.policy)
  if (b.kind === 'identification') head.prepend(avatar(null, appearance(d.model)))
  if (b.kind === 'collection') return records(d, p, b, item, editable, mode, renderField)
  if (isResource(b) && item.renderer !== 'inspector') {
    renderResource(d, p, b, item, mode)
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
function renderTree(d, p, owner, v, design, editable, variant, outer, extraOnly = false) {
  const canvas = div(p, design ? 'canvas' : 'projection')
  const collection = owner.blocks ?? owner.fields
  const reg = d.store.registry
  function paint(host, item) {
    const obj = locate(owner, item.target)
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
    const box = div(host, item.children ? 'group' : obj.fields ? 'card' : 'field')
    if (item !== v.root && design) {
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
          : obj.fields
            ? 'Блок'
            : reg.types.get(obj.type).label,
      )
      title.title = title.textContent
      const trigger = btn(
        controls,
        '•••',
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
      const children = div(box, 'flow ' + item.axis)
      if (item === v.root && v.layout !== 'spatial') {
        children.className = 'flow ' + v.layout
        const flat = [...walk(item)].filter((x) => x.target)
        if (v.layout === 'timeline') {
          const date = (c) => {
            const obj = locate(owner, c.target)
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
  const editable = d.editing && !d.preview
  const bar = div(p, 'line wrap composer')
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
  const title =
    owner.views.length === 1
      ? el(bar, 'strong', '', v.name)
      : select(
          bar,
          owner.views.map((x) => [x.id, x.name]),
          v.id,
          (id) => {
            if (!guardInline(d)) {
              d.render()
              return
            }
            d.chooseView(owner, id)
            d.render()
          },
          'Представление',
        )
  title.classList.add('grow')
  if (v.shared) div(bar, 'muted', 'Общий вид')
  if (d.editing) {
    const modes = div(bar, 'segment')
    for (const [key, label] of [
      ['edit', 'Данные'],
      ['design', 'Схема'],
      ['preview', 'Просмотр'],
    ]) {
      btn(
        modes,
        label,
        () => {
          d.preview = key === 'preview'
          if (!d.preview) d.design = key === 'design'
          d.render()
        },
        (d.preview ? 'preview' : d.design ? 'design' : 'edit') === key ? 'active' : '',
      )
    }
    if (!d.preview) {
      const b = btn(bar, '•••', (_, a) => visualMenu(d, a, owner, v), 'dots', 'Меню конструктора')
      context(bar, () => visualMenu(d, b, owner, v))
    }
  }
  const content = div(p, 'content')
  theme(content, v.theme)
  if (design && v.layout !== 'spatial')
    div(
      content,
      'muted',
      'Для пространственного размещения выберите «Композиция» в меню вида коллекции.',
    )
  renderTree(d, content, owner, v, design, editable)
  if (editable) {
    const tail = div(content, 'line wrap tail')
    btn(
      tail,
      owner.blocks ? '＋ Добавить блок' : '＋ Добавить поле',
      (_, a) => addMenu(d, a, owner, v),
      'add',
    )
    if (owner.blocks) btn(tail, '＋ Событие', () => d.edit(() => appendEvent(owner, v)), 'small')
    if (owner.blocks)
      for (const kind of ['motive']) {
        const t = d.store.values('templates').find((t) => t.native && t.schema.kind === kind)
        if (t) btn(tail, '＋ ' + t.name, () => d.edit(() => add(owner, instantiate(t), v)), 'small')
      }
  }
}
