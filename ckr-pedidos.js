/* CKR Colchões — conta do cliente, pedidos e acompanhamento por etapas.
   Mercado Pago permanece desligado nesta versão. */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://inqkztkioirknlonrfih.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_jHWCmSATCJYlRRJAetz5EA_u6xy7gOj';
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const STATUS = [
    ['aguardando_pagamento', 'Aguardando confirmação do pagamento'],
    ['pagamento_aprovado', 'Pagamento aprovado'],
    ['pedido_faturado', 'Pedido faturado'],
    ['pedido_enviado', 'Pedido enviado'],
    ['saiu_para_entrega', 'Saiu para entrega'],
    ['pedido_entregue', 'Pedido entregue']
  ];
  let sessao = null, ehAdmin = false, pedidoAtual = null;
  // true quando o cliente chegou pelo link de recuperação de senha enviado por e-mail
  let recuperando = /type=recovery/.test(location.hash + location.search);
  const $p = (id) => document.getElementById(id);
  const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dataHora = (v) => v ? new Date(v).toLocaleString('pt-BR') : '';
  const statusNome = (s) => (STATUS.find(x => x[0] === s) || [s, s || 'Em processamento'])[1];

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
  #ckrContaPainel .ckr-msg{padding:10px;border-radius:9px;background:#edf3ff;margin:10px 0;white-space:pre-wrap}
  #ckrContaPainel .ckr-card{border:1px solid #dce2ed;border-radius:12px;padding:13px;margin:10px 0;background:#fff}
  #ckrContaPainel .ckr-status{font-weight:800;color:#1e4fa3}
  #ckrContaPainel .ckr-etapas{display:flex;gap:5px;flex-wrap:wrap;margin:12px 0}
  #ckrContaPainel .ckr-etapa{font-size:11px;padding:7px 9px;border-radius:30px;background:#edf0f5;color:#647086}
  #ckrContaPainel .ckr-etapa.ok{background:#dff5e7;color:#126b36;font-weight:800}
  #ckrContaPainel .ckr-topo{display:flex;align-items:center;justify-content:space-between;gap:12px}
  #ckrContaPainel .ckr-fechar{font-size:24px;padding:3px 10px!important;background:#edf0f5!important;color:#16203a!important}
  #ckrContaPainel .ckr-senha{position:relative}
  #ckrContaPainel .ckr-senha input{padding-right:88px}
  #ckrContaPainel .ckr-senha button.ckr-olho{position:absolute;right:6px;top:50%;transform:translateY(-50%);padding:6px 10px;font-size:12px;background:#e9edf5;color:#16203a;border-radius:7px}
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
  // Botão "Mostrar/Ocultar" em todo campo de senha da janela
  function olhos() {
    conteudo.querySelectorAll('input[type="password"]').forEach(inp => {
      if (inp.parentElement.classList.contains('ckr-senha')) return;
      const w = document.createElement('div'); w.className = 'ckr-senha';
      inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ckr-olho';
      b.textContent = 'Mostrar'; b.setAttribute('aria-label', 'Mostrar senha'); w.appendChild(b);
    });
  }
  new MutationObserver(olhos).observe(conteudo, { childList: true, subtree: true });
  conteudo.addEventListener('click', e => {
    const b = e.target.closest('.ckr-olho'); if (!b) return;
    const i = b.parentElement.querySelector('input'); if (!i) return;
    const ver = i.type === 'password';
    i.type = ver ? 'text' : 'password';
    b.textContent = ver ? 'Ocultar' : 'Mostrar';
    b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
  });
  const abrir = () => { modal.classList.add('aberto'); renderConta(); };
  const fechar = () => modal.classList.remove('aberto');
  contaBtn.addEventListener('click', abrir);
  $p('ckrContaFechar').addEventListener('click', fechar);
  modal.addEventListener('click', e => { if (e.target === modal) fechar(); });

  async function verificarAdmin() {
    if (!sessao) { ehAdmin = false; return; }
    const { data, error } = await sb.from('ckr_pedidos_admins').select('user_id').eq('user_id', sessao.user.id).eq('ativo', true).maybeSingle();
    ehAdmin = !error && !!data;
  }
  async function renderConta() {
    if (recuperando && sessao) {
      conteudo.innerHTML = `<h3>Criar nova senha</h3><p>Digite a nova senha da sua conta.</p>
      <label>Nova senha</label><input id="ckrNovaSenha" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres">
      <label>Repita a nova senha</label><input id="ckrNovaSenha2" type="password" autocomplete="new-password">
      <div class="ckr-botoes"><button class="verde" id="ckrSalvarSenha">Salvar nova senha</button></div>
      <div id="ckrAuthMsg" class="ckr-msg" hidden></div>`;
      $p('ckrSalvarSenha').onclick = salvarNovaSenha;
      return;
    }
    if (!sessao) {
      conteudo.innerHTML = `<h3>Entre ou crie sua conta</h3><p>Com sua conta, você consulta seus pedidos e acompanha cada etapa da entrega.</p>
      <label>E-mail da conta (obrigatório)</label><input id="ckrEmail" type="email" autocomplete="email" placeholder="seuemail@exemplo.com">
      <label>Senha</label><input id="ckrSenha" type="password" autocomplete="current-password" placeholder="Mínimo de 6 caracteres">
      <div class="ckr-botoes"><button id="ckrEntrar">Entrar</button><button class="verde" id="ckrCadastrar">Criar minha conta</button><button class="sec" id="ckrRecuperar">Esqueci a senha</button></div>
      <div id="ckrAuthMsg" class="ckr-msg" hidden></div>`;
      $p('ckrEntrar').onclick = entrar; $p('ckrCadastrar').onclick = cadastrar; $p('ckrRecuperar').onclick = recuperar;
      return;
    }
    await verificarAdmin();
    const anonimo = !!sessao.user.is_anonymous || !sessao.user.email;
    conteudo.innerHTML = `${anonimo
      ? '<div class="ckr-msg">Você está comprando <b>sem e-mail</b>. Seus pedidos ficam salvos neste aparelho. Para acompanhar de qualquer aparelho, crie uma conta abaixo (opcional).</div><label>E-mail</label><input id="ckrVincEmail" type="email" placeholder="seuemail@exemplo.com"><label>Senha</label><input id="ckrVincSenha" type="password" placeholder="Mínimo de 6 caracteres"><div class="ckr-botoes"><button class="verde" id="ckrVincular">Guardar meus pedidos numa conta</button></div><div id="ckrAuthMsg" class="ckr-msg" hidden></div>'
      : '<div class="ckr-msg">Conectado como <b>' + escapeHtml(sessao.user.email) + '</b></div>'}
      <div class="ckr-botoes"><button id="ckrAtualizar">Atualizar pedidos</button>${ehAdmin ? '<button class="verde" id="ckrAdmin">Painel CKR — Gerenciar pedidos</button>' : ''}<button class="sec" id="ckrSair">Sair</button></div>
      <div id="ckrPedidosLista"><p>Carregando seus pedidos…</p></div>`;
    $p('ckrAtualizar').onclick = listarPedidos; $p('ckrSair').onclick = sair;
    if (anonimo) $p('ckrVincular').onclick = vincularConta;
    if (ehAdmin) $p('ckrAdmin').onclick = listarTodosPedidos;
    await listarPedidos();
  }
  function authMsg(msg) { const el = $p('ckrAuthMsg'); if (el) { el.hidden = false; el.textContent = msg; } }
  async function entrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return authMsg('Não foi possível entrar: ' + erroAmigavel(error.message));
    sessao = data.session; preencherCliente(); await renderConta();
  }
  async function cadastrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    if (!email || password.length < 6) return authMsg('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
    if (error) return authMsg(/rate limit/i.test(error.message) ? 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente de novo, ou finalize o pedido sem e-mail.' : 'Não foi possível criar a conta: ' + error.message);
    if (data.user && data.user.identities && data.user.identities.length === 0) return authMsg('Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".');
    if (data.session) { sessao = data.session; preencherCliente(); await renderConta(); }
    else avisoEmail(email, 'cadastro');
  }
  async function vincularConta() {
    const email = $p('ckrVincEmail').value.trim(), password = $p('ckrVincSenha').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) return authMsg('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
    const { error } = await sb.auth.updateUser({ email, password });
    if (error) authMsg('Não foi possível guardar: ' + erroAmigavel(error.message)); else avisoEmail(email, 'cadastro');
  }
  let _tAviso = null;
  function avisoEmail(email, tipo) {
    clearTimeout(_tAviso);
    const el = $p('ckrAuthMsg'); if (!el) return;
    const assunto = tipo === 'senha' ? 'o link para criar uma nova senha' : 'o link para confirmar sua conta';
    el.hidden = false;
    el.innerHTML = '📧 <b>Verifique seu e-mail!</b><br>Enviamos ' + assunto + ' para <b>' + escapeHtml(email) + '</b>.<br>Abra sua caixa de entrada e clique no link da mensagem.<div id="ckrAvisoSpam"></div>';
    _tAviso = setTimeout(() => {
      const a = $p('ckrAvisoSpam'); if (!a) return;
      a.innerHTML = '<hr><b>Ainda não apareceu?</b><br>• Confira a pasta de <b>Spam / Lixo eletrônico</b> e a aba <b>Promoções</b>.<br>• Veja se o e-mail está escrito certo: <b>' + escapeHtml(email) + '</b><br>• Pode levar alguns minutos para chegar.<div class="ckr-botoes"><button type="button" class="sec" id="ckrReenviar">Reenviar e-mail</button></div>';
      const b = $p('ckrReenviar'); if (!b) return;
      b.onclick = async () => {
        b.disabled = true; b.textContent = 'Enviando…';
        const r = tipo === 'senha'
          ? await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })
          : await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname } });
        if (r.error) { b.disabled = false; b.textContent = 'Reenviar e-mail'; return authMsg(erroAmigavel(r.error.message)); }
        b.textContent = 'E-mail reenviado. Aguarde alguns minutos.';
        setTimeout(() => { if (b.isConnected) { b.disabled = false; b.textContent = 'Reenviar e-mail'; } }, 60000);
      };
    }, 10000);
  }
  function erroAmigavel(m) {
    m = String(m || '');
    if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos. Se esqueceu a senha, use "Esqueci a senha".';
    if (/email not confirmed/i.test(m)) return 'Você ainda não confirmou o e-mail. Abra a mensagem que enviamos (veja também o spam) e clique no link de confirmação.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.';
    if (/same password|different from the old/i.test(m)) return 'A nova senha precisa ser diferente da anterior.';
    return m;
  }
  async function salvarNovaSenha() {
    const a = $p('ckrNovaSenha').value, b = $p('ckrNovaSenha2').value;
    if (a.length < 6) return authMsg('A senha precisa ter pelo menos 6 caracteres.');
    if (a !== b) return authMsg('As duas senhas não são iguais.');
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return authMsg('Não foi possível salvar: ' + erroAmigavel(error.message));
    recuperando = false;
    history.replaceState(null, '', location.pathname);
    await renderConta();
    const lista = $p('ckrPedidosLista');
    if (lista) lista.insertAdjacentHTML('beforebegin', '<div class="ckr-msg">Senha alterada com sucesso!</div>');
  }
  async function recuperar() {
    const email = $p('ckrEmail').value.trim();
    if (!email) return authMsg('Digite seu e-mail para receber o link de recuperação.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) authMsg(erroAmigavel(error.message)); else avisoEmail(email, 'senha');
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
  function timeline(status) {
    const idx = Math.max(0, STATUS.findIndex(x => x[0] === status));
    return `<div class="ckr-etapas">${STATUS.map((s,i) => `<span class="ckr-etapa ${i <= idx ? 'ok' : ''}">${i+1}. ${escapeHtml(s[1])}</span>`).join('')}</div>`;
  }
  async function listarPedidos() {
    const area = $p('ckrPedidosLista'); if (!area || !sessao) return;
    area.innerHTML = '<p>Carregando seus pedidos…</p>';
    const { data, error } = await sb.from('pedidos').select('id,numero,total,status,pagamento_status,tipo_entrega,created_at').eq('cliente_id', sessao.user.id).order('created_at', { ascending: false });
    if (error) { area.innerHTML = `<div class="ckr-msg">Erro ao consultar pedidos: ${escapeHtml(error.message)}. Verifique se o SQL de instalação foi executado.</div>`; return; }
    if (!data.length) { area.innerHTML = '<div class="ckr-card">Você ainda não tem pedidos registrados. Faça sua compra pelo carrinho e finalize pelo WhatsApp.</div>'; return; }
    area.innerHTML = '<h3>Meus pedidos</h3>' + data.map(p => `<article class="ckr-card"><b>Pedido ${escapeHtml(p.numero)}</b><p>${dataHora(p.created_at)} · ${dinheiro(p.total)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p>${timeline(p.status)}<p>Pagamento: ${escapeHtml(p.pagamento_status || 'Aguardando confirmação')} · ${p.tipo_entrega === 'entrega' ? 'Entrega' : 'Retirada na loja'}</p><button class="sec" data-pedido="${p.id}">Ver detalhes</button></article>`).join('');
    area.querySelectorAll('[data-pedido]').forEach(b => b.onclick = () => detalhesPedido(b.dataset.pedido));
  }
  async function detalhesPedido(id) {
    const area = $p('ckrPedidosLista');
    const { data: p, error } = await sb.from('pedidos').select('*').eq('id', id).single();
    if (error) { area.insertAdjacentHTML('afterbegin', `<div class="ckr-msg">${escapeHtml(error.message)}</div>`); return; }
    const { data: itens } = await sb.from('pedido_itens').select('*').eq('pedido_id', id);
    const { data: hist } = await sb.from('pedido_status_historico').select('*').eq('pedido_id', id).order('criado_em');
    area.innerHTML = `<button class="sec" id="ckrVoltarLista">← Voltar aos pedidos</button><article class="ckr-card"><h3>Pedido ${escapeHtml(p.numero)}</h3><p>${dataHora(p.created_at)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p>${timeline(p.status)}<h3>Itens</h3>${(itens||[]).map(i=>`<p>${i.quantidade}x ${escapeHtml(i.produto_nome)} — ${escapeHtml(i.tamanho)} · ${dinheiro(i.subtotal)}</p>`).join('')}<hr><p><b>Total: ${dinheiro(p.total)}</b></p><h3>Histórico</h3>${(hist||[]).map(h=>`<p>• ${dataHora(h.criado_em)} — ${escapeHtml(h.descricao || statusNome(h.status))}</p>`).join('')}<h3>Entrega</h3><p>${escapeHtml(p.endereco_entrega_texto || 'Retirada na loja')}</p></article>`;
    $p('ckrVoltarLista').onclick = listarPedidos;
  }
  async function listarTodosPedidos() {
    const area = $p('ckrPedidosLista'); if (!ehAdmin) return;
    area.innerHTML = '<p>Carregando pedidos da loja…</p>';
    const { data, error } = await sb.from('pedidos').select('id,numero,nome_cliente,email_cliente,total,status,pagamento_status,tipo_entrega,created_at').order('created_at', { ascending: false }).limit(150);
    if (error) { area.innerHTML = `<div class="ckr-msg">Erro no painel: ${escapeHtml(error.message)}</div>`; return; }
    area.innerHTML = `<h3>Gerenciar pedidos (últimos 150)</h3><button class="sec" id="ckrVoltarMeus">Ver minha conta</button>` + (data.length ? data.map(p => `<article class="ckr-card"><b>Pedido ${escapeHtml(p.numero)}</b><p>${escapeHtml(p.nome_cliente)} · ${escapeHtml(p.email_cliente)}</p><p>${dataHora(p.created_at)} · ${dinheiro(p.total)}</p><p class="ckr-status">${escapeHtml(statusNome(p.status))}</p><label>Atualizar etapa</label><select data-status="${p.id}">${STATUS.map(s=>`<option value="${s[0]}" ${p.status===s[0]?'selected':''}>${escapeHtml(s[1])}</option>`).join('')}</select><button class="verde" data-salvar="${p.id}">Salvar etapa</button></article>`).join('') : '<p>Nenhum pedido encontrado.</p>');
    $p('ckrVoltarMeus').onclick = renderConta;
    area.querySelectorAll('[data-salvar]').forEach(b => b.onclick = () => atualizarStatus(b.dataset.salvar));
  }
  async function atualizarStatus(id) {
    const select = conteudo.querySelector(`[data-status="${id}"]`); if (!select || !ehAdmin) return;
    const novo = select.value;
    const { error } = await sb.from('pedidos').update({ status: novo, atualizado_em: new Date().toISOString(), pagamento_status: novo === 'pagamento_aprovado' ? 'aprovado' : undefined }).eq('id', id);
    if (error) { alert('Não foi possível atualizar: ' + error.message); return; }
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

  sb.auth.getSession().then(async ({ data }) => { sessao = data.session; if (sessao) preencherCliente(); });
  sb.auth.onAuthStateChange((event, session) => {
    sessao = session;
    if (event === 'PASSWORD_RECOVERY') recuperando = true;
    if (recuperando && session) modal.classList.add('aberto');
    if (modal.classList.contains('aberto')) renderConta();
  });
})();
