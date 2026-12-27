import {Director,Sources,decode,raster} from '../src/index.mjs'
import {browserHost} from '../../../desktop/browser.mjs'
import img from './DT82.jpg'
import './style.css'
const sources=new Sources()
const host=window.presentationHost||browserHost()
const d=new Director(host,sources,()=>document.querySelector('footer').textContent=d.status)
decode(img).then(image=>{
 sources.add('a',{type:'image',granted:true,read:()=>raster(image)})
 for(const [text,run] of [['Connect',()=>host.connect('test')],['Show',()=>d.publish({background:'#010101',layers:[{id:'a',x:0,y:0,scale:100,visible:true}]})],['Black',()=>d.curtain()]]){
 const b=document.createElement('button');b.textContent=text;b.onclick=run;document.querySelector('header').append(b)
 }
})
