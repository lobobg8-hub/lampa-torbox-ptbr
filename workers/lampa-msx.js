// Worker lampa-msx: Start Parameter proprio do Media Station X.
// Uso na TV: Settings > Start Parameter > Setup > lampa-msx.lobobg8.workers.dev (cadeado HTTPS ligado)
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Accept"};
function json(obj){return new Response(JSON.stringify(obj),{headers:{...CORS,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});}
export default { async fetch(req){
  const u=new URL(req.url);
  if(req.method==="OPTIONS") return new Response(null,{headers:CORS});
  if(u.pathname==="/msx/start.json") return json({
    name:"Lampa PT-BR do Ronaldo", version:"1.0.0",
    parameter:"menu:{PREFIX}{SERVER}/msx/menu.json",
    welcome:"none",
    launcher:{icon:"play-circle-outline",color:"msx-black-soft"}
  });
  if(u.pathname==="/msx/menu.json") return json({
    headline:"Lampa PT-BR",
    menu:[{
      icon:"movie", label:"Assistir",
      data:{items:[
        {label:"Abrir Lampa (Dublado PT-BR)", action:"link:https://lampa.mx"},
        {label:"Plugin Dublado PT-BR (URL da extensao)", action:"link:https://lampa-dublado.lobobg8.workers.dev/plugin.js"},
        {label:"Saude do Worker", action:"link:https://lampa-dublado.lobobg8.workers.dev/health"},
        {label:"Repositorio GitHub", action:"link:https://github.com/lobobg8-hub/lampa-torbox-ptbr"}
      ]}
    }]
  });
  return json({name:"lampa-msx",start:"/msx/start.json",menu:"/msx/menu.json"});
}};
