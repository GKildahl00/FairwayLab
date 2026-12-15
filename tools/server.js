// Localhost only. Serves the PWA under the same prefix as project Pages.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const types={html:'text/html',css:'text/css',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png',svg:'image/svg+xml'}
export function server(port=4173){
  return createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname
    if(path==='/'||path==='/FairwayLab'){
      res.writeHead(302,{Location:'/FairwayLab/'});return res.end()
    }
    const file=path.replace(/^[/]FairwayLab[/]/,'')||'index.html'
    if(!/^(?:index[.]html|style[.]css|manifest[.]webmanifest|sw[.]js|(?:src|icons)[/][a-z0-9.-]+)$/.test(file)){
      res.writeHead(404);return res.end()
    }
    try{
      const data=await readFile(new URL('../'+file,import.meta.url))
      res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)]||'application/octet-stream','Cache-Control':'no-cache'})
      res.end(data)
    }catch{res.writeHead(404);res.end()}
  }).listen(port,'127.0.0.1')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  server()
  console.log('FairwayLab · http://127.0.0.1:4173/FairwayLab/')
}
