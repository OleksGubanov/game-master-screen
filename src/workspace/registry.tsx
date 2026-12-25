import {FileText,Network,FolderTree,Images,Map as MapIcon,SlidersHorizontal,TableProperties,PanelsTopLeft,AudioLines,MonitorPlay,LayoutGrid,History,NotebookPen,SquareDashed,PanelsTopLeft as ContainerIcon,Layers,Route,Boxes} from 'lucide-react'
import {Sheet,Deck} from '../composition/Builder'
import {MapEditor,CardEditor} from '../canvas'
import {NoteEditor,TreeEditor,GraphEditor,LibraryEditor} from '../explore'
import {Inspector} from '../ui/properties'
import {Timeline,Session} from '../ui/time'
import {Broadcast} from '../ui/broadcast'
import {Mixer} from '../ui/sound'
import {clock} from './Clock'
import {part} from './bridge'
import {Blank,Container} from './Host'
import {available,register,normalState,sizing,type Descriptor} from './contract'

const world='Мир',materials='Материалы',play='Проведение',time='Время',desk='Рабочая среда'
function define(id:string,name:string,category:string,icon:Descriptor['icon'],component:Descriptor['component'],description:string,
 config:Partial<Descriptor>={}):Descriptor{
 return {id,name,category,icon,component,description,levels:['root','nested'],scopes:['desk'],contexts:['selection','fixed'],
  commands:[],size:sizing(),visibility:'master',state:normalState,...config}
}
const shell:Partial<Descriptor>={scopes:['desk','composition','map'],contexts:['none']}
const inner:Partial<Descriptor>={levels:['nested'],contexts:['owner'],scopes:['map'],size:sizing('preferred',238,224)}
const composition:Partial<Descriptor>={commands:['keep-open'],contexts:['selection','template','fixed','zone'],size:sizing('content',460,300)}
export const registry=register([
 define('tree','Дерево',world,FolderTree,TreeEditor,'Папки и объекты мира',{size:sizing('preferred',250,320)}),
 define('graph','Паутина',world,Network,GraphEditor,'Связи между объектами',{size:sizing('proportional',540,460)}),
 define('map','Карта',world,MapIcon,MapEditor,'Зоны, участники, переходы и туман',{contexts:['zone','fixed'],commands:['document','fit','layers'],size:sizing('proportional',630,420,['icons','scroll'])}),
 define('inspector','Свойства',world,SlidersHorizontal,Inspector,'Поля, состояние и адрес выбранного объекта',{commands:['side'],size:sizing('preferred',305,360)}),
 define('note','Полотно',materials,FileText,NoteEditor,'Текст, ссылки и заметки мастера',{commands:['document']}),
 define('library','Библиотека',materials,Images,LibraryEditor,'Поиск и коллекции ресурсов',{commands:['filter','import']}),
 define('sheet','Лист',materials,TableProperties,Sheet,'Соберите представление сущности из блоков',composition),
 define('card','Карточки',materials,PanelsTopLeft,CardEditor,'Материалы для общей и личной выдачи',{commands:['document','export']}),
 define('deck','Пульт',play,LayoutGrid,Deck,'Блоки управления и вложенные панели',composition),
 define('audio','Микшер',play,AudioLines,Mixer,'Плейлисты, громкость и маршруты звука',{commands:['play','stop']}),
 define('show','Демонстрация',play,MonitorPlay,Broadcast,'Подготовка, запас и подтверждённый кадр',{commands:['side','blackout'],visibility:'projection-control'}),
 define('session','Сессионник',play,NotebookPen,Session,'Хроника и события встречи'),
 define('history','Хронология',time,History,Timeline,'Линии истории и слепки состояния'),
 clock,
 define('blank','Пустая рамка',desk,SquareDashed,Blank,'Разделите область и назначьте содержимое позже',shell),
 define('container','Контейнер',desk,ContainerIcon,Container,'Вложенная область с собственными вкладками и границами',shell),
 define('blocks','Набор блоков','Композиция',Boxes,part('blocks'),'Выберите блоки текущего листа или Пульта',{...inner,scopes:['composition'],commands:['configure'],size:sizing('content',330,220)}),
 define('stage','Поле','На карте',MapIcon,part('stage'),'Камера, инструменты и фишки',{...inner,size:sizing('proportional',530,380)}),
 define('objects','Объекты','На карте',Route,part('objects'),'Выделение, фигуры, группы и проходы',inner),
 define('layers','Слои','На карте',Layers,part('layers'),'Видимость, порядок и блокировки слоёв',inner),
 define('zone','Зона','На карте',MapIcon,part('zone'),'Фон, сетка и публичный доступ',inner)
])
export const topLevel=available(registry,'desk',2)
