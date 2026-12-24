import {readZip,ImportError} from './archive'
self.onmessage=async({data:{file,budget,project}})=>{
 try{
  const result=readZip(new Uint8Array(await file.arrayBuffer()),budget,project)
  self.postMessage(result,{transfer:[...new Set(Object.values(result.result).map(a=>a.buffer as ArrayBuffer))]})
 }catch(error){self.postMessage({error:error instanceof ImportError?error.message:'Повреждённый ZIP'})}
}
