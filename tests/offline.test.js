import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import vm from 'node:vm'
const read=name=>readFile(new URL('../'+name,import.meta.url))
test('Worker caches every module, icon and page under a subpath, survives simulated offline fetch',async()=>{
  const scope='https://example.test/FairwayLab/',handlers={},cache=new Map(),deleted=[]
  const keys=['other-app','fairwaylab-'+scope+'-old']
  const context={
    self:{registration:{scope},clients:{claim(){}},addEventListener:(name,fn)=>{handlers[name]=fn}},
    Request:class{constructor(path){this.url=new URL(path,scope).href}}, URL,
    fetch(){throw Error('Network disabled')},
    caches:{keys:()=>keys,delete:k=>deleted.push(k),open:async()=>({
      addAll:requests=>Promise.all(requests.map(async({url})=>cache.set(url,await read(url.slice(scope.length)||'index.html')))),
      match:({url})=>cache.get(url)
    })}
  }
  vm.runInNewContext((await read('sw.js')).toString(),context)
  let done
  for(const event of ['install','activate']){
    handlers[event]({waitUntil:r=>{done=r}})
    await done
  }
  assert.deepEqual(deleted,[keys[1]])
  const manifest=JSON.parse(await read('manifest.webmanifest'))
  assert.equal(manifest.name,'FairwayLab')
  assert.equal(manifest.short_name,'FairwayLab')
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.lang,'en')
  assert.equal(manifest.scope,'./')
  const modules=await readdir(new URL('../src',import.meta.url))
  for(const name of [manifest.start_url,'index.html','style.css','manifest.webmanifest',...modules.map(n=>'src/'+n),...manifest.icons.map(i=>i.src)]){
    handlers.fetch({request:{method:'GET',url:new URL(name,scope).href},respondWith:promise=>{done=promise}})
    assert.ok((await done).length>0,name)
  }
})
