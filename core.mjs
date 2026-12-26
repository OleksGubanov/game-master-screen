export const id=()=>globalThis.crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function store(){return {nodes:[],templates:[],domains:[]}}
export function node(s,name){const n={id:id(),name,blocks:[]};s.nodes.push(n);return n}
export function domain(s,name){const d={id:id(),name,values:[]};s.domains.push(d);return d}
export function term(d,label){label=label.trim();if(!label)throw Error('Empty term');let v=d.values.find(v=>v.label===label);if(!v){v={id:id(),label};d.values.push(v)}return v}
export function template(s,name,fields){const t={id:id(),name,fields:fields.map(f=>({...f,id:id()}))};s.templates.push(t);return t}
export function block(n,t){const time=now();const b={id:id(),templateId:t.id,group:'',createdAt:time,updatedAt:time,values:{}};n.blocks.push(b);return b}
export function set(s,b,f,v){if(f.type==='integer'&&(!Number.isSafeInteger(v)))throw Error('Integer required');if(f.type==='boolean'&&typeof v!=='boolean')throw Error('Boolean required');if(f.type==='term'&&!s.domains.find(d=>d.id===f.domainId)?.values.some(x=>x.id===v))throw Error('Wrong domain');if(f.type==='node'&&!s.nodes.some(n=>n.id===v))throw Error('Unknown node');b.values[f.id]=v;b.updatedAt=now()}
export function seed(){const s=store(),d=domain(s,'Класс');term(d,'Paladin');term(d,'Rogue');const t=template(s,'Личность',[{name:'Класс',type:'term',domainId:d.id},{name:'Биография',type:'text'}]);const a=template(s,'Характеристики D&D',['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'].map(name=>({name,type:'integer'})));const e=template(s,'Событие и мировоззрение',[{name:'Игровая дата',type:'text'},{name:'Событие',type:'text'},{name:'Изменение отношения',type:'text'},{name:'Связанный узел',type:'node'}]);const n=node(s,'Паладин'),h=node(s,'Следопыт — Вересковый мёд');let b=block(n,t);set(s,b,t.fields[0],d.values[0].id);b=block(n,a);a.fields.forEach(f=>set(s,b,f,10));block(h,t);b=block(h,e);b.group='Хронология';return s}
