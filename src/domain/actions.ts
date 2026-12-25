// Only symbolic IDs are stored. No executable code or raw IPC calls in a layout.
export const actions={
  create:['Создать объект','Ctrl+N'],save:['Сохранить мир','Ctrl+S'],files:['Мои миры','Ctrl+O'],
  undo:['Отменить действие мира','Ctrl+Z'],redo:['Повторить действие мира','Ctrl+Y'],
  editors:['Новый редактор',''],hide:['Погасить экран','F10'],settings:['Настройки',''],
  sheet:['Открыть лист цели',''],inspect:['Свойства цели',''],audio:['Открыть микшер',''],
  session:['Вести встречу',''],history:['История мира',''],show:['Управлять экраном',''],
  library:['Найти материал',''],map:['Открыть карту',''],note:['Открыть Полотно','']
} as const
export type Action=keyof typeof actions
export const actionIDs=Object.keys(actions) as Action[]
