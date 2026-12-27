/* Inscrição com escolha de aulas no pop-up da página inicial. A grade vem de "aulas", em content/popup.json.
   O site não mostra valores: Marcelo e Elenice entram em contato com cada inscrito. */

/* desenha o formulário dentro do pop-up; add(tag,classe,texto,onde) cria elementos só com texto puro */
function montaInscricao(p,d,b,add,whats){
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
    confirma(lista,nome.value.trim());
  };
  function confirma(lista,quem){
    fm.remove(); b.querySelector('.aviso-txt')?.remove(); d.scrollTop=0;
    const c=add('div','inscr-ok','',b); b.insertBefore(c,b.querySelector('.aviso-share'));
    const h=add('h3','','Pronto, '+quem.split(' ')[0]+'! Recebemos sua inscrição.',c); h.tabIndex=-1;
    const ul=add('ul','','',c); lista.forEach(l=>add('li','',l,ul));
    add('p','',p.confirmacao||'Marcelo e Elenice vão entrar em contato com você pelo WhatsApp para explicar os valores.',c);
    h.focus();
  }
  atualiza();
}
