// Arquivo de calendário (.ics) de um evento da Agenda do ano que tenha "inicio" (AAAA-MM-DDTHH:MM, horário de Brasília).
// Rota: /api/evento?e=<slug do título>  ->  abre direto no Calendário do iPhone/Mac, Outlook etc.
const slugify=s=>(s||'').toString().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const txt=s=>(s||'').toString().replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
const utc=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
// linhas de no máximo 75 bytes, como pede o formato
function dobra(l){
  const enc=new TextEncoder(); let out='',n=0;
  for(const c of l){const b=enc.encode(c).length; if(n+b>73){out+='\r\n ';n=1;} out+=c;n+=b;}
  return out;
}
export async function onRequestGet({request}){
  const url=new URL(request.url), slug=url.searchParams.get('e')||'';
  let it;
  try{
    const r=await fetch(url.origin+'/content/agenda_ano.json',{cf:{cacheTtl:60}});
    it=((await r.json()).itens||[]).find(x=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.inicio||'')&&slugify(x.titulo)===slug);
  }catch(e){}
  if(!it)return new Response('Evento não encontrado.',{status:404,headers:{'content-type':'text/plain; charset=utf-8'}});
  const ini=new Date(it.inicio+':00-03:00'), fim=new Date(+ini+3600e3);
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Elenice e Marcelo//Agenda//PT-BR','METHOD:PUBLISH','BEGIN:VEVENT',
    'UID:'+slug+'-'+it.inicio.slice(0,10)+'@eleniceemarcelo.com.br','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(ini),'DTEND:'+utc(fim),
    'SUMMARY:'+txt(it.titulo),'DESCRIPTION:'+txt(it.descricao+(it.link?'\n'+it.link:'')),...(it.link?['URL:'+it.link]:[]),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+txt(it.titulo),'TRIGGER:-PT15M','END:VALARM','END:VEVENT','END:VCALENDAR'];
  return new Response(ics.map(dobra).join('\r\n')+'\r\n',{headers:{'content-type':'text/calendar; charset=utf-8','content-disposition':'inline; filename="'+slug+'.ics"','cache-control':'public, max-age=120'}});
}
