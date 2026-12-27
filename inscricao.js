/* Inscrição com escolha de aulas no pop-up da página inicial. A grade vem de "aulas", em content/popup.json.
   O site não mostra valores: Marcelo e Elenice entram em contato com cada inscrito. */

/* desenha o formulário dentro do pop-up; add(tag,classe,texto,onde) cria elementos só com texto puro */
function montaInscricao(p,d,b,add,whats,endereco){
  const linkWa=t=>'https://wa.me/'+whats+'?text='+encodeURIComponent(t);
  const fm=add('form','aviso-form inscr','',b);
  const fs=add('fieldset','inscr-aulas','',fm); add('legend','','Escolha as suas aulas',fs);
  const linha=(txt,det,cls)=>{const l=add('label',cls,'',fs),i=add('input','','',l);i.type='checkbox';if(det)add('b','',det,l);add('span','',txt,l);return i;};
  const todas=linha('Quero todas as aulas','','todas');
  const caixas=p.aulas.map(a=>linha(a.nome,a.dia));
  const total=add('p','inscr-total','',fm); total.setAttribute('aria-live','polite');
  const campo=(rot,nome,tipo,auto)=>{const l=add('label','campo',rot,fm),i=add('input','','',l);i.name=nome;i.type=tipo;i.autocomplete=auto;i.required=true;i.maxLength=100;return i;};
  const nome=campo('Seu nome completo','nome','text','name'), fone=campo('WhatsApp com DDD','whatsapp','tel','tel');
  const hp=add('input','aviso-hp','',fm); hp.name='site'; hp.tabIndex=-1; hp.autocomplete='off'; hp.setAttribute('aria-hidden','true');
  const ok=add('button','aviso-btn',p.botao||'Quero me inscrever',fm);
  const msg=add('p','aviso-msg','',fm); msg.setAttribute('role','status');
  add('small','','Marcelo e Elenice entram em contato para explicar os valores. Usaremos seus dados só para isso.',fm);
  const marcadas=()=>p.aulas.filter((a,i)=>caixas[i].checked);
  const atualiza=()=>{
    const n=marcadas().length;
    todas.checked=n===caixas.length; todas.indeterminate=n>0&&n<caixas.length;
    total.textContent=n?(n===1?'1 aula escolhida':n+' aulas escolhidas'):'';
  };
  todas.onchange=()=>{caixas.forEach(c=>{c.checked=todas.checked;});atualiza();};
  caixas.forEach(c=>{c.onchange=atualiza;});
  fm.onsubmit=async e=>{
    e.preventDefault(); msg.textContent='';
    const sel=marcadas();
    if(!sel.length){msg.textContent='Escolha pelo menos uma aula.';caixas[0].focus();return;}
    if(fone.value.replace(/\D/g,'').length<10){msg.textContent='Informe um WhatsApp válido com DDD.';fone.focus();return;}
    const lista=sel.map(a=>a.dia+' '+a.nome);
    const fd=new FormData(fm); fd.append('evento',p.titulo);
    fd.append('aulas',(sel.length===p.aulas.length?'TODAS: ':'')+lista.join('; '));
    const rot=ok.textContent; ok.disabled=true; ok.textContent='Enviando…';
    let res={},falha=false;
    try{const r=await fetch('/api/aviso',{method:'POST',body:fd});res=await r.json();falha=!r.ok&&r.status!==400;}catch(err){falha=true;}
    ok.disabled=false; ok.textContent=rot;
    const texto='Olá! Sou '+nome.value.trim()+' e quero me inscrever em '+p.titulo+':\n'+lista.map(l=>'• '+l).join('\n');
    if(!res.ok){
      msg.textContent=falha?'Não foi possível registrar agora. ':(res.error||'Confira os dados e tente de novo.');
      if(falha){const l=add('a','','Inscreva-se pelo WhatsApp',msg);l.href=linkWa(texto);l.target='_blank';l.rel='noopener';}
      return;
    }
    confirma(sel,nome.value.trim());
  };
  function confirma(sel,quem){
    fm.remove(); b.querySelector('.aviso-txt')?.remove(); d.scrollTop=0;
    const c=add('div','inscr-ok','',b); b.insertBefore(c,b.querySelector('.aviso-share'));
    const h=add('h3','','Pronto, '+quem.split(' ')[0]+'! Recebemos sua inscrição.',c); h.tabIndex=-1;
    const itens=add('ul','','',c), linhas=sel.map(a=>add('li','',a.dia+' '+a.nome,itens));
    add('p','',p.confirmacao||'Marcelo e Elenice vão entrar em contato com você pelo WhatsApp para explicar os valores.',c);
    const loc=add('p','inscr-local','',c); add('b','','📍 As aulas serão na escola',loc); if(endereco)add('span','',endereco,loc);
    agenda(sel,linhas,c);
    h.focus();
  }
  /* gravar na agenda: um arquivo com todas as aulas. No Android e no computador, há também um link do Google por aula,
     porque o Google só aceita uma aula por link. Duração de 1 hora. */
  function agenda(sel,linhas,c){
    const com=sel.map((a,i)=>({...a,li:linhas[i]})).filter(a=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(a.inicio||'')); if(!com.length)return;
    const utc=x=>x.toISOString().replace(/[-:]|\.\d{3}/g,''), ics='/api/evento?aulas='+com.map(a=>slugify(a.nome)).join(',');
    let google=false, aviso='';
    com.forEach(a=>{
      const ini=new Date(a.inicio+':00-03:00');
      const q=new URLSearchParams({action:'TEMPLATE',text:'Aula de '+a.nome+' (Elenice & Marcelo)',dates:utc(ini)+'/'+utc(new Date(+ini+3600e3)),details:p.titulo+', na escola Elenice & Marcelo.',location:endereco||''});
      const o=opcoesAgenda(ics,'https://calendar.google.com/calendar/render?'+q); aviso=o.aviso;
      if(o.botoes.length<2)return; // iPhone: só o arquivo
      google=true; const l=add('a','','Gravar',a.li); l.href=o.botoes[0].href; l.setAttribute('aria-label','Gravar '+a.nome+' no Google Agenda');
      if(l.href.startsWith('https:')){l.target='_blank';l.rel='noopener';}
    });
    if(google)c.insertBefore(add('p','inscr-dica','Toque em "Gravar" para salvar cada aula no Google Agenda.',c),linhas[0].parentNode);
    const f=add('a',google?'inscr-arq':'aviso-btn',google?'Usa Outlook ou Apple? Baixe '+(com.length>1?'todas as aulas':'a aula'):'Gravar na minha agenda',c); f.href=ics;
    if(!google&&com.length>1)add('p','inscr-dica','Quando abrir, escolha a opção de adicionar todos os eventos: são '+com.length+' aulas.',c);
    if(aviso)add('p','inscr-dica',aviso,c);
  }
  atualiza();
}
