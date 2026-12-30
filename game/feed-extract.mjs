// A direct cross-origin download and a user-selected file feed the same
// parser. A local import performs no network requests, including discovery.
const nr='https://www.networkrail.co.uk';
const list=nr+'/industry-and-commercial/the-timetable/working-timetable/';
const bods=id=>'https://data.bus-data.dft.gov.uk/timetable/dataset/'+id+'/download/';
export const feedDownloads=Object.freeze({
  rail:nr+'/wp-content/uploads/2025/02/WTT-December-2026-June-2027.zip',
  '36':bods(6914), B5X:bods(24771), M3:bods(25911)
});
export async function extractFeed(key, fetchFn=fetch, file=null) {
  const mb=1024*1024;
  const decode=new TextDecoder('utf-8',{fatal:true});
  const fallback=feedDownloads.rail;
  const rail=key==='rail';
  if(!Object.hasOwn(feedDownloads,key))throw new Error('Unknown timetable');
  function check(ok,what='archive') {
    if (!ok) throw new Error('Invalid ' + key + ' timetable ' + what);
  }

  // Enforce the cap on bytes read even if the upstream streams its response.
  // Never buffer a full WTT archive if a server ignores the Range header.
  async function get(url,limit,range) {
    if(file){
      const total=file.size;
      check(Number.isSafeInteger(total) && total>0 && total<=512*mb && (range || total<=limit),'file size');
      const [first,last]=(range||'').split('-');
      const start=first ? Number(first) : Math.max(0,total-limit);
      const end=first ? Number(last)+1 : total;
      check(start>=0 && end<=total && end>start && end-start<=limit,'file range');
      const bytes=new Uint8Array(await file.slice(start,end).arrayBuffer());
      check(bytes.length===end-start,'incomplete file');
      return {bytes,total,stamp:'local'};
    }
    // Do not forward cookies, the game URL, or any input from the file picker.
    const headers=range ? {Range:'bytes='+range} : {};
    const res=await fetchFn(url,{headers,redirect:'error',mode:'cors',credentials:'omit',
      referrerPolicy:'no-referrer',cache:'no-cache'});
    const length=Number(res.headers.get('content-length'));
    if (res.status!==(range?206:200) || !res.body || length>limit) {
      await res.body?.cancel().catch(()=>{});
      throw new Error(key+' timetable download failed (HTTP '+res.status+')');
    }
    const buffer=new Uint8Array(length>0&&!res.headers.get('content-encoding')?length:limit);
    const reader=res.body.getReader();
    let used=0;
    try {
      for (;;) {
        const {value,done}=await reader.read();
        if (done) break;
        check(used+value.length<=buffer.length,'file size');
        buffer.set(value,used);
        used+=value.length;
      }
    } finally { await reader.cancel().catch(()=>{}); }
    const bytes=buffer.subarray(0,used);
    const stamp=res.headers.get('last-modified') || res.headers.get('date') || new Date().toISOString();
    if (!range) return {bytes,stamp,total:used};
    const match=/^bytes (\d+)-(\d+)\/(\d+)$/i.exec(res.headers.get('content-range')||'');
    check(match && +match[2]-Number(match[1])+1===used && +match[2]<+match[3],'range');
    const total=Number(match[3]);
    check(total<=512*mb && (range.startsWith('-')
      ? +match[2]===total-1 && used===Math.min(limit,total)
      : range===match[1]+'-'+match[2]),'range bounds');
    return {bytes,stamp,total};
  }

  async function latest() {
    try {
      const page=decode.decode((await get(list,3*mb)).bytes);
      let newest=-1, chosen=fallback;
      for(const [,link] of page.matchAll(/\bhref\s*=\s*["']([^"'<>]+\.zip)["']/gi)) {
        const url=new URL(link,list);
        if(url.origin!==nr || url.username || url.password || url.search || url.hash ||
           !/^\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w.-]+\.zip$/i.test(url.pathname))continue;
        const file=url.pathname.split('/').pop();
        if(!/\bWTT\b|working[-.]timetable/i.test(file))continue;
        const start=/(May|June?|December|Dec)[-.](20\d{2})/i.exec(file);
        if (!start) continue;
        const rank=Number(start[2])*12+({m:5,j:6,d:12})[start[1][0].toLowerCase()];
        if(rank>newest){newest=rank;chosen=url.href;}
      }
      return chosen;
    } catch { return fallback; }
  }

  const source = file ? 'local' : rail ? await latest() : feedDownloads[key];
  // The M3 archive contains two stop timetables. Also permit an extracted
  // XML when the operator supplies a single current file.
  const singleM3=file && key==='M3' && file.size<=5*mb &&
    !new TextDecoder().decode(await file.slice(0,2).arrayBuffer()).startsWith('PK');
  if(!rail && (key!=='M3' || singleM3)) {
    const {bytes,stamp}=await get(source,5*mb);
    const xml=decode.decode(bytes);
    check(/<TransXChange\b/.test(xml.slice(0,4096)) && xml.slice(-256).includes('</TransXChange>'),'XML');
    return {source,stamp,xml};
  }

  const tailSize=256*1024;
  const {bytes,stamp,total}=rail || file ? await get(source,tailSize,'-'+tailSize) : await get(source,36*mb);
  const tailStart=total-bytes.length;
  function view(data) {
    const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
    return {u16:i=>v.getUint16(i,true),u32:i=>v.getUint32(i,true)};
  }
  const {u16,u32}=view(bytes);
  let end=bytes.length-22;
  while(end>=0 && u32(end)!==0x06054b50 && end>bytes.length-65557)end--;
  check(end>=0 && u32(end)===0x06054b50 && end+22+u16(end+20)===bytes.length);
  const count=u16(end+10), central=u32(end+16), cdSize=u32(end+12);
  check(count>0 && count<=8192 && cdSize<=2*mb && central+cdSize===tailStart+end,'directory');

  async function slice(start,length) {
    check(start>=0 && length>0 && start+length<=total,'bounds');
    if(start>=tailStart) return bytes.subarray(start-tailStart,start-tailStart+length);
    const part=await get(source,length,start+'-'+(start+length-1));
    check(part.total===total && part.bytes.length===length,'version');
    return part.bytes;
  }

  const directory=await slice(central,cdSize);
  const index=view(directory);
  const entries=[];
  let p=0, expanded=0, packed=0;
  for(let i=0;i<count;i++) {
    check(p+46<=cdSize && index.u32(p)===0x02014b50,'entry');
    const nameLength=index.u16(p+28);
    const next=p+46+nameLength+index.u16(p+30)+index.u16(p+32);
    check(next<=cdSize && nameLength<=2048,'name');
    const name=decode.decode(directory.subarray(p+46,p+46+nameLength));
    const wanted=rail ? /^(?:YA\/YA05\/YA05|YH\/YH18\/YH18)[^/]+\.xlsx$/i
                      : /^PF0007038-315_[a-z0-9_-]+_M3\.xml$/i;
    if(wanted.test(name)){
      const method=index.u16(p+10), length=index.u32(p+20), size=index.u32(p+24), start=index.u32(p+42);
      packed+=length;
      expanded+=size;
      check((method===0||method===8) && !(index.u16(p+8)&1) && length && size &&
        (method!==0||length===size) && size<=8*mb && expanded<=24*mb && packed<=5*mb &&
        start+30+nameLength+length<=central && entries.length<12,'payload');
      entries.push({name,nameLength,method,length,size,start});
    }
    p=next;
  }
  check(p===cdSize && entries.length,'contents');
  entries.sort((a,b)=>a.name.localeCompare(b.name));
  if(rail)check(entries.length===2 && /^YA\//i.test(entries[0].name) && /^YH\//i.test(entries[1].name),'sections');

  async function read({name,nameLength,method,length,size,start}) {
    // Include enough room for any standard local extra field. ZIPs with
    // data descriptors store the reliable sizes in the central directory.
    const local=await slice(start,Math.min(central-start,30+nameLength+65535+length));
    const header=view(local);
    check(header.u32(0)===0x04034b50 && header.u16(8)===method && header.u16(26)===nameLength &&
      decode.decode(local.subarray(30,30+nameLength))===name,'header');
    const offset=30+nameLength+header.u16(28);
    check(offset+length<=local.length,'data');
    return {name,method,data:local.subarray(offset,offset+length),size};
  }
  return {source,stamp,files:await Promise.all(entries.map(read))};
}
