// Read only the timetable headings and the three Hubberts Bridge timing rows
// in Network Rail's YA05 and YH18 workbooks. Runs in a worker without a DOM.
const MB = 1024 * 1024;
const decoder = new TextDecoder('utf-8', {fatal:true});
function check(ok, detail='layout') {
  if (!ok) throw new Error('Unrecognised working timetable ' + detail);
}

// XLSX is a ZIP in its own right. Read specific XML parts, never extract paths
// to disk or follow links outside this archive. Bound actual inflated bytes too.
function workbook(bytes) {
  check(bytes instanceof Uint8Array && bytes.length >= 22 && bytes.length <= 8*MB, 'file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = n => view.getUint16(n,true);
  const u32 = n => view.getUint32(n,true);
  let end = bytes.length-22;
  while (end >= 0 && u32(end) !== 0x06054b50 && end > bytes.length-65557) end--;
  check(end >= 0 && u32(end) === 0x06054b50 && end+22+u16(end+20) === bytes.length,'archive');
  const count = u16(end+10);
  let cursor = u32(end+16);
  check(count <= 256 && cursor+u32(end+12) === end,'directory');
  const parts = new Map();
  for (let i=0; i<count; i++) {
    check(cursor+46<=end && u32(cursor)===0x02014b50,'entry');
    const start=cursor+46, finish=start+u16(cursor+28);
    const name=decoder.decode(bytes.subarray(start,finish));
    check(!parts.has(name),'duplicate entry');
    parts.set(name,cursor);
    cursor=finish+u16(cursor+30)+u16(cursor+32);
  }
  check(cursor===end,'index');
  let remaining=48*MB;
  return async function xml(name) {
    const p=parts.get(name);
    check(p!==undefined,'missing '+name);
    const method=u16(p+10), packed=u32(p+20), size=u32(p+24), header=u32(p+42);
    check((method===0||method===8) && !(u16(p+8)&1) && size<=8*MB && size<=remaining,'compression');
    check(header+30<=end && u32(header)===0x04034b50 && u16(header+8)===method,'header');
    const offset=header+30+u16(header+26)+u16(header+28);
    check(offset+packed<=u32(end+16),'size');
    remaining-=size;
    const payload=bytes.subarray(offset,offset+packed);
    if (!method) {
      check(payload.length===size,'size');
      return decoder.decode(payload);
    }
    const stream=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader(), out=new Uint8Array(size);
    let written=0;
    try {
      for (;;) {
        const {value,done}=await reader.read();
        if (done) break;
        check(written+value.length<=size,'expansion');
        out.set(value,written);
        written+=value.length;
      }
    } finally { await reader.cancel().catch(()=>{}); }
    check(written===size,'truncated file');
    return decoder.decode(out);
  };
}

function strings(xml) {
  const entities={amp:'&',gt:'>',lt:'<',quot:'"',apos:"'"};
  return Array.from(xml.matchAll(/<(?:x:)?si\b[^>]*>([\s\S]*?)<\/(?:x:)?si>/g), ([,item]) =>
    item.replace(/<[^>]*>/g,'').replace(/\r\n?/g,'\n')
      .replace(/&(amp|gt|lt|quot|apos|#\d+|#x[\da-fA-F]+);/g, (_,key)=>
        entities[key] ?? String.fromCodePoint(key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1))))
      .trim());
}

function minutes(s) {
  if (!s || s==='..') return null;
  const parts = /^(\d\d)[^\d]?(\d\d)(½?)$/.exec(s);
  check(parts && +parts[1]<24 && +parts[2]<60, 'time');
  return +parts[1]*60 + +parts[2] + (parts[3]?0.5:0);
}
function iso(value) {
  check(/^\d\d\/\d\d\/\d{4}$/.test(value),'dates');
  return value.split('/').reverse().join('-');
}

function extract(sheet,shared,direction) {
  const headers=new Map(), times=new Map();
  let found=false;
  for (const [row] of sheet.matchAll(/<(?:x:)?row\b[^>]*>[\s\S]*?<\/(?:x:)?row>/g)) {
    const cells=row.matchAll(/<(?:x:)?c\b[^>]*\br="([A-Z]+)\d+"[^>]*>\s*<(?:x:)?v>(\d+)<\/(?:x:)?v>/g);
    const first=cells.next().value;
    if(!first || first[1]!=='A') continue;
    const point=shared[first[2]];
    if(!found && point && point!=='HUBBERTS BRIDGE') continue;
    if(point==='HUBBERTS BRIDGE') found=true;
    const second=cells.next().value;
    if(!second || second[1]!=='B')continue;
    const label=shared[second[2]];
    if (!found && !['TID','UID','Operator','Origin','Destination','Dates of Operation','Running Days'].includes(label)) continue;
    const values = new Map();
    for (const [,column,index] of cells) values.set(column,shared[index]);
    (found?times:headers).set(label,values);
    if(found && label==='pass') break;
  }
  check(headers.size===7 && ['arr','dep','pass'].every(k=>times.has(k)),'station rows');
  const rows=[];
  for(const [col,id] of headers.get('TID')) {
    const arrival=minutes(times.get('arr').get(col));
    const departure=minutes(times.get('dep').get(col));
    const pass=minutes(times.get('pass').get(col));
    const at=arrival??pass??departure;
    if(at==null)continue;
    const value=label=>headers.get(label).get(col);
    const [first,last]=value('Dates of Operation').split(' to ').map(iso);
    const uid=value('UID'), operator=value('Operator'), days=value('Running Days');
    const origin=value('Origin'), destination=value('Destination');
    check(/^[0-9][A-Z0-9]{3}$/.test(id) && /^[A-Z0-9]{6}$/.test(uid) &&
      /^[A-Z0-9]{2}$/.test(operator) && /^[A-Za-z]+$/.test(days) && first<=last &&
      origin && destination && !/[<>]/.test(origin+destination), 'service');
    rows.push({id,uid,operator,origin,destination,days,first,last,direction,at,
      depart:departure??pass??arrival,stops:arrival!=null||departure!=null});
  }
  return rows;
}

async function section(bytes) {
  const xml=workbook(bytes);
  const shared=strings(await xml('xl/sharedStrings.xml'));
  const relations=await xml('xl/_rels/workbook.xml.rels');
  const paths=new Map();
  for(const [rel] of relations.matchAll(/<Relationship\b[^>]*>/g)) {
    const file=rel.match(/Target="(?:\/xl\/)?(worksheets\/sheet\d+\.xml)"/)?.[1];
    if(file) paths.set(rel.match(/Id="([^"]+)"/)?.[1],'xl/'+file);
  }
  const book=await xml('xl/workbook.xml');
  const sheets=[...book.matchAll(/<(?:x:)?sheet\b[^>]*>/g)];
  check(sheets.length===6,'sheets');
  const rows=[];
  for(const [sheet] of sheets) {
    const path=paths.get(sheet.match(/r:id="([^"]+)"/)?.[1]);
    const way=sheet.match(/name="[^"]* (Forward|Reverse)"/)?.[1];
    check(path && way,'direction');
    rows.push(...extract(await xml(path),shared,way==='Forward'?'E':'W'));
  }
  check(rows.length,'section');
  return rows;
}

export async function parseWtt(yaBytes,yhBytes) {
  return [...await section(yaBytes), ...await section(yhBytes)];
}
