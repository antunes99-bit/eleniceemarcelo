// Arquivo de calendário (.ics) de um evento da Agenda do ano que tenha "inicio" (AAAA-MM-DDTHH:MM, horário de Brasília).
// Rota: /api/evento?e=<slug do título>  ->  abre direto no Calendário do iPhone/Mac, Outlook etc.
// Rota: /api/evento?aulas=<slug>,<slug>  ->  aulas escolhidas na inscrição (content/popup.json), todas no mesmo arquivo.
const slugify=s=>(s||'').toString().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const txt=s=>(s||'').toString().replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
const utc=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
// linhas de no máximo 75 bytes, como pede o formato
function dobra(l){
  const enc=new TextEncoder(); let out='',n=0;
  for(const c of l){const b=enc.encode(c).length; if(n+b>73){out+='\r\n ';n=1;} out+=c;n+=b;}
  return out;
}
const temInicio=x=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.inicio||'');
export async function onRequestGet({request}){
  const url=new URL(request.url), q=url.searchParams, slug=q.get('e')||'', aulas=(q.get('aulas')||'').split(',').filter(Boolean)
    .map(a=>a==='samba-iniciante'?'samba-de-gafieira':a); // nome antigo da aula de 20/01, para páginas abertas antes da troca
  const ler=async f=>(await fetch(url.origin+'/content/'+f,{cf:{cacheTtl:60}})).json();
  let eventos=[], nome=slug;
  try{
    if(aulas.length){
      const [p,info]=await Promise.all([ler('popup.json'),ler('info.json')]);
      nome=slugify(p.titulo);
      eventos=(p.aulas||[]).filter(a=>temInicio(a)&&aulas.includes(slugify(a.nome)))
        .map(a=>({titulo:'Aula de '+a.nome+' (Elenice & Marcelo)',descricao:p.titulo+', na escola Elenice & Marcelo.',local:info.endereco,inicio:a.inicio}));
    }else eventos=((await ler('agenda_ano.json')).itens||[]).filter(x=>temInicio(x)&&slugify(x.titulo)===slug).slice(0,1);
  }catch(e){}
  if(!eventos.length)return new Response('Evento não encontrado.',{status:404,headers:{'content-type':'text/plain; charset=utf-8'}});
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Elenice e Marcelo//Agenda//PT-BR','METHOD:PUBLISH',...eventos.flatMap(vevento),'END:VCALENDAR'];
  return new Response(ics.map(dobra).join('\r\n')+'\r\n',{headers:{'content-type':'text/calendar; charset=utf-8','content-disposition':'inline; filename="'+nome+'.ics"','cache-control':'public, max-age=120'}});
}
function vevento(it){
  const ini=new Date(it.inicio+':00-03:00'), fim=new Date(+ini+3600e3);
  return ['BEGIN:VEVENT','UID:'+slugify(it.titulo)+'-'+it.inicio.slice(0,10)+'@eleniceemarcelo.com.br','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(ini),'DTEND:'+utc(fim),
    'SUMMARY:'+txt(it.titulo),'DESCRIPTION:'+txt(it.descricao+(it.link?'\n'+it.link:'')),...(it.local?['LOCATION:'+txt(it.local)]:[]),...(it.link?['URL:'+it.link]:[]),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+txt(it.titulo),'TRIGGER:-PT'+(it.local?'60':'15')+'M','END:VALARM','END:VEVENT'];
}
