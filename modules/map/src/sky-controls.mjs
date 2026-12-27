import { Pane } from 'tweakpane'
import { el, hint, action, row } from './ui.mjs'

export function skyControls(d, p, light) {
  const hour = light.clock ? d.w.hour : light.hour
  const active = d.skyBody || (hour > 6 && hour < 18 ? 'sun' : 'moon')
  const tabs = row(p, 'mw-sky-tabs')
  for (const [key, label] of [
    ['sun', 'Солнце'],
    ['moon', 'Луна'],
  ]) {
    action(
      tabs,
      label,
      null,
      () => {
        d.skyBody = key
        d.refresh(false)
      },
      key === active ? 'on' : '',
    )
  }
  const body = light[active],
    rad = Math.PI / 180,
    length = (90 - body.alt) / 180
  const values = {
    position: { x: length * Math.cos(rad * body.angle), y: length * Math.sin(rad * body.angle) },
    hour: light.hour,
    ambient: light.ambient,
    cloud: light.cloud,
  }
  const box = el(p, 'div', 'mw-sky')
  const pane = new Pane({ container: box })
  d.skyPane = pane
  const readout = el(p, 'output', 'mw-sky-readout')
  function degrees(value) {
    readout.textContent =
      'Азимут ' + Math.round(value.angle) + '° · Высота ' + Math.round(value.alt) + '°'
  }
  degrees(body)
  const pad = pane.addBinding(values, 'position', {
    label: 'Направление',
    picker: 'inline',
    expanded: true,
    min: -1,
    max: 1,
    step: 0.001,
  })
  pad.on('change', ({ value, last }) => {
    const length = Math.hypot(value.x, value.y)
    const angle = length ? (Math.atan2(value.y, value.x) / rad + 360) % 360 : body.angle
    const next = { angle, alt: 90 - 180 * Math.min(1, length) }
    degrees(next)
    d.adjustLight({ [active]: next }, last)
  })
  for (const [key, label, max] of [
    ['hour', 'Час в зоне', 24],
    ['ambient', 'Рассеянный', 2],
    ['cloud', 'Облачность', 1],
  ]) {
    if (key === 'hour' && light.clock) continue
    pane
      .addBinding(values, key, { label, min: 0, max, step: key === 'hour' ? 0.1 : 0.01 })
      .on('change', ({ value, last }) => {
        d.adjustLight({ [key]: value }, last)
      })
  }
  hint(
    p,
    'Тяните точку в направлении светила. В центре зенит, на половине радиуса горизонт. Солнце освещает карту с 6 до 18 часов.',
  )
}
