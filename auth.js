/* ═══ Login do Scout System (17/12/2026) ═══
   Cada página já chamava firebase.auth().signInAnonymously() antes de usar o banco. Este arquivo
   troca essa chamada por um login de verdade: a promessa só resolve quando a pessoa entrou com o
   e-mail (link mágico enviado por e-mail, sem senha) e o e-mail está liberado em acesso/emails.
   Assim nenhuma página precisou mudar a lógica — só carregar este arquivo depois do firebase-auth.
   O login fica guardado no navegador: quem já entrou não vê a tela de novo.
   Quem protege de verdade são as regras do Realtime Database (só lê/grava e-mail liberado). */
(function(){
  if(!window.firebase||!firebase.auth||!firebase.auth.Auth) return;
  const ADMIN=['henrique.simoes@safbfr.com.br','henriquesimoessilva3@gmail.com','yuri.ribeiro@safbfr.com.br','victor.miranda@safbfr.com.br'];
  const chave=e=>String(e||'').trim().toLowerCase().replace(/\./g,',');
  const topo=window.top===window;
  // o localStorage do github.io é dividido entre todos os sites do Henrique e pode estar cheio: cai no cookie
  function guardaEmail(e){ try{ localStorage.setItem('ss_email',e); }catch(x){} try{ document.cookie='ss_email='+encodeURIComponent(e)+';path=/;max-age=31536000;SameSite=Lax'; }catch(x){} }
  function leEmail(){ let v=''; try{ v=localStorage.getItem('ss_email')||''; }catch(x){} if(!v){ const m=document.cookie.match(/(?:^|; )ss_email=([^;]*)/); if(m) v=decodeURIComponent(m[1]); } return v; }
  let pronto=null, emailAtual='', nomeAtual='';

  const css=`#ssLogin{position:fixed;inset:0;z-index:2147483000;background:#0e0f12;display:flex;align-items:center;justify-content:center;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#e9eaee}
#ssLogin .cx{width:min(400px,92vw);background:#17181d;border:1px solid #2a2c33;border-radius:10px;padding:28px 26px}
#ssLogin h1{margin:0 0 4px;font-size:20px;letter-spacing:.3px}#ssLogin h1 b{color:#f2c230}
#ssLogin p{margin:6px 0 16px;color:#a7aab3;font-size:13px}
#ssLogin input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:6px;border:1px solid #33363e;background:#0e0f12;color:#fff;font-size:14px;outline:none}
#ssLogin input:focus{border-color:#f2c230}
#ssLogin button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:6px;background:#f2c230;color:#111;font-weight:700;font-size:14px;cursor:pointer}
#ssLogin button.sec{background:transparent;color:#a7aab3;border:1px solid #33363e;font-weight:500}
#ssLogin .msg{margin-top:12px;font-size:13px;color:#a7aab3}#ssLogin .msg.ok{color:#5fd08a}#ssLogin .msg.erro{color:#ff7b7b}
#ssConta{position:fixed;right:10px;bottom:10px;z-index:2147482000;font:12px -apple-system,Arial,sans-serif}
#ssConta>button{background:#17181d;color:#cfd1d8;border:1px solid #2f323a;border-radius:14px;padding:4px 10px;cursor:pointer;opacity:.75}
#ssConta>button:hover{opacity:1}
#ssConta .mn{position:absolute;right:0;bottom:30px;background:#17181d;border:1px solid #2f323a;border-radius:8px;padding:6px;min-width:190px;display:none}
#ssConta .mn.on{display:block}#ssConta .mn button{display:block;width:100%;text-align:left;background:none;border:0;color:#e9eaee;padding:7px 9px;border-radius:5px;cursor:pointer;font-size:12.5px}
#ssConta .mn button:hover{background:#23252c}
#ssAcessos{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:13px -apple-system,Arial,sans-serif;color:#e9eaee}
#ssAcessos .cx{width:min(520px,94vw);max-height:86vh;overflow:auto;background:#17181d;border:1px solid #2a2c33;border-radius:10px;padding:18px 20px}
#ssAcessos h3{margin:0 0 10px;font-size:16px;display:flex;justify-content:space-between}
#ssAcessos .ln{display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #24262d}
#ssAcessos .ln span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}#ssAcessos .ln small{color:#8b8e97}
#ssAcessos input{flex:1;padding:8px 10px;border-radius:6px;border:1px solid #33363e;background:#0e0f12;color:#fff}
#ssAcessos button{padding:7px 11px;border-radius:6px;border:1px solid #33363e;background:#23252c;color:#fff;cursor:pointer}
#ssAcessos button.ou{background:#f2c230;color:#111;border:0;font-weight:700}`;
  function estilo(){ if(document.getElementById('ssLoginCss')) return; const s=document.createElement('style'); s.id='ssLoginCss'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  function quandoPronto(fn){ if(document.body) fn(); else document.addEventListener('DOMContentLoaded',fn,{once:true}); }
  function tela(html){
    quandoPronto(()=>{ estilo(); let el=document.getElementById('ssLogin');
      if(!el){ el=document.createElement('div'); el.id='ssLogin'; document.body.appendChild(el); }
      el.innerHTML=`<div class="cx"><h1>Scout <b>System</b></h1>${html}</div>`; });
  }
  function fecharTela(){ const el=document.getElementById('ssLogin'); if(el) el.remove(); }
  const esc=t=>String(t||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function telaEmail(msg,cls){
    const ult=leEmail();
    tela(`<p>Entre com o seu e-mail. Mandamos um link de acesso para ele — é só clicar e pronto. Depois disso o navegador lembra de você.</p>
      <input id="ssEm" type="email" placeholder="seu.email@safbfr.com.br" value="${esc(ult)}" autocomplete="email" onkeydown="if(event.key==='Enter')ssEnviarLink()">
      <button onclick="ssEnviarLink()">Enviar link de acesso</button>
      <div class="msg ${cls||''}" id="ssMsg">${msg||''}</div>`);
  }
  function telaSemAcesso(email){
    tela(`<p>Você entrou como <b>${esc(email)}</b>, mas este e-mail ainda não está liberado no Scout System.</p>
      <p>Peça ao Henrique para liberar o seu acesso.</p>
      <button class="sec" onclick="ssSair()">Entrar com outro e-mail</button>`);
  }
  window.ssEnviarLink=async function(){
    const em=(document.getElementById('ssEm')||{}).value||'', m=document.getElementById('ssMsg');
    const e=em.trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){ m.className='msg erro'; m.textContent='Digite um e-mail válido.'; return; }
    m.className='msg'; m.textContent='Enviando…';
    try{
      const auth=firebase.auth(); auth.languageCode='pt';
      const volta=(topo?location.href:top.location.href).split('#')[0];
      await auth.sendSignInLinkToEmail(e,{url:volta,handleCodeInApp:true});
      guardaEmail(e);
      m.className='msg ok'; m.innerHTML=`Link enviado para <b>${esc(e)}</b>. Abra o e-mail (veja também a caixa de spam/lixo eletrônico) e clique no link neste mesmo navegador.`;
    }catch(err){ m.className='msg erro'; m.textContent='Não deu para enviar: '+((err&&err.message)||err); }
  };
  window.ssSair=async function(){ try{ await firebase.auth().signOut(); }catch(e){} location.reload(); };

  async function liberado(u){
    try{ const s=await firebase.database().ref('acesso/emails/'+chave(u.email)).once('value'); return s.exists(); }
    catch(e){ return false; }
  }
  function limparUrl(){
    try{ const u=new URL(location.href); ['apiKey','oobCode','mode','continueUrl','lang','tenantId'].forEach(k=>u.searchParams.delete(k)); history.replaceState(null,'',u.toString()); }catch(e){}
  }
  function esperarLogin(auth){
    if(pronto) return pronto;
    pronto=new Promise(res=>{
      (async()=>{
        if(auth.isSignInWithEmailLink(location.href)){
          let em=leEmail();
          if(!em) em=prompt('Confirme o e-mail que recebeu o link:')||'';
          try{ await auth.signInWithEmailLink(em.trim().toLowerCase(),location.href); guardaEmail(em.trim().toLowerCase()); }
          catch(e){ telaEmail('O link expirou ou já foi usado. Peça um novo.','erro'); }
          limparUrl();
        }
        let resolvido=false;
        auth.onAuthStateChanged(async u=>{
          if(resolvido) return;
          if(u&&!u.isAnonymous&&u.email){
            if(await liberado(u)){ resolvido=true; emailAtual=u.email.toLowerCase(); fecharTela();
              try{ const x=(await firebase.database().ref('acesso/emails/'+chave(emailAtual)).once('value')).val(); nomeAtual=(x&&x.nome)||''; }catch(e){}
              if(topo) botaoConta(); res(u); window.dispatchEvent(new Event('ss-login')); }
            else telaSemAcesso(u.email);
          } else if(!document.querySelector('#ssLogin .msg.erro')) telaEmail();
        });
      })();
    });
    return pronto;
  }
  firebase.auth.Auth.prototype.signInAnonymously=function(){ return esperarLogin(this); };
  window.ssLogin=()=>esperarLogin(firebase.auth());
  window.ssEmail=()=>emailAtual;
  window.ssAdmin=()=>ADMIN.includes(emailAtual);

  /* botão discreto no canto: quem está logado, sair e (para o admin) liberar acessos */
  window.ssChip=function(){ if(!emailAtual) return ''; const n=(nomeAtual||emailAtual.split('@')[0]).split(/[ (]/)[0];
    return ` · <span class="nv-user" title="Logado como ${esc(emailAtual)} — clique para sair${ADMIN.includes(emailAtual)?' ou liberar acessos':''}" onclick="event.stopPropagation();ssMenuConta(this)">● ${esc(n)}</span>`; };
  window.ssMenuConta=function(el){
    const m=document.getElementById('ssContaMn'); if(!m) return;
    const r=el.getBoundingClientRect(); const box=document.getElementById('ssConta');
    box.style.cssText=`position:fixed;left:${r.left}px;top:${r.bottom+6}px;right:auto;bottom:auto;z-index:2147482000`;
    m.style.cssText='position:static;display:block'; box.querySelector(':scope>button').style.display='none';
    setTimeout(()=>document.addEventListener('click',()=>{ m.style.cssText=''; box.style.cssText=''; box.style.display=document.querySelector('.nv-user')?'none':''; box.querySelector(':scope>button').style.display=''; },{once:true}),0);
    box.style.display='';
  };
  function botaoConta(){
    quandoPronto(()=>{ estilo(); if(document.getElementById('ssConta')) return;
      const d=document.createElement('div'); d.id='ssConta';
      d.innerHTML=`<div class="mn" id="ssContaMn"><button onclick="ssSair()">⎋ Sair (${esc(emailAtual)})</button>${ADMIN.includes(emailAtual)?'<button onclick="ssAcessos()">👥 Acessos liberados</button>':''}</div><button onclick="document.getElementById('ssContaMn').classList.toggle('on')" title="${esc(emailAtual)}">👤 ${esc(emailAtual.split('@')[0])}</button>`;
      document.body.appendChild(d);
      // no Scout System principal o login aparece no cabeçalho (ao lado de "2026 · Botafogo"); o botão do canto fica escondido
      setTimeout(()=>{ if(document.querySelector('.nv-user')) d.style.display='none'; },300); });
  }
  window.ssAcessos=async function(){
    if(!ADMIN.includes(emailAtual)) return;
    const ref=firebase.database().ref('acesso/emails');
    const v=(await ref.once('value')).val()||{};
    const L=Object.entries(v).map(([k,x])=>({k,email:k.replace(/,/g,'.'),nome:(x&&x.nome)||''})).sort((a,b)=>a.email.localeCompare(b.email));
    let el=document.getElementById('ssAcessos'); if(!el){ el=document.createElement('div'); el.id='ssAcessos'; document.body.appendChild(el); }
    el.onclick=e=>{ if(e.target===el) el.remove(); };
    el.innerHTML=`<div class="cx"><h3>Acessos liberados <button onclick="document.getElementById('ssAcessos').remove()">×</button></h3>
      <div style="display:flex;gap:6px;margin-bottom:10px"><input id="ssNovoEm" placeholder="e-mail"><input id="ssNovoNm" placeholder="nome" style="max-width:150px"><button class="ou" onclick="ssLiberar()">Liberar</button></div>
      ${L.map(x=>`<div class="ln"><span>${esc(x.email)} <small>${esc(x.nome)}</small></span>${ADMIN.includes(x.email)?'<small>admin</small>':`<button onclick="ssTirar('${x.k}')">Tirar</button>`}</div>`).join('')}
      <div style="color:#8b8e97;font-size:11.5px;margin-top:10px">${L.length} e-mails. Quem for liberado entra pelo link enviado ao e-mail.</div></div>`;
  };
  window.ssLiberar=async function(){
    const e=(document.getElementById('ssNovoEm').value||'').trim().toLowerCase(), n=(document.getElementById('ssNovoNm').value||'').trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){ alert('E-mail inválido'); return; }
    await firebase.database().ref('acesso/emails/'+chave(e)).set({nome:n,em:new Date().toISOString(),por:emailAtual}); ssAcessos();
  };
  window.ssTirar=async function(k){ if(!confirm('Tirar o acesso de '+k.replace(/,/g,'.')+'?')) return; await firebase.database().ref('acesso/emails/'+k).remove(); ssAcessos(); };
})();
