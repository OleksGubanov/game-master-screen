import {readZip,ImportError} from './archive'
export async function extract(file:File,budget:number,project=false){
 if(typeof Worker==='undefined')return readZip(new Uint8Array(await file.arrayBuffer()),budget,project)
 const url=URL.createObjectURL(new Blob([__ZIP_WORKER__],{type:'text/javascript'}))
 const worker=new Worker(url)
 try{
  return await new Promise<ReturnType<typeof readZip>>((resolve,reject)=>{
   worker.onmessage=({data})=>data.error?reject(new ImportError(data.error)):resolve(data)
   worker.onerror=()=>reject(new ImportError('Не удалось распаковать ZIP'))
   worker.postMessage({file,budget,project})
  })
 }finally{worker.terminate();URL.revokeObjectURL(url)}
}
