/* Inscrição com escolha de aulas e Pix no pop-up da página inicial. Tudo vem de content/popup.json:
   "aulas" (grade), "valor_aula", "valor_todas", "pix_chave", "pix_nome", "pix_cidade".
   Sem chave Pix ou sem valores, a inscrição é registrada e a escola combina o pagamento pelo WhatsApp. */
const reais=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

/* total em reais: soma das aulas, ou o preço do pacote quando escolher todas; null enquanto não houver preço */
function totalAulas(p,qtd){
  const num=x=>+String(x||'').replace(/[^\d.,]/g,'').replace(',','.')||0, uma=num(p.valor_aula), todas=num(p.valor_todas);
  if(todas&&qtd===p.aulas.length)return todas;
  return uma?uma*qtd:null;
}

/* Pix "copia e cola" estático (padrão BR Code do Banco Central) */
function pixCopiaECola(p,valor){
  const limpa=(s,n)=>(s||'').normalize('NFD').replace(/[^\x20-\x7e]/g,'').trim().slice(0,n);
  const c=(id,v)=>id+String(v.length).padStart(2,'0')+v;
  const s=c('00','01')+c('26',c('00','br.gov.bcb.pix')+c('01',p.pix_chave.trim()))+c('52','0000')+c('53','986')+
    c('54',valor.toFixed(2))+c('58','BR')+c('59',limpa(p.pix_nome,25))+c('60',limpa(p.pix_cidade||'Pelotas',15))+c('62',c('05','***'))+'6304';
  let crc=0xFFFF;
  for(const ch of s){crc^=ch.charCodeAt(0)<<8; for(let i=0;i<8;i++)crc=(crc&0x8000?crc<<1^0x1021:crc<<1)&0xFFFF;}
  return s+crc.toString(16).toUpperCase().padStart(4,'0');
}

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
  add('small','','Usaremos seus dados só para a sua inscrição.',fm);
  const marcadas=()=>p.aulas.filter((a,i)=>caixas[i].checked);
  const atualiza=()=>{
    const n=marcadas().length, v=n?totalAulas(p,n):null;
    todas.checked=n===caixas.length; todas.indeterminate=n>0&&n<caixas.length;
    total.textContent=n?(n===1?'1 aula escolhida':n+' aulas escolhidas')+(v===null?'':' · '+reais(v)):'';
  };
  todas.onchange=()=>{caixas.forEach(c=>{c.checked=todas.checked;});atualiza();};
  caixas.forEach(c=>{c.onchange=atualiza;});
  fm.onsubmit=async e=>{
    e.preventDefault(); msg.textContent='';
    const sel=marcadas();
    if(!sel.length){msg.textContent='Escolha pelo menos uma aula.';caixas[0].focus();return;}
    if(fone.value.replace(/\D/g,'').length<10){msg.textContent='Informe um WhatsApp válido com DDD.';fone.focus();return;}
    const lista=sel.map(a=>a.dia+' '+a.nome), v=totalAulas(p,sel.length);
    const fd=new FormData(fm); fd.append('evento',p.titulo);
    fd.append('aulas',(sel.length===p.aulas.length?'TODAS: ':'')+lista.join('; ')+(v===null?'':' ('+reais(v)+')'));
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
    confirma(sel,lista,v,nome.value.trim());
  };
  function confirma(sel,lista,v,quem){
    fm.remove(); b.querySelector('.aviso-txt')?.remove(); d.scrollTop=0;
    const c=add('div','inscr-ok','',b); b.insertBefore(c,b.querySelector('.aviso-share'));
    const h=add('h3','','Pronto, '+quem.split(' ')[0]+'! Recebemos sua inscrição.',c); h.tabIndex=-1;
    const ul=add('ul','','',c); lista.forEach(l=>add('li','',l,ul));
    const pix=v!==null&&p.pix_chave&&p.pix_nome;
    const wa=add('a','aviso-btn',pix?'Enviar comprovante no WhatsApp':'Combinar pagamento no WhatsApp',c);
    wa.href=linkWa('Olá! Sou '+quem+' e fiz minha inscrição em '+p.titulo+':\n'+lista.map(l=>'• '+l).join('\n')+(pix?'\nTotal: '+reais(v)+'. Segue o comprovante do Pix.':'\nPode me passar o valor e a chave Pix?'));
    wa.target='_blank'; wa.rel='noopener';
    if(!pix){c.insertBefore(add('p','','Falta só o pagamento por Pix. Chame a escola no WhatsApp para receber o valor e a chave.',c),wa);h.focus();return;}
    const cod=pixCopiaECola(p,v), cx=add('div','inscr-pix','',c); c.insertBefore(cx,wa);
    add('p','','Pague '+reais(v)+' por Pix para '+p.pix_nome+' e envie o comprovante.',cx);
    const qr=add('div','qr','',cx);
    const bt=add('button','aviso-btn','Copiar código Pix',cx); bt.type='button';
    const cp=add('textarea','','',cx); cp.value=cod; cp.readOnly=true; cp.rows=3; cp.setAttribute('aria-label','Código Pix copia e cola');
    add('small','','Chave Pix: '+p.pix_chave,cx);
    bt.onclick=async()=>{try{await navigator.clipboard.writeText(cod);bt.textContent='Código copiado!';}catch(e){cp.focus();cp.select();bt.textContent='Selecione e copie o código abaixo';}};
    const s=document.createElement('script'); s.src='/qrcode.js';
    s.onload=()=>{const q=qrcode(0,'M');q.addData(cod);q.make();const im=add('img','','',qr);im.alt='QR Code do Pix';im.src=q.createDataURL(6,12);};
    document.head.appendChild(s); h.focus();
  }
  atualiza();
}
