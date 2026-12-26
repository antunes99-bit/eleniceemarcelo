/* Botões "salvar na agenda" conforme o aparelho. Recebe o endereço do arquivo .ics e o link do Google Agenda.
   - iPhone/iPad: só o arquivo. O aplicativo do Google Agenda captura o link do Google e pode abrir em branco.
   - Android: chama o aplicativo do Google Agenda pelo nome; sem ele, abre o Google no navegador.
   - Computador: Google no navegador, ou o arquivo para Outlook e Apple. */
function opcoesAgenda(ics,google,ua,toques){
  ua=ua||navigator.userAgent; if(toques===undefined)toques=navigator.maxTouchPoints;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&toques>1);
  if(ios){
    const dentroDeApp=/Instagram|FBAN|FBAV/.test(ua)||!/Safari\//.test(ua);
    return {botoes:[{texto:'Salvar na minha agenda',href:ics}],
      aviso:dentroDeApp?'Se nada acontecer, abra esta página no Safari e toque de novo.':''};
  }
  google=google.replace(/\+/g,'%20');
  if(/Android/.test(ua)){
    const intent='intent://'+google.replace(/^https:\/\//,'')+'#Intent;scheme=https;package=com.google.android.calendar;S.browser_fallback_url='+encodeURIComponent(google)+';end';
    return {botoes:[{texto:'Salvar na minha agenda',href:/; ?wv\)|Instagram|FBAN|FBAV/.test(ua)?google:intent},{texto:'Outro calendário',href:ics}],aviso:''};
  }
  return {botoes:[{texto:'Google Agenda',href:google},{texto:'Outlook ou Apple',href:ics}],aviso:''};
}
