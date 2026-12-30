import {extractFeed} from './feed-extract.mjs';
import {parseWtt} from './parse-wtt.mjs';
import {parseBus} from './parse-bus.mjs';
async function unpack({size,data,method}){
  if(!(size>0 && size<=8388608) || ![0,8].includes(method))throw Error('Unexpected file');
  const bytes=data;
  if(method===0 && bytes.length===size)return bytes;
  if(method!==8)throw Error('Stored size mismatch');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const out=new Uint8Array(size),reader=stream.getReader();
  let offset=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      out.set(value,offset);
      offset+=value.length;
    }
  }finally{await reader.cancel().catch(()=>{});}
  if(offset!==size)throw Error('Incomplete data');
  return out;
}
export async function decodeFeed(key,body){
  const {xml,files,stamp,time}=body;
  const parts=xml?[]:await Promise.all(files.map(unpack));
  const rows=key==='rail'?await parseWtt(...parts):
    (xml?[xml]:parts.map(b=>new TextDecoder().decode(b))).flatMap(parseBus).filter(p=>p.route===key);
  return {rows,time,stamp};
}
export async function readFeed(key,file=null){
  const result=await decodeFeed(key,await extractFeed(key,fetch,file));
  return {...result,time:Date.now(),local:!!file};
}
if(typeof self!=='undefined' && !('document'in self))self.onmessage=async({data:{key,file}})=>{
  try{
    self.postMessage({key,data:await readFeed(key,file)});
  }catch{self.postMessage({key,error:true});}
};
