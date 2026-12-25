export type FileInfo={key:string;mime:string;name:string;size:number}
export type ProjectInfo={id:string;name:string;modified:number;revision:number}
export type Loaded={info:ProjectInfo;data:unknown}
export type DisplayInfo={id:string;label:string;primary:boolean}
export type Output={png?:string;state:'black'|'offline'|'loading'|'confirmed';seq:number;display?:string}
export interface Host{
 list():Promise<ProjectInfo[]>
 create(name:string,data:unknown):Promise<Loaded>
 load(id:string):Promise<Loaded>
 save(id:string,revision:number,data:unknown):Promise<number>
 put(id:string,name:string,bytes:Uint8Array):Promise<FileInfo>
 media(id:string,key:string):string
 exportProject(id:string):Promise<boolean>
 importProject():Promise<Loaded|null>
 backup(id:string):Promise<string>
 restore(id:string):Promise<Loaded|null>
 exportFile(id:string,key:string,name:string):Promise<boolean>
 savePNG(png:string,name:string,copy:boolean):Promise<boolean>
 displays():Promise<DisplayInfo[]>
 connect(display:string,fullscreen:boolean):Promise<void>
 show(png:string):Promise<number>
 hide():Promise<void>
 onOutput(listener:(state:Output)=>void):()=>void
 onClose(listener:()=>void):()=>void
 allowClose():void
}
declare global {interface Window{host:Host}}
