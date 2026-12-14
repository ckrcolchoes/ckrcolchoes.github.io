/* CKR Colchões — conta do cliente, pedidos e acompanhamento por etapas.
   Mercado Pago permanece desligado nesta versão. */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://inqkztkioirknlonrfih.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_jHWCmSATCJYlRRJAetz5EA_u6xy7gOj';
  if (!window.supabase || !window.supabase.createClient) {
    window.CKR = { abrirConta: () => alert('Não foi possível carregar a área do cliente (a biblioteca de login foi bloqueada ou a internet falhou). Atualize a página com Ctrl+F5, desative bloqueadores de anúncio para este site ou tente por outra rede.'), rastrear: async () => ({ erro: 'Rastreio indisponível agora. Atualize a página ou fale com a CKR pelo WhatsApp.' }) };
    return;
  }
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const STATUS = [
    ['aguardando_pagamento', 'Pedido Recebido'],
    ['pagamento_aprovado', 'Pedido Confirmado'],
    ['em_producao', 'Em Produção'],
    ['pedido_faturado', 'Faturado'],
    ['pronto_entrega', 'Pronto para Entrega'],
    ['saiu_para_entrega', 'Em Transporte'],
    ['pedido_entregue', 'Entregue']
  ];
  let sessao = null, ehAdmin = false, pedidoAtual = null;
  let recuperando = /type=recovery/.test(location.hash + location.search);   // chegou pelo link do e-mail de recuperação de senha
  const $p = (id) => document.getElementById(id);
  const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dataHora = (v) => v ? new Date(v).toLocaleString('pt-BR') : '';
  const STATUS_CANC = ['cancelado', 'Pedido cancelado'];   // fora da linha do tempo; só aparece como aviso e no seletor do admin
  const CAMINHAO = '<svg viewBox="0 0 32 20" aria-hidden="true"><rect x="1" y="3" width="17" height="11" rx="1.5" fill="#1e4fa3"/><path d="M18 6h7l5 5v3H18z" fill="#2f6fd6"/><path d="M20 7.5h4.3l3 3H20z" fill="#cfe3ff"/><circle cx="8" cy="16" r="2.6" fill="#16203a"/><circle cx="24" cy="16" r="2.6" fill="#16203a"/><circle cx="8" cy="16" r="1" fill="#fff"/><circle cx="24" cy="16" r="1" fill="#fff"/></svg>';
  // Trilha com caminhãozinho: o caminhão anda pela linha até a etapa atual do pedido
  function trilha(status) {
    if (status === 'cancelado') return '<div class="ckr-etapas"><span class="ckr-etapa" style="background:#fde2e2;color:#a11d1d;font-weight:800">✕ Pedido cancelado</span></div>';
    const idx = Math.max(0, STATUS.findIndex(x => x[0] === normStatus(status))), n = STATUS.length - 1;
    const CURTO = ['Recebido', 'Confirmado', 'Produção', 'Faturado', 'Pronto', 'Transporte', 'Entregue'];
    const pts = STATUS.map((s, i) => `<span class="ckr-tr-pt ${i <= idx ? 'ok' : ''}" style="--i:${i}" title="${escapeHtml(s[1])}"></span><span class="ckr-tr-lab ${i % 2 ? 'b' : ''} ${i < idx ? 'ok' : i === idx ? 'atual' : ''}" style="--i:${i}"><span class="ckr-tr-l1">${escapeHtml(CURTO[i] || s[1])}</span></span>`).join('');
    return `<div class="ckr-trw"><div class="ckr-tr" role="img" aria-label="Etapa atual: ${escapeHtml(statusNome(status))}"><div class="ckr-tr-pista" style="--p:${(idx / n * 100).toFixed(2)}%;--st:${(100 / n).toFixed(4)}%"><div class="ckr-tr-fill"></div>${pts}<div class="ckr-tr-truck ${idx === n ? 'fim' : ''}">${CAMINHAO}</div></div></div><span class="ckr-seta e" aria-hidden="true">‹</span><span class="ckr-seta d" aria-hidden="true">›</span></div>`;
  }
  const LEGADO = { pedido_enviado: 'saiu_para_entrega' };   // pedidos antigos na etapa 'Enviado' passam a valer como 'Em Transporte'
  const normStatus = (s) => LEGADO[s] || s;
  const statusNome = (s) => ([...STATUS, STATUS_CANC].find(x => x[0] === normStatus(s)) || [s, s || 'Em processamento'])[1];
  // Trilha mais comprida que a tela: rola até o caminhão e mostra setas nos lados que têm mais conteúdo
  (function () {
    const marca = (t) => {
      const w = t.parentElement;
      w.classList.toggle('pe', t.scrollLeft > 4);
      w.classList.toggle('pd', t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
    };
    const ajusta = () => document.querySelectorAll('.ckr-tr').forEach(t => {
      const pista = t.querySelector('.ckr-tr-pista');
      if (!pista || !pista.offsetWidth) return;
      if (!t.dataset.ok) {
        t.dataset.ok = '1';
        t.addEventListener('scroll', () => marca(t), { passive: true });
      }
      if (!t.dataset.rolou && t.scrollWidth > t.clientWidth + 2) {
        t.dataset.rolou = '1';
        const p = parseFloat(pista.style.getPropertyValue('--p')) || 0;
        const ini = pista.getBoundingClientRect().left - t.getBoundingClientRect().left + t.scrollLeft;
        t.scrollLeft = ini + pista.offsetWidth * p / 100 - t.clientWidth / 2;
      }
      marca(t);
    });
    let tm = null;
    new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(ajusta, 80); }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(ajusta, 120); });
    document.addEventListener('click', (ev) => {
      const sa = ev.target.closest && ev.target.closest('.ckr-seta');
      if (!sa) return;
      const t = sa.parentElement.querySelector('.ckr-tr');
      t.scrollBy({ left: (sa.classList.contains('d') ? 1 : -1) * t.clientWidth * 0.6, behavior: 'smooth' });
    });
  })();

  const style = document.createElement('style');
  style.textContent = `
  #ckrContaBtn{border:0;border-radius:999px;padding:11px 16px;background:#1e4fa3;color:#fff;font-weight:800;cursor:pointer;white-space:nowrap}
  #ckrContaModal{position:fixed;inset:0;z-index:10050;background:#071126c9;display:none;align-items:center;justify-content:center;padding:14px}
  #ckrContaModal.aberto{display:flex}
  #ckrContaPainel{width:min(760px,100%);max-height:92vh;overflow:auto;background:#fff;color:#16203a;border-radius:18px;padding:22px;box-shadow:0 18px 60px #0007}
  #ckrContaPainel h2{margin:0 0 14px;color:#0b1530;font-size:24px} #ckrContaPainel h3{margin:18px 0 10px}
  #ckrContaPainel label{display:block;font-size:13px;font-weight:700;margin:9px 0 4px}
  #ckrContaPainel input,#ckrContaPainel select{width:100%;padding:11px;border:1px solid #cbd2df;border-radius:9px;font:inherit;background:#fff;color:#16203a}
  #ckrContaPainel .ckr-linha{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  #ckrContaPainel .ckr-botoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
  #ckrContaPainel button{border:0;border-radius:9px;padding:10px 14px;background:#0b1530;color:#fff;font-weight:700;cursor:pointer}
  #ckrContaPainel button.sec{background:#e9edf5;color:#16203a} #ckrContaPainel button.verde{background:#1faa59}
  #ckrContaPainel button.ckr-cp{margin-left:6px;padding:3px 10px;font-size:12px;border-radius:20px;background:#e9edf5;color:#16203a;border:1px solid #cbd2df;vertical-align:middle}
  #ckrContaPainel .ckr-msg{padding:10px;border-radius:9px;background:#edf3ff;margin:10px 0;white-space:pre-wrap}
  #ckrContaPainel .ckr-card{border:1px solid #dce2ed;border-radius:12px;padding:13px;margin:10px 0;background:#fff}
  #ckrContaPainel .ckr-status{font-weight:800;color:#1e4fa3}
  #ckrContaPainel .ckr-etapas{display:flex;gap:5px;flex-wrap:wrap;margin:12px 0}
  #ckrContaPainel .ckr-etapa{font-size:11px;padding:7px 9px;border-radius:30px;background:#edf0f5;color:#647086}
  #ckrContaPainel .ckr-etapa.ok{background:#dff5e7;color:#126b36;font-weight:800}
  .ckr-tr{margin:10px 0 4px;padding:0 2px}
  .ckr-tr-pista{position:relative;height:6px;margin:34px 26px 96px;border-radius:6px;background:#e4e8f0}
  .ckr-tr-fill{position:absolute;left:0;top:0;height:100%;border-radius:6px;background:linear-gradient(90deg,#1faa59,#34d27c);width:var(--p);animation:ckrTrFill 1.8s cubic-bezier(.4,0,.2,1) both}
  .ckr-tr-truck{position:absolute;top:-28px;left:var(--p);width:36px;margin-left:-18px;animation:ckrTrGo 1.8s cubic-bezier(.4,0,.2,1) both}
  .ckr-tr-truck svg{display:block;width:36px;height:auto;animation:ckrTrQuica .45s ease-in-out infinite alternate}
  .ckr-tr-pt{position:absolute;top:50%;left:calc(var(--i) * var(--st));width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;box-sizing:border-box;background:#fff;border:3px solid #cdd4e1;color:#fff;font-size:10px;font-weight:900;line-height:12px;text-align:center}
  .ckr-tr-pt.ok{background:#1faa59;border-color:#1faa59;animation:ckrTrPt .35s ease both;animation-delay:calc(var(--i) * .36s)}
  .ckr-tr-pt.ok::after{content:"✓"}
  .ckr-tr-lab{position:absolute;top:17px;left:calc(var(--i) * var(--st));width:calc(var(--st) * 2);margin-left:calc(var(--st) * -1);text-align:center;font-size:10px;line-height:1.15;color:#7a8499}
  .ckr-tr-l1,.ckr-tr-l2{display:block}
  .ckr-tr-lab.b{top:50px}
  .ckr-tr-lab.b::before{content:"";position:absolute;left:50%;top:-13px;width:1px;height:11px;background:#cdd4e1}
  .ckr-tr-lab.ok{color:#126b36;font-weight:700}
  .ckr-tr-lab.atual{color:#1e4fa3;font-weight:900}
  @keyframes ckrTrFill{from{width:0}to{width:var(--p)}}
  @keyframes ckrTrGo{from{left:0}to{left:var(--p)}}
  @keyframes ckrTrQuica{from{transform:translateY(0)}to{transform:translateY(-3px)}}
  @keyframes ckrTrPt{from{background:#fff;border-color:#cdd4e1;transform:scale(.8)}to{background:#1faa59;border-color:#1faa59;transform:scale(1)}}
  .ckr-tr{overflow:visible;padding-bottom:4px}
  .ckr-tr-pista{min-width:0;margin-left:26px;margin-right:26px;margin-bottom:54px}
  .ckr-trw{position:relative}
  .ckr-seta{position:absolute;top:33px;width:26px;height:26px;border-radius:50%;background:#1e4fa3;color:#fff;font-size:20px;font-weight:700;line-height:23px;text-align:center;cursor:pointer;box-shadow:0 2px 6px #0005;display:none;z-index:3;user-select:none;-webkit-user-select:none}
  .ckr-seta.e{left:0} .ckr-seta.d{right:0}
  .ckr-trw.pe .ckr-seta.e,.ckr-trw.pd .ckr-seta.d{display:block}
  .ckr-seta.d{animation:ckrSeta 1s ease-in-out infinite alternate}
  .ckr-seta.e{animation:ckrSetaE 1s ease-in-out infinite alternate}
  @keyframes ckrSeta{from{transform:translateX(0)}to{transform:translateX(3px)}}
  @keyframes ckrSetaE{from{transform:translateX(0)}to{transform:translateX(-3px)}}
  .ckr-tr-lab{font-size:10px;white-space:nowrap}
  .ckr-tr-lab.b{top:33px}
  .ckr-tr-lab.b::before{top:-9px;height:8px}
  @media(max-width:420px){.ckr-tr-lab{font-size:9px}.ckr-tr-pista{margin-left:24px;margin-right:24px}}
  @media (prefers-reduced-motion:reduce){.ckr-seta,.ckr-tr-fill,.ckr-tr-truck,.ckr-tr-truck svg,.ckr-tr-pt.ok{animation:none!important}}
  #ckrContaPainel .ckr-topo{display:flex;align-items:center;justify-content:space-between;gap:12px}
  #ckrContaPainel .ckr-senha{position:relative} #ckrContaPainel .ckr-senha input{padding-right:48px}
  #ckrContaPainel .ckr-olho{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:40px;height:36px;padding:0!important;background:transparent!important;color:#647086!important;font-size:19px;line-height:1;border-radius:8px}
  #ckrContaPainel .ckr-olho:hover{background:#edf0f5!important}
  #ckrContaPainel .ckr-fechar{font-size:24px;padding:3px 10px!important;background:#edf0f5!important;color:#16203a!important}
  #ckrContaPainel .ckr-tx{width:100%;border-collapse:collapse;margin-top:8px}
  #ckrContaPainel .ckr-tx th{font-size:12px;text-align:left;padding:6px;color:#647086}
  #ckrContaPainel .ckr-tx td{padding:4px 6px;border-top:1px solid #e3e7ef;font-weight:700}
  @media(max-width:560px){#ckrContaPainel{padding:16px}#ckrContaPainel .ckr-linha{grid-template-columns:1fr}#ckrContaBtn{font-size:13px;padding:10px}}
  `;
  document.head.appendChild(style);

  const contaBtn = document.createElement('button');
  contaBtn.id = 'ckrContaBtn'; contaBtn.type = 'button'; contaBtn.textContent = '👤 Minha conta / Pedidos';
  const headerArea = document.querySelector('header .hr');
  if (headerArea) headerArea.insertBefore(contaBtn, headerArea.firstChild);

  const modal = document.createElement('div'); modal.id = 'ckrContaModal';
  modal.innerHTML = `<section id="ckrContaPainel" role="dialog" aria-modal="true" aria-label="Minha conta CKR">
    <div class="ckr-topo"><h2>Minha conta CKR</h2><button class="ckr-fechar" id="ckrContaFechar" aria-label="Fechar">×</button></div>
    <div id="ckrContaConteudo"></div></section>`;
  document.body.appendChild(modal);
  const conteudo = $p('ckrContaConteudo');
  const abrir = () => { modal.classList.add('aberto'); renderConta(); };
  const fechar = () => modal.classList.remove('aberto');
  contaBtn.addEventListener('click', abrir);
  $p('ckrContaFechar').addEventListener('click', fechar);
  modal.addEventListener('click', e => { if (e.target === modal) fechar(); });
  /* Ponte com a barra de topo do index.html (Olá/minha conta, Meus pedidos, Rastrear pedido) */
  const avisaTopo = () => { if (typeof window.ckrSessaoMudou === 'function') window.ckrSessaoMudou(sessao && sessao.user && !sessao.user.is_anonymous && sessao.user.email ? sessao.user : null); };
  window.CKR = {
    abrirConta: abrir,
    /* Rastreio público: só o número do pedido (função ckr_rastrear_pedido(p_numero) no banco; devolve apenas número, etapa e data) */
    rastrear: async (numero) => {
      const { data, error } = await sb.rpc('ckr_rastrear_pedido', { p_numero: String(numero || '').trim().toUpperCase() });
      if (error) return { erro: /function|schema cache/i.test(error.message) ? 'O rastreio ainda não foi ativado no banco. Fale com a CKR pelo WhatsApp.' : 'Não foi possível consultar agora. Tente de novo ou fale com a CKR pelo WhatsApp.' };
      if (!data || !data.numero) return { erro: 'Pedido não encontrado. Confira o número do pedido e tente de novo.' };
      const etapas = trilha(data.status);
      return { numero: data.numero, statusNome: statusNome(data.status), data: data.created_at ? new Date(data.created_at).toLocaleDateString('pt-BR') : '', etapas };
    }
  };



  async function verificarAdmin() {
    if (!sessao) { ehAdmin = false; return; }
    const { data, error } = await sb.from('ckr_pedidos_admins').select('user_id').eq('user_id', sessao.user.id).eq('ativo', true).maybeSingle();
    ehAdmin = !error && !!data;
  }
  /* Olhinho: mostra/esconde os caracteres da senha */
  function olhinho(id) {
    const inp = $p(id); if (!inp || inp.parentNode.classList.contains('ckr-senha')) return;
    const box = document.createElement('div'); box.className = 'ckr-senha';
    inp.parentNode.insertBefore(box, inp); box.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ckr-olho';
    b.textContent = '👁'; b.setAttribute('aria-label', 'Mostrar senha'); b.title = 'Mostrar senha';
    b.onclick = () => { const ver = inp.type === 'password'; inp.type = ver ? 'text' : 'password'; b.textContent = ver ? '🙈' : '👁'; const t = ver ? 'Esconder senha' : 'Mostrar senha'; b.setAttribute('aria-label', t); b.title = t; inp.focus(); };
    box.appendChild(b);
  }
  async function renderConta() {
    if (recuperando && sessao) {
      conteudo.innerHTML = `<h3>Crie uma nova senha</h3><p>Você entrou pelo link enviado ao seu e-mail. Escolha a nova senha da sua conta.</p>
      <label>Nova senha</label><input id="ckrNovaSenha" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres">
      <div class="ckr-botoes"><button class="verde" id="ckrSalvarSenha">Salvar nova senha</button></div>
      <div id="ckrAuthMsg" class="ckr-msg" hidden></div>`.replace(/\n\s*/g, '');
      olhinho('ckrNovaSenha');
      const salvar = async () => {
        const nova = $p('ckrNovaSenha').value;
        if (nova.length < 6) return authMsg('A senha precisa ter pelo menos 6 caracteres.');
        const { error } = await sb.auth.updateUser({ password: nova });
        if (error) return authMsg('Não foi possível salvar a nova senha: ' + error.message);
        recuperando = false; history.replaceState(null, '', location.pathname); await renderConta();
        authMsg('Senha alterada com sucesso!');
      };
      $p('ckrSalvarSenha').onclick = salvar; $p('ckrNovaSenha').addEventListener('keydown', e => { if (e.key === 'Enter') salvar(); });
      return;
    }
    if (!sessao) {
      conteudo.innerHTML = `<h3>Entre ou crie sua conta</h3><p>Com sua conta, você consulta seus pedidos e acompanha cada etapa da entrega.</p>
      <div class="ckr-msg">🧾 <b>Comprou na loja da CKR e recebeu um código de pedido?</b> Crie sua conta (ou entre) aqui embaixo. Logo depois de entrar, aparece o campo para digitar o código.</div>
      <label>E-mail da conta (obrigatório)</label><input id="ckrEmail" type="email" autocomplete="email" placeholder="seuemail@exemplo.com">
      <label>Senha</label><input id="ckrSenha" type="password" autocomplete="current-password" placeholder="Mínimo de 6 caracteres">
      <div class="ckr-botoes"><button id="ckrEntrar">Entrar</button><button class="verde" id="ckrCadastrar">Criar minha conta</button><button class="sec" id="ckrRecuperar">Esqueci a senha</button></div>
      <div id="ckrAuthMsg" class="ckr-msg" hidden></div>`;
      olhinho('ckrSenha'); $p('ckrEntrar').onclick = entrar; $p('ckrCadastrar').onclick = cadastrar; $p('ckrRecuperar').onclick = recuperar;
      return;
    }
    await verificarAdmin();
    const anonimo = !!sessao.user.is_anonymous || !sessao.user.email;
    conteudo.innerHTML = `${anonimo
      ? '<div class="ckr-msg">Você está comprando <b>sem e-mail</b>. Seus pedidos ficam salvos neste aparelho. Para acompanhar de qualquer aparelho, crie uma conta abaixo (opcional).</div><label>E-mail</label><input id="ckrVincEmail" type="email" placeholder="seuemail@exemplo.com"><label>Senha</label><input id="ckrVincSenha" type="password" placeholder="Mínimo de 6 caracteres"><div class="ckr-botoes"><button class="verde" id="ckrVincular">Guardar meus pedidos numa conta</button></div><div id="ckrAuthMsg" class="ckr-msg" hidden></div>'
      : '<div class="ckr-msg">Conectado como <b>' + escapeHtml(sessao.user.email) + '</b></div>'}
      <div class="ckr-botoes"><button id="ckrAtualizar">Atualizar pedidos</button>${ehAdmin ? '<button class="verde" id="ckrAdmin">Painel CKR — Gerenciar pedidos</button><button class="verde" id="ckrAdminTaxas">Taxas do cartão</button><button class="verde" id="ckrAdminProntos">Compras da loja (códigos)</button><button class="verde" id="ckrAdminSenha">Senha de cliente</button>' : ''}<button class="sec" id="ckrSair">Sair</button></div>
      ${anonimo ? '' : `<div class="ckr-card"><b>Tem um código de pedido?</b><p>Comprou na loja da CKR? Digite o código que passamos para você e o pedido aparece aqui, com as etapas.</p><label>Código do pedido</label><input id="ckrCodigo" placeholder="Ex.: ABCD-1234" autocomplete="off" autocapitalize="characters"><div class="ckr-botoes"><button id="ckrResgatar">Buscar meu pedido</button></div><div id="ckrCodMsg" class="ckr-msg" hidden></div></div>`}
      ${anonimo ? '' : '<details class="ckr-card"><summary><b>🔑 Alterar minha senha</b></summary><label>Nova senha</label><input id="ckrTrocaS1" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres"><label>Repita a nova senha</label><input id="ckrTrocaS2" type="password" autocomplete="new-password"><div class="ckr-botoes"><button class="verde" id="ckrTrocarSenha">Salvar nova senha</button></div><div id="ckrTrocaMsg" class="ckr-msg" hidden></div></details>'}
      <div id="ckrPedidosLista"><p>Carregando seus pedidos…</p></div>`;
    $p('ckrAtualizar').onclick = listarPedidos; $p('ckrSair').onclick = sair;
    if (!anonimo && $p('ckrResgatar')) { $p('ckrResgatar').onclick = resgatarPedido; $p('ckrCodigo').addEventListener('keydown', e => { if (e.key === 'Enter') resgatarPedido(); }); }
    if (anonimo) { olhinho('ckrVincSenha'); $p('ckrVincular').onclick = vincularConta; }
    if (!anonimo && $p('ckrTrocarSenha')) { olhinho('ckrTrocaS1'); olhinho('ckrTrocaS2'); $p('ckrTrocarSenha').onclick = trocarMinhaSenha; }
    if (ehAdmin) { $p('ckrAdmin').onclick = listarTodosPedidos; $p('ckrAdminTaxas').onclick = editarTaxas; $p('ckrAdminProntos').onclick = listarProntos; $p('ckrAdminSenha').onclick = senhaCliente; }
    if (!anonimo) await buscarAutomatico();
    await listarPedidos();
  }
  /* Cliente logado troca a própria senha (ex.: depois de entrar com a senha provisória que a CKR passou) */
  async function trocarMinhaSenha() {
    const msg = $p('ckrTrocaMsg'), fala = (t, ok) => { msg.hidden = false; msg.textContent = t; msg.style.background = ok ? '#dff5e7' : '#fde2e2'; };
    const a = $p('ckrTrocaS1').value, b = $p('ckrTrocaS2').value;
    if (a.length < 6) return fala('A nova senha precisa ter pelo menos 6 caracteres.', false);
    if (a !== b) return fala('As duas senhas não são iguais. Digite de novo.', false);
    const btn = $p('ckrTrocarSenha'); btn.disabled = true;
    const { error } = await sb.auth.updateUser({ password: a });
    btn.disabled = false;
    if (error) return fala(/reauth|recent|nonce/i.test(error.message) ? 'Por segurança, saia da conta, entre de novo e tente trocar a senha em seguida.' : /same|different/i.test(error.message) ? 'A nova senha precisa ser diferente da atual.' : 'Não foi possível trocar a senha: ' + error.message, false);
    $p('ckrTrocaS1').value = ''; $p('ckrTrocaS2').value = '';
    fala('✅ Senha alterada com sucesso! Use a nova senha nos próximos acessos.', true);
  }

  /* Admin: define uma nova senha para um cliente (função ckr_admin_definir_senha), para quem não recebe o e-mail de recuperação */
  function senhaAleatoria() {
    const alfa = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', b = new Uint8Array(8);
    crypto.getRandomValues(b);
    return Array.from(b, x => alfa[x % alfa.length]).join('');
  }
  function senhaCliente() {
    const area = $p('ckrPedidosLista'); if (!ehAdmin) return;
    area.innerHTML = `<h3>Senha de cliente</h3><button class="sec" id="ckrVoltarMeus">Ver minha conta</button>
      <div class="ckr-card"><p>Use quando o cliente não recebe o e-mail de recuperação. Você define uma senha provisória e passa para ele pelo WhatsApp.</p>
        <label>E-mail da conta do cliente</label><input id="ckrSEmail" type="email" autocomplete="off" placeholder="cliente@exemplo.com">
        <label>Nova senha (mínimo 6 caracteres)</label><input id="ckrSSenha" type="text" autocomplete="off">
        <div class="ckr-botoes"><button class="sec" id="ckrSGerar">Gerar senha</button><button class="verde" id="ckrSSalvar">Definir senha do cliente</button></div>
        <div id="ckrSMsg" class="ckr-msg" hidden></div></div>`;
    $p('ckrVoltarMeus').onclick = renderConta;
    $p('ckrSSenha').value = senhaAleatoria();
    $p('ckrSGerar').onclick = () => { $p('ckrSSenha').value = senhaAleatoria(); };
    $p('ckrSSalvar').onclick = async () => {
      const msg = $p('ckrSMsg'), fala = (t, ok) => { msg.hidden = false; msg.textContent = t; msg.style.background = ok ? '#dff5e7' : '#fde2e2'; };
      const email = $p('ckrSEmail').value.trim(), senha = $p('ckrSSenha').value;
      if (!email) return fala('Digite o e-mail do cliente.', false);
      if (senha.length < 6) return fala('A senha precisa ter pelo menos 6 caracteres.', false);
      if (!confirm('Trocar a senha de ' + email + '? A senha antiga deixa de funcionar.')) return;
      const btn = $p('ckrSSalvar'); btn.disabled = true;
      const { data, error } = await sb.rpc('ckr_admin_definir_senha', { p_email: email, p_senha: senha });
      btn.disabled = false;
      if (error) return fala(/function|schema cache/i.test(error.message) ? 'Falta ativar no banco: rode o SQL_ADMIN_SENHA no Supabase.' : 'Não foi possível trocar: ' + error.message, false);
      if (data && data.erro === 'nao_encontrado') return fala('Nenhuma conta com este e-mail. Confira como o cliente se cadastrou.', false);
      if (data && data.erro === 'conta_admin') return fala('Esta é uma conta de administrador e não pode ser alterada por aqui.', false);
      if (data && data.erro === 'senha_curta') return fala('A senha precisa ter pelo menos 6 caracteres.', false);
      if (!data || !data.ok) return fala('Não foi possível trocar a senha.', false);
      const texto = 'Olá! Sua senha de acesso ao site da CKR Colchões foi redefinida.\n\nE-mail: ' + data.email + '\nSenha provisória: ' + senha + '\n\nAcesse ' + location.origin + location.pathname + ' e toque em "Minha conta / Pedidos" para entrar.';
      fala('✅ Senha definida para ' + data.email + '.\n\nSenha: ' + senha, true);
      msg.insertAdjacentHTML('afterend', '<div class="ckr-botoes"><button id="ckrSCopiar">Copiar mensagem para o cliente</button></div>');
      $p('ckrSCopiar').onclick = () => copiar(texto, 'Mensagem copiada! Cole no WhatsApp do cliente.');
    };
  }

  /* Ao abrir a conta: puxa sozinho as compras da loja cadastradas com o mesmo e-mail (função ckr_buscar_pedidos_automatico) */
  async function buscarAutomatico() {
    try {
      const { data, error } = await sb.rpc('ckr_buscar_pedidos_automatico');
      if (error || !data || !data.novos) return;
      const msg = $p('ckrCodMsg'); if (!msg) return;
      msg.hidden = false; msg.style.background = '#dff5e7';
      msg.textContent = 'Encontramos ' + (data.novos === 1 ? 'uma compra sua feita na loja' : data.novos + ' compras suas feitas na loja') + ' e já adicionamos à sua conta: ' + (data.numeros || []).join(', ');
    } catch (e) { /* recurso ainda não ativado no banco: segue normal */ }
  }

  /* ===== Admin: compras feitas na loja física (códigos, novo código, cadastrar compra) ===== */
  const fmtCod = c => String(c || '').replace(/(.{4})(?=.)/g, '$1-');
  function copiar(texto, aviso) {
    const ok = () => alert(aviso || 'Copiado!');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, () => prompt('Copie o texto abaixo:', texto));
    else prompt('Copie o texto abaixo:', texto);
  }
  /* Botão "Copiar" ao lado do número do pedido: copia só o número (ex.: CKR725496257836) para colar no Rastrear pedido */
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-cp-num]'); if (!b) return;
    const t = b.dataset.cpNum; let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; }
    catch (e) { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { /* sem cópia automática */ } }
    if (!ok) { prompt('Copie o número do pedido:', t); return; }
    b.textContent = 'Copiado ✓'; setTimeout(() => { b.textContent = 'Copiar'; }, 1500);
  });
  function msgCodigo(p, cod) {
    const link = location.origin + location.pathname;
    return 'Olá, ' + p.nome + '! Sua compra na CKR Colchões (pedido ' + p.numero + ') já pode ser acompanhada pelo site.\n\n1) Acesse ' + link + '\n2) Toque em "Minha conta / Pedidos" e crie sua conta' + (p.email ? ' (use o e-mail ' + p.email + ' e o pedido aparece sozinho)' : '') + '\n3) Se pedir, digite o código do pedido: ' + fmtCod(cod);
  }
  async function listarProntos() {
    const area = $p('ckrPedidosLista'); if (!ehAdmin) return;
    area.innerHTML = '<p>Carregando compras da loja…</p>';
    const { data, error } = await sb.rpc('ckr_admin_listar_prontos');
    if (error) { area.innerHTML = `<div class="ckr-msg">${escapeHtml(/function|schema cache/i.test(error.message) ? 'Falta ativar no banco: rode o SQL_PEDIDOS_PRONTOS_ADMIN no Supabase.' : error.message)}</div>`; return; }
    const lista = data || [];
    area.innerHTML = `<h3>Compras da loja (códigos)</h3><button class="sec" id="ckrVoltarMeus">Ver minha conta</button>
      <details class="ckr-card"><summary><b>+ Cadastrar nova compra da loja</b></summary>
        <label>Nome do cliente</label><input id="ckrPNome" autocomplete="off">
        <div class="ckr-linha"><div><label>E-mail do cliente (opcional, mas faz o pedido aparecer sozinho)</label><input id="ckrPEmail" type="email" autocomplete="off"></div><div><label>Telefone (opcional)</label><input id="ckrPTel" autocomplete="off"></div></div>
        <div class="ckr-linha"><div><label>Data da compra</label><input id="ckrPData" type="date"></div><div><label>Etapa atual</label><select id="ckrPStatus">${[...STATUS, STATUS_CANC].map(s => `<option value="${s[0]}" ${s[0] === 'pagamento_aprovado' ? 'selected' : ''}>${escapeHtml(s[1])}</option>`).join('')}</select></div></div>
        <label>Itens (um por linha): quantidade | produto | tamanho | valor unitário</label>
        <textarea id="ckrPItens" rows="4" style="width:100%;padding:11px;border:1px solid #cbd2df;border-radius:9px;font:inherit" placeholder="1 | Light D33 | 120×190×20 | 1486,69"></textarea>
        <div class="ckr-botoes"><button class="verde" id="ckrPCriar">Cadastrar e gerar código</button></div>
        <div id="ckrPMsg" class="ckr-msg" hidden></div></details>` +
      (lista.length ? lista.map(p => `<article class="ckr-card"><b>Pedido ${escapeHtml(p.numero)}</b> <button type="button" class="ckr-cp" data-cp-num="${escapeHtml(p.numero)}" title="Copiar número do pedido">Copiar</button> · ${escapeHtml(statusNome(p.status))}
        <p>${escapeHtml(p.nome)}${p.email ? ' · ' + escapeHtml(p.email) : ' · <i>sem e-mail</i>'}${p.telefone ? ' · ' + escapeHtml(p.telefone) : ''}</p>
        <p>${dataHora(p.data_compra)} · ${dinheiro(p.total)}</p>
        <details><summary><b>Ver itens e etapas (só visualização)</b></summary>${(p.itens || []).map(i => `<p>${escapeHtml(i.quantidade)}× ${escapeHtml(i.produto_nome)}${i.tamanho ? ' · ' + escapeHtml(i.tamanho) : ''} — ${dinheiro(i.valor_unitario)}</p>`).join('')}${timeline(p.status)}</details>
        ${p.resgatado
          ? `<p>✅ Já está na conta de <b>${escapeHtml(p.resgatado_email || 'cliente')}</b> (${dataHora(p.resgatado_em)}).</p><p>Código (já usado, não vale mais): <b style="font-size:18px;letter-spacing:2px">${escapeHtml(fmtCod(p.codigo))}</b></p><div class="ckr-botoes"><button class="sec" data-cp-cod="${escapeHtml(p.numero)}">Copiar código</button></div>`
          : `<p>Código: <b style="font-size:20px;letter-spacing:2px">${escapeHtml(fmtCod(p.codigo))}</b></p>
             <div class="ckr-botoes"><button data-cp-cod="${escapeHtml(p.numero)}">Copiar código</button><button data-cp-msg="${escapeHtml(p.numero)}">Copiar mensagem para o cliente</button><button class="sec" data-novo="${escapeHtml(p.numero)}">Gerar novo código</button><button class="sec" data-edit="${escapeHtml(p.numero)}">Editar e-mail/telefone</button><button class="sec" data-del="${escapeHtml(p.numero)}">Excluir</button></div>
             <label>Etapa do pedido (ainda não resgatado)</label><select data-etapa="${escapeHtml(p.numero)}">${[...STATUS, STATUS_CANC].map(x => `<option value="${x[0]}" ${normStatus(p.status) === x[0] ? 'selected' : ''}>${escapeHtml(x[1])}</option>`).join('')}</select> <button class="verde" data-etapa-salvar="${escapeHtml(p.numero)}">Salvar etapa</button>`}
        </article>`).join('') : '<p>Nenhuma compra da loja cadastrada.</p>');
    const por = n => lista.find(x => x.numero === n);
    $p('ckrVoltarMeus').onclick = renderConta;
    $p('ckrPData').value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    $p('ckrPCriar').onclick = () => criarPronto();
    area.querySelectorAll('[data-cp-cod]').forEach(b => b.onclick = () => copiar(fmtCod(por(b.dataset.cpCod).codigo), 'Código copiado!'));
    area.querySelectorAll('[data-cp-msg]').forEach(b => b.onclick = () => { const p = por(b.dataset.cpMsg); copiar(msgCodigo(p, p.codigo), 'Mensagem copiada! Cole no WhatsApp do cliente.'); });
    area.querySelectorAll('[data-novo]').forEach(b => b.onclick = async () => {
      if (!confirm('Gerar um NOVO código para o pedido ' + b.dataset.novo + '? O código antigo deixa de funcionar.')) return;
      const { data: r, error: e } = await sb.rpc('ckr_admin_novo_codigo', { p_numero: b.dataset.novo });
      if (e) return alert('Não foi possível gerar: ' + e.message);
      if (r && r.erro === 'ja_resgatado') alert('Este pedido já foi puxado para a conta ' + (r.email || '') + '. Não precisa de código.');
      else if (r && r.ok) alert('Novo código: ' + fmtCod(r.codigo));
      await listarProntos();
    });
    area.querySelectorAll('[data-edit]').forEach(b => b.onclick = async () => {
      const p = por(b.dataset.edit);
      const em = prompt('E-mail do cliente (deixe vazio para remover):', p.email || ''); if (em === null) return;
      const tel = prompt('Telefone (opcional):', p.telefone || ''); if (tel === null) return;
      const { error: e } = await sb.rpc('ckr_admin_atualizar_pronto', { p_numero: p.numero, p_email: em, p_telefone: tel });
      if (e) return alert('Não foi possível salvar: ' + e.message);
      await listarProntos();
    });
    area.querySelectorAll('[data-etapa-salvar]').forEach(b => b.onclick = async () => {
      const num = b.dataset.etapaSalvar, sel = area.querySelector('[data-etapa="' + num + '"]');
      if (!sel || !confirm('Mudar a etapa do pedido ' + num + ' para "' + statusNome(sel.value) + '"?')) return;
      const { error: e } = await sb.rpc('ckr_admin_status_pronto', { p_numero: num, p_status: sel.value });
      if (e) return alert(/function|schema cache/i.test(e.message) ? 'Falta rodar o SQL_ETAPA_COMPRA_LOJA no Supabase.' : 'Não foi possível salvar: ' + e.message);
      await listarProntos();
    });
    area.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Excluir a compra ' + b.dataset.del + '? O código deixa de existir.')) return;
      const { error: e } = await sb.rpc('ckr_admin_excluir_pronto', { p_numero: b.dataset.del });
      if (e) return alert('Não foi possível excluir: ' + e.message);
      await listarProntos();
    });
  }
  async function criarPronto() {
    const msg = $p('ckrPMsg'), fala = (t, ok) => { msg.hidden = false; msg.textContent = t; msg.style.background = ok ? '#dff5e7' : '#fde2e2'; };
    const num = v => parseFloat(String(v).trim().replace(/\./g, '').replace(',', '.'));   // 1.486,69 -> 1486.69
    const itens = [];
    for (const linha of $p('ckrPItens').value.split('\n').map(l => l.trim()).filter(Boolean)) {
      const c = linha.split('|').map(x => x.trim());
      const q = parseInt(c[0], 10), v = num(c[3]);
      if (c.length < 4 || !(q > 0) || !c[1] || isNaN(v) || v < 0) return fala('Confira a linha: "' + linha + '"\nUse: quantidade | produto | tamanho | valor', false);
      itens.push({ produto_nome: c[1], tamanho: c[2], quantidade: q, valor_unitario: v });
    }
    if (!$p('ckrPNome').value.trim()) return fala('Informe o nome do cliente.', false);
    if (!itens.length) return fala('Informe pelo menos um item.', false);
    const btn = $p('ckrPCriar'); btn.disabled = true;
    const { data, error } = await sb.rpc('ckr_admin_criar_pronto', {
      p_nome: $p('ckrPNome').value, p_email: $p('ckrPEmail').value, p_telefone: $p('ckrPTel').value,
      p_status: $p('ckrPStatus').value, p_itens: itens, p_data: $p('ckrPData').value || null
    });
    btn.disabled = false;
    if (error) return fala('Não foi possível cadastrar: ' + error.message, false);
    alert('Compra cadastrada!\nPedido: ' + data.numero + '\nCódigo: ' + fmtCod(data.codigo) + '\nTotal: ' + dinheiro(data.total));
    await listarProntos();
  }
  /* Puxa para a conta do cliente um pedido pronto da loja, usando o código que a CKR entregou (função ckr_resgatar_pedido) */
  async function resgatarPedido() {
    const msg = $p('ckrCodMsg'), cod = $p('ckrCodigo').value.trim(), btn = $p('ckrResgatar');
    const fala = (t, ok) => { msg.hidden = false; msg.textContent = t; msg.style.background = ok ? '#dff5e7' : '#fde2e2'; };
    if (cod.replace(/[^A-Za-z0-9]/g, '').length < 6) return fala('Digite o código completo que a CKR te passou.', false);
    btn.disabled = true;
    const { data, error } = await sb.rpc('ckr_resgatar_pedido', { p_codigo: cod });
    btn.disabled = false;
    if (error) return fala(/function|schema cache/i.test(error.message) ? 'Este recurso ainda não foi ativado no banco. Fale com a CKR pelo WhatsApp.' : 'Não foi possível buscar agora. Tente de novo em instantes.', false);
    if (!data || data.erro === 'nao_encontrado') return fala('Código não encontrado. Confira os caracteres ou fale com a CKR.', false);
    if (data.erro === 'ja_usado') return fala('Este código já foi usado em outra conta. Fale com a CKR pelo WhatsApp.', false);
    if (data.erro === 'login') return fala('Entre na sua conta com e-mail e senha para buscar o pedido.', false);
    fala(data.ja ? 'Este pedido já está na sua conta: ' + data.numero : 'Pedido ' + data.numero + ' adicionado à sua conta!', true);
    $p('ckrCodigo').value = '';
    await listarPedidos();
  }
  function authMsg(msg) { const el = $p('ckrAuthMsg'); if (el) { el.hidden = false; el.textContent = msg; } }
  async function entrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return authMsg('Não foi possível entrar: ' + error.message);
    sessao = data.session; preencherCliente(); await renderConta();
  }
  async function cadastrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    if (!email || password.length < 6) return authMsg('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
    if (error) return authMsg(/rate limit/i.test(error.message) ? 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente de novo, ou finalize o pedido sem e-mail.' : 'Não foi possível criar a conta: ' + error.message);
    if (data.user && data.user.identities && data.user.identities.length === 0) return authMsg('Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".');
    if (data.session) { sessao = data.session; preencherCliente(); await renderConta(); }
    else authMsg('Cadastro iniciado! Confira seu e-mail e confirme a conta. Depois volte ao site e entre com sua senha.');
  }
  async function vincularConta() {
    const email = $p('ckrVincEmail').value.trim(), password = $p('ckrVincSenha').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) return authMsg('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
    const { error } = await sb.auth.updateUser({ email, password });
    authMsg(error ? 'Não foi possível guardar: ' + error.message : 'Quase lá! Enviamos um link de confirmação para seu e-mail. Depois de confirmar, seus pedidos ficam na sua conta.');
  }
  async function recuperar() {
    const email = $p('ckrEmail').value.trim();
    if (!email) return authMsg('Digite seu e-mail para receber o link de recuperação.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    authMsg(error ? error.message : 'Enviamos as instruções de recuperação para seu e-mail.');
  }
  async function sair() { await sb.auth.signOut(); sessao = null; ehAdmin = false; await renderConta(); }
  function preencherCliente() {
    if (!sessao || typeof F === 'undefined') return;
    const m = sessao.user.user_metadata || {};
    if (!F.nome && m.nome) F.nome = m.nome;
    if (!F.email) F.email = sessao.user.email || '';
    const ids = { f_nome: F.nome, f_email: F.email };
    Object.entries(ids).forEach(([id, value]) => { const el = document.getElementById(id); if (el) el.value = value || ''; });
  }
  function timeline(status) { return trilha(status); }
  async function listarPedidos() {
    const area = $p('ckrPedidosLista'); if (!area || !sessao) return;
    area.innerHTML = '<p>Carregando seus pedidos…</p>';
    const { data, error } = await sb.from('pedidos').select('id,numero,total,status,pagamento_status,tipo_entrega,created_at').eq('cliente_id', sessao.user.id).order('created_at', { ascending: false });
    if (error) { area.innerHTML = `<div class="ckr-msg">Erro ao consultar pedidos: ${escapeHtml(error.message)}. Verifique se o SQL de instalação foi executado.</div>`; return; }
    if (!data.length) { area.innerHTML = '<div class="ckr-card">Você ainda não tem pedidos registrados. Faça sua compra pelo carrinho e finalize pelo WhatsApp.</div>'; return; }
    area.innerHTML = '<h3>Meus pedidos</h3>' + data.map(p => `<article class="ckr-card"><b>Pedido ${escapeHtml(p.numero)}</b> <button type="button" class="ckr-cp" data-cp-num="${escapeHtml(p.numero)}" title="Copiar número do pedido">Copiar</button><p>${dataHora(p.created_at)} · ${dinheiro(p.total)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p>${timeline(p.status)}<p>Pagamento: ${escapeHtml(p.pagamento_status || 'Aguardando confirmação')} · ${p.tipo_entrega === 'entrega' ? 'Entrega' : 'Retirada na loja'}</p><button class="sec" data-pedido="${p.id}">Ver detalhes</button></article>`).join('');
    area.querySelectorAll('[data-pedido]').forEach(b => b.onclick = () => detalhesPedido(b.dataset.pedido));
  }
  async function detalhesPedido(id) {
    const area = $p('ckrPedidosLista');
    const { data: p, error } = await sb.from('pedidos').select('*').eq('id', id).single();
    if (error) { area.insertAdjacentHTML('afterbegin', `<div class="ckr-msg">${escapeHtml(error.message)}</div>`); return; }
    const { data: itens } = await sb.from('pedido_itens').select('*').eq('pedido_id', id);
    const { data: hist } = await sb.from('pedido_status_historico').select('*').eq('pedido_id', id).order('criado_em');
    area.innerHTML = `<button class="sec" id="ckrVoltarLista">← Voltar aos pedidos</button><article class="ckr-card"><h3>Pedido ${escapeHtml(p.numero)} <button type="button" class="ckr-cp" data-cp-num="${escapeHtml(p.numero)}" title="Copiar número do pedido">Copiar</button></h3><p>${dataHora(p.created_at)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p>${timeline(p.status)}<h3>Itens</h3>${(itens||[]).map(i=>`<p>${i.quantidade}x ${escapeHtml(i.produto_nome)} — ${escapeHtml(i.tamanho)} · ${dinheiro(i.subtotal)}</p>`).join('')}<hr><p><b>Total: ${dinheiro(p.total)}</b></p><h3>Histórico</h3>${(hist||[]).map(h=>`<p>• ${dataHora(h.criado_em)} — ${escapeHtml(h.descricao || statusNome(h.status))}</p>`).join('')}<h3>Entrega</h3><p>${escapeHtml(p.endereco_entrega_texto || 'Retirada na loja')}</p></article>`;
    $p('ckrVoltarLista').onclick = listarPedidos;
  }
  async function listarTodosPedidos() {
    const area = $p('ckrPedidosLista'); if (!ehAdmin) return;
    area.innerHTML = '<p>Carregando pedidos da loja…</p>';
    const { data, error } = await sb.from('pedidos').select('id,numero,nome_cliente,email_cliente,total,status,pagamento_status,tipo_entrega,created_at').order('created_at', { ascending: false }).limit(150);
    if (error) { area.innerHTML = `<div class="ckr-msg">Erro no painel: ${escapeHtml(error.message)}</div>`; return; }
    area.innerHTML = `<h3>Gerenciar pedidos (últimos 150)</h3><button class="sec" id="ckrVoltarMeus">Ver minha conta</button> <button class="sec" id="ckrSyncEstoque">Sincronizar estoque com produtos.js</button>` + (data.length ? data.map(p => `<article class="ckr-card"><b>Pedido ${escapeHtml(p.numero)}</b> <button type="button" class="ckr-cp" data-cp-num="${escapeHtml(p.numero)}" title="Copiar número do pedido">Copiar</button><p>${escapeHtml(p.nome_cliente)} · ${escapeHtml(p.email_cliente)}</p><p>${dataHora(p.created_at)} · ${dinheiro(p.total)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p><label>Atualizar etapa</label><select data-status="${p.id}">${[...STATUS, STATUS_CANC].map(s=>`<option value="${s[0]}" ${normStatus(p.status)===s[0]?'selected':''}>${escapeHtml(s[1])}</option>`).join('')}</select><button class="verde" data-salvar="${p.id}">Salvar etapa</button></article>`).join('') : '<p>Nenhum pedido encontrado.</p>');
    $p('ckrVoltarMeus').onclick = renderConta;
    $p('ckrSyncEstoque').onclick = async (ev) => {
      const b = ev.target; b.disabled = true; b.textContent = 'Sincronizando…';
      try {
        const r = await sincronizarEstoqueArquivo();
        if (await carregarEstoque() && typeof estoqueAtualizado === 'function') estoqueAtualizado();
        alert(r.alterados + ' estoque(s) atualizado(s) a partir do produtos.js e ' + r.novos + ' produto(s) novo(s) cadastrado(s) na tabela.');
      } catch (e) { alert('Não foi possível sincronizar: ' + e.message); }
      b.disabled = false; b.textContent = 'Sincronizar estoque com produtos.js';
    };
    area.querySelectorAll('[data-salvar]').forEach(b => b.onclick = () => atualizarStatus(b.dataset.salvar));
  }
  async function atualizarStatus(id) {
    const select = conteudo.querySelector(`[data-status="${id}"]`); if (!select || !ehAdmin) return;
    const novo = select.value;
    if (novo === 'cancelado' && !confirm('Cancelar este pedido? Se o estoque já foi baixado, as quantidades voltam para o estoque automaticamente.')) return;
    const { error } = await sb.from('pedidos').update({ status: novo, atualizado_em: new Date().toISOString(), pagamento_status: novo === 'pagamento_aprovado' ? 'aprovado' : novo === 'cancelado' ? 'cancelado' : undefined }).eq('id', id);
    if (error) { alert((/estoque insuficiente/i.test(error.message) ? 'APROVAÇÃO BLOQUEADA\n\n' : 'Não foi possível atualizar: ') + error.message); return; }
    const { error: histError } = await sb.from('pedido_status_historico').insert({ pedido_id: id, status: novo, descricao: statusNome(novo) });
    if (histError) { alert('Etapa atualizada, mas o histórico não foi gravado: ' + histError.message); }
    await listarTodosPedidos();
  }
  function validarPedido() {
    const err = (id, msg) => { if (typeof aviso === 'function') aviso(msg); const el = document.getElementById(id); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } };
    if (F.nome.trim().split(/\s+/).filter(Boolean).length < 2) { err('f_nome','Informe o nome completo.'); return false; }
    if (String(F.cpf || '').trim() && !cpfOk(F.cpf)) { err('f_cpf','CPF inválido. Corrija ou deixe o campo em branco.'); return false; }
    if (String(F.email || '').trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(F.email.trim())) { err('f_email','E-mail inválido. Corrija ou deixe o campo em branco.'); return false; }
    if (soNum(F.tel).length < 10) { err('f_tel','Informe o telefone com DDD.'); return false; }
    const ss = F.mesmo === 'nao' ? ['', '2'] : [''];
    for (const s of ss) {
      if (soNum(F['cep'+s]).length !== 8 || !F['cid'+s]) { err('f_cep'+s,'Informe um CEP válido.'); return false; }
      if (!F['log'+s].trim()) { err('f_log'+s,'Informe o endereço.'); return false; }
      if (!F['num'+s].trim()) { err('f_num'+s,'Informe o número (ou S/N).'); return false; }
      if (!F['bairro'+s].trim()) { err('f_bairro'+s,'Informe o bairro.'); return false; }
    }
    return true;
  }
  function gerarNumero() { return 'CKR' + Date.now().toString().slice(-10) + Math.floor(Math.random()*90+10); }
  function endereco(s) { return `${F['log'+s]}, ${F['num'+s]}${F['comp'+s]?' - '+F['comp'+s]:''} - ${F['bairro'+s]} - ${F['cid'+s]}/${F['uf'+s]} - CEP ${F['cep'+s]}`; }
  async function gravarPedido() {
    const total = totalPedido(), st = statusEntrega(total), sEntrega = F.mesmo === 'sim' ? '' : '2';
    const tipo = st.ok ? 'entrega' : 'retirada';
    const enderecoEntrega = tipo === 'entrega' ? endereco(sEntrega) : 'Retirada na loja CKR Colchões — ' + LOJA.endereco;
    const numero = gerarNumero();
    const itens = cart.map(c => { const p=PRODUTOS[c.i], t=p.tamanhos[c.k], unit=novo(t[1],p); return { produto_nome:p.nome, tamanho:t[0], referencia:t[2]||'', quantidade:c.q, valor_unitario:unit, subtotal:unit*c.q }; });
    const linhas = linhasPedido();
    const resumo = resumoPag(total);
    const msg = `🔗 PEDIDO DE LINK DE PAGAMENTO — CKR COLCHÕES\nPedido nº: ${numero}\n\nOlá! Quero fechar este pedido:\n${linhas}\nTotal: ${R(total)}\nForma de pagamento escolhida: ${resumo}\n\n➡️ Por favor, me enviem o LINK DE PAGAMENTO por aqui.\n\n👤 DADOS DO CLIENTE\nNome: ${F.nome.trim()}\nCPF: ${String(F.cpf || '').trim() || 'Não informado'}\nE-mail: ${String(F.email || '').trim() || 'Não informado'}\nTelefone: ${F.tel}\nEndereço informado: ${endereco('')}\n\n${tipo==='entrega'?'🚚 ENTREGA em: '+endereco(sEntrega)+'\nPrazo: até 24h após a confirmação da compra.':'🏬 RETIRADA NA LOJA: '+LOJA.endereco}`;
    const pedido = { numero, cliente_id:sessao.user.id, nome_cliente:F.nome.trim(), cpf_cliente:String(F.cpf || '').trim() || null, email_cliente:String(F.email || '').trim(), telefone_cliente:F.tel, endereco_cliente:endereco(''), endereco_entrega_texto:enderecoEntrega, tipo_entrega:tipo, total, pagamento_escolhido:resumo, pagamento_status:'aguardando', status:'aguardando_pagamento', mensagem_whatsapp:msg };
    const { data: salvo, error } = await sb.from('pedidos').insert(pedido).select('id').single();
    if (error) throw new Error(error.message);
    const linhasItens = itens.map(i => ({ ...i, pedido_id:salvo.id }));
    const { error: itensError } = await sb.from('pedido_itens').insert(linhasItens);
    if (itensError) throw new Error('Pedido gravado, mas houve erro ao gravar os itens: ' + itensError.message);
    await sb.from('ckr_clientes').upsert({ user_id:sessao.user.id, nome:F.nome.trim(), cpf:String(F.cpf || '').trim() || null, email:String(F.email || '').trim(), telefone:F.tel, endereco:endereco(''), atualizado_em:new Date().toISOString() }, { onConflict:'user_id' });
    return { numero, msg };
  }
  /* ---- Estoque automático: lê a tabela ckr_estoque do Supabase e sobrescreve o 4º item de cada tamanho (produtos.js vira só reserva) ---- */
  /* Números de estoque como estão escritos no produtos.js (guardados ANTES de o Supabase sobrescrever) */
  const ESTOQUE_ARQUIVO = new Map();
  if (typeof PRODUTOS !== 'undefined') PRODUTOS.forEach(p => p.tamanhos.forEach(t => { if (t[2] && t[3] != null) ESTOQUE_ARQUIVO.set(String(t[2]), Number(t[3])); }));
  /* Admin: aplica no Supabase só o que MUDOU no produtos.js desde a última sincronização (base_arquivo). Vendas não são sobrescritas. */
  async function sincronizarEstoqueArquivo() {
    const { data, error } = await sb.from('ckr_estoque').select('referencia,quantidade,base_arquivo');
    if (error) throw new Error(error.message);
    const atual = new Map(data.map(r => [r.referencia, r]));
    const agora = new Date().toISOString(), lote = []; let alterados = 0, novos = 0;
    ESTOQUE_ARQUIVO.forEach((q, ref) => {
      const r = atual.get(ref);
      if (!r) { lote.push({ referencia: ref, quantidade: q, base_arquivo: q, atualizado_em: agora }); novos++; }
      else if (r.base_arquivo == null) { lote.push({ referencia: ref, quantidade: r.quantidade, base_arquivo: q, atualizado_em: agora }); }
      else if (r.base_arquivo !== q) { lote.push({ referencia: ref, quantidade: q, base_arquivo: q, atualizado_em: agora }); alterados++; }
    });
    if (lote.length) { const { error: e2 } = await sb.from('ckr_estoque').upsert(lote, { onConflict: 'referencia' }); if (e2) throw new Error(e2.message); }
    return { alterados, novos };
  }
  async function carregarEstoque() {
    try {
      if (typeof PRODUTOS === 'undefined') return false;
      const { data, error } = await sb.from('ckr_estoque').select('referencia,quantidade');
      if (error || !data || !data.length) return false;
      const m = new Map(data.map(r => [r.referencia, r.quantidade]));
      PRODUTOS.forEach(p => p.tamanhos.forEach(t => { if (m.has(t[2])) t[3] = m.get(t[2]); }));
      return true;
    } catch (e) { return false; }
  }
  /* ---- Taxas do cartão: lê a tabela ckr_taxas (parcelas, vm, ae). Se falhar ou estiver vazia/inválida, o site segue com as taxas escritas no index.html ---- */
  let taxasJson = null;
  async function carregarTaxas() {
    try {
      if (typeof TAXAS === 'undefined' || typeof taxasAtualizadas !== 'function') return false;
      if (taxasJson === null) taxasJson = JSON.stringify([TAXAS_BASE.vm, TAXAS_BASE.ae, MODO_TAXA, ANTEC]);
      const [rt, rc] = await Promise.all([
        sb.from('ckr_taxas').select('parcelas,vm,ae').order('parcelas'),
        sb.from('ckr_config').select('chave,valor').in('chave', ['modo_taxa', 'antecipacao_ativa', 'antecipacao_am'])
      ]);
      const { data, error } = rt;
      if (error || !data || !data.length) return false;
      // o site usa a posição na lista: exige parcelas 1..N sem buracos e taxas entre 0 e 99,99
      for (let i = 0; i < data.length; i++) {
        const r = data[i], a = Number(r.vm), b = Number(r.ae);
        if (r.parcelas !== i + 1 || !(a >= 0 && a < 100) || !(b >= 0 && b < 100)) return false;
      }
      const vm = data.map(r => Number(r.vm)), ae = data.map(r => Number(r.ae));
      const cfg = {}; ((rc && !rc.error && rc.data) || []).forEach(r => cfg[r.chave] = r.valor);
      const modo = (cfg.modo_taxa === 'dividir' || cfg.modo_taxa === 'somar') ? cfg.modo_taxa : MODO_TAXA;   // sem config: mantém o que o site já usa
      const amN = parseFloat(cfg.antecipacao_am);
      const antec = { on: cfg.antecipacao_ativa ? cfg.antecipacao_ativa === 'sim' : ANTEC.on, am: (amN >= 0 && amN <= 10) ? amN : ANTEC.am };
      const json = JSON.stringify([vm, ae, modo, antec]);
      if (json === taxasJson) return false;   // nada mudou
      taxasJson = json;
      taxasAtualizadas(vm, ae, modo, antec);
      return true;
    } catch (e) { return false; }
  }
  carregarTaxas();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) carregarTaxas(); });

  /* Admin: editar a tabela de taxas (Painel > Taxas do cartão). A quantidade de parcelas = quantidade de linhas. */
  async function editarTaxas() {
    const area = $p('ckrPedidosLista'); if (!ehAdmin || !area) return;
    area.innerHTML = '<p>Carregando taxas…</p>';
    const { data, error } = await sb.from('ckr_taxas').select('parcelas,vm,ae').order('parcelas');
    if (error) { area.innerHTML = `<div class="ckr-msg">Erro ao ler as taxas: ${escapeHtml(error.message)}\n\nConfira se o SQL_TAXAS.txt foi executado no Supabase.</div>`; return; }
    let linhas = (data && data.length) ? data.map(r => [Number(r.vm), Number(r.ae)]) : TAXAS.vm.map((x, i) => [x, TAXAS.ae[i]]);
    const rcfg = await sb.from('ckr_config').select('chave,valor').in('chave', ['modo_taxa', 'antecipacao_ativa', 'antecipacao_am']);
    const cfg = {}; ((rcfg && rcfg.data) || []).forEach(r => cfg[r.chave] = r.valor);
    let modo = (cfg.modo_taxa === 'dividir' || cfg.modo_taxa === 'somar') ? cfg.modo_taxa : MODO_TAXA;
    let antOn = cfg.antecipacao_ativa ? cfg.antecipacao_ativa === 'sim' : ANTEC.on;
    let antAm = cfg.antecipacao_am ? String(cfg.antecipacao_am) : String(ANTEC.am);
    const virg = (x) => String(x).replace('.', ',');
    const num = (x) => Math.round(parseFloat(String(x).replace(',', '.')) * 100) / 100;
    const msg = (t) => { const el = $p('ckrTxMsg'); if (el) { el.hidden = false; el.textContent = t; } };
    const desenha = () => {
      area.innerHTML = `<h3>Taxas do cartão de crédito</h3>
        <div class="ckr-msg">Taxa total (%) para cada número de parcelas. Para mudar a quantidade de parcelas, adicione ou remova linhas no final da tabela (o site mostra "até Nx" conforme o número de linhas).</div>
        <label for="ckrTxModo">Como a taxa é aplicada no preço</label>
        <select id="ckrTxModo"><option value="dividir"${modo === 'dividir' ? ' selected' : ''}>Dividir: valor ÷ (1 − taxa). Você recebe exatamente o valor do produto depois da taxa</option><option value="somar"${modo === 'somar' ? ' selected' : ''}>Somar: valor × (1 + taxa)</option></select>
        <label for="ckrTxAnt">Cobrar a antecipação do cliente</label>
        <select id="ckrTxAnt"><option value="nao"${!antOn ? ' selected' : ''}>Não: o cliente paga só a taxa única</option><option value="sim"${antOn ? ' selected' : ''}>Sim: somar ao preço o custo de antecipar todas as parcelas</option></select>
        <label for="ckrTxAm">Taxa de antecipação (% ao mês)</label>
        <input id="ckrTxAm" inputmode="decimal" value="${virg(antAm)}">
        <div id="ckrTxEx" class="ckr-msg"></div>
        <div style="overflow-x:auto"><table class="ckr-tx"><thead><tr><th>Parcelas</th><th>Visa / Mastercard (%)</th><th>Amex / Elo (%)</th><th>Cliente paga VM (%)</th><th>Cliente paga AE (%)</th></tr></thead><tbody>
        ${linhas.map((l, i) => `<tr><td>${i + 1}x</td><td><input inputmode="decimal" data-i="${i}" data-b="0" value="${virg(l[0])}"></td><td><input inputmode="decimal" data-i="${i}" data-b="1" value="${virg(l[1])}"></td><td class="ckr-ef" data-ef="${i}-0"></td><td class="ckr-ef" data-ef="${i}-1"></td></tr>`).join('')}
        </tbody></table></div>
        <div class="ckr-botoes"><button class="sec" id="ckrTxMais">+ Adicionar parcela</button><button class="sec" id="ckrTxMenos">− Remover última</button><button class="verde" id="ckrTxSalvar">Salvar taxas</button><button class="sec" id="ckrTxVoltar">Voltar</button></div>
        <div id="ckrTxMsg" class="ckr-msg" hidden></div>`;
      area.querySelectorAll('input[data-i]').forEach(inp => inp.oninput = () => { linhas[+inp.dataset.i][+inp.dataset.b] = inp.value; atualizaEx(); atualizaEf(); });
      const atualizaEx = () => {
        const b0 = num(linhas[0] ? linhas[0][0] : NaN), x = (b0 >= 0 && b0 < 100 ? efet(b0, 1) : NaN) / 100, el = $p('ckrTxEx');
        if (!el) return;
        if (!(x >= 0 && x < 1)) { el.textContent = ''; return; }
        const tot = Math.round((modo === 'somar' ? 1000 * (1 + x) : 1000 / (1 - x)) * 100) / 100;
        el.textContent = 'Exemplo: produto de ' + dinheiro(1000) + ' em 1x no cartão (Visa/Master) → cliente paga ' + dinheiro(tot) + '.';
      };
      $p('ckrTxModo').onchange = (ev) => { modo = ev.target.value; atualizaEx(); };
      // taxa efetiva = taxa única + custo de antecipar todas as parcelas (juros simples ao mês, pro rata), igual ao cálculo do site
      const efet = (base, n) => {
        if (!antOn) return base;
        const am = parseFloat(String(antAm).replace(',', '.')); if (!(am >= 0 && am <= 10)) return base;
        const ca = Math.min(am / 100 * ((n <= 10 ? 15 * (n + 1) : 165) / 30), 0.95);
        return Math.round((1 - (1 - base / 100) * (1 - ca)) * 10000) / 100;
      };
      const atualizaEf = () => linhas.forEach((l, i) => [0, 1].forEach(b => {
        const el = area.querySelector(`[data-ef="${i}-${b}"]`), v = num(l[b]);
        if (el) el.textContent = (v >= 0 && v < 100) ? virg(efet(v, i + 1).toFixed(2)) : '—';
      }));
      $p('ckrTxAnt').onchange = (ev) => { antOn = ev.target.value === 'sim'; atualizaEf(); atualizaEx(); };
      $p('ckrTxAm').oninput = (ev) => { antAm = ev.target.value; atualizaEf(); atualizaEx(); };
      atualizaEf(); atualizaEx();
      $p('ckrTxMais').onclick = () => { if (linhas.length >= 60) return msg('O máximo é 60 parcelas.'); linhas.push(linhas.length ? linhas[linhas.length - 1].slice() : [0, 0]); desenha(); };
      $p('ckrTxMenos').onclick = () => { if (linhas.length <= 1) return msg('Deixe pelo menos 1 parcela.'); linhas.pop(); desenha(); };
      $p('ckrTxVoltar').onclick = renderConta;
      $p('ckrTxSalvar').onclick = async (ev) => {
        const vals = linhas.map(l => [num(l[0]), num(l[1])]);
        if (vals.some(v => !(v[0] >= 0 && v[0] < 100) || !(v[1] >= 0 && v[1] < 100))) return msg('Taxa inválida. Use números de 0 a 99,99 (ex.: 4,45).');
        const am = parseFloat(String(antAm).replace(',', '.'));
        if (!(am >= 0 && am <= 10)) return msg('Taxa de antecipação inválida. Use um número de 0 a 10 (ex.: 2,19).');
        const b = ev.target; b.disabled = true; b.textContent = 'Salvando…';
        try {
          const agora = new Date().toISOString();
          const lote = vals.map((v, i) => ({ parcelas: i + 1, vm: v[0], ae: v[1], atualizado_em: agora }));
          const rc = await sb.from('ckr_config').upsert([{ chave: 'modo_taxa', valor: modo, atualizado_em: agora }, { chave: 'antecipacao_ativa', valor: antOn ? 'sim' : 'nao', atualizado_em: agora }, { chave: 'antecipacao_am', valor: String(am), atualizado_em: agora }], { onConflict: 'chave' });
          if (rc.error) throw new Error(rc.error.message + ' (rode de novo o SQL_TAXAS.txt no Supabase)');
          const r1 = await sb.from('ckr_taxas').upsert(lote, { onConflict: 'parcelas' });
          if (r1.error) throw new Error(r1.error.message);
          const r2 = await sb.from('ckr_taxas').delete().gt('parcelas', vals.length);
          if (r2.error) throw new Error(r2.error.message);
          await carregarTaxas();
          linhas = vals;
          msg('Taxas salvas. O site já está usando os novos valores (' + vals.length + ' parcelas).');
        } catch (e) { msg('Não foi possível salvar: ' + e.message); }
        b.disabled = false; b.textContent = 'Salvar taxas';
      };
    };
    desenha();
  }
  async function conferirEstoqueDoCarrinho() {
    if (!(await carregarEstoque())) return;
    for (const c of cart) {
      const p = PRODUTOS[c.i], t = p.tamanhos[c.k];
      if (t[3] != null && c.q > t[3]) {
        if (typeof estoqueAtualizado === 'function') estoqueAtualizado();
        throw new Error(t[3] <= 0 ? p.nome + ' (' + t[0] + ') acabou de esgotar. Remova do carrinho ou fale com um consultor.' : 'Estoque insuficiente de ' + p.nome + ' (' + t[0] + '): restam ' + t[3] + ' un. Ajuste a quantidade.');
      }
    }
  }
  carregarEstoque().then(ok => { if (ok && typeof estoqueAtualizado === 'function') estoqueAtualizado(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) carregarEstoque().then(ok => { if (ok && typeof estoqueAtualizado === 'function') estoqueAtualizado(); }); });
  const enviarOriginal = window.enviar;
  window.enviar = async function () {
    if (!validarPedido()) return;
    const janela = window.open('about:blank', '_blank');
    try {
      if (!sessao) {
        const { data, error } = await sb.auth.signInAnonymously();
        if (error) throw new Error('Não foi possível iniciar o pedido sem e-mail: ' + error.message);
        sessao = data.session;
      }
      if (pay === 'credito' && await carregarTaxas()) throw new Error('As taxas do cartão foram atualizadas agora. Confira o novo valor do parcelamento na tela e envie o pedido de novo.');
      await conferirEstoqueDoCarrinho();
      const pedido = await gravarPedido();
      ultimaMsg = pedido.msg;
      if (janela) janela.location.href = wa(ultimaMsg);
      else alert('Pedido ' + pedido.numero + ' registrado. O navegador bloqueou a abertura do WhatsApp; use o botão de WhatsApp na tela seguinte.');
      etapa = 3; desenhar(); $('tot').scrollTop = 0;
      window.__ckrUltimoPedido = pedido.numero;
    } catch (e) {
      if (janela) janela.close();
      alert('Não foi possível registrar o pedido. Nenhuma mensagem foi enviada.\n\n' + e.message);
    }
  };
  const fimHtmlOriginal = window.fimHtml;
  window.fimHtml = function () {
    const html = fimHtmlOriginal();
    const numero = window.__ckrUltimoPedido;
    if (!numero) return html;
    return html.replace('<div class="ico">📲</div>', '<div class="ico">📲</div><p><b>Número do pedido: ' + escapeHtml(numero) + '</b></p><p>Você pode acompanhar as etapas em <b>Minha conta / Pedidos</b> neste aparelho.</p>');
  };

  sb.auth.getSession().then(async ({ data }) => { sessao = data.session; if (sessao) preencherCliente(); avisaTopo(); });
  sb.auth.onAuthStateChange((_event, session) => {
    sessao = session; avisaTopo();
    if (_event === 'PASSWORD_RECOVERY') recuperando = true;
    if (recuperando && session && !modal.classList.contains('aberto')) abrir();   // abre direto a tela de nova senha
    else if (modal.classList.contains('aberto')) renderConta();
  });
})();
