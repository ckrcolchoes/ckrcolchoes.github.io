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
  let sessao = null, ehAdmin = false, pedidoAtual = null, modoRecuperacao = false;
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
  #ckrContaPainel .ckr-senha-linha{display:flex;gap:7px;align-items:stretch}
  #ckrContaPainel .ckr-senha-linha input{flex:1;min-width:0}
  #ckrContaPainel .ckr-senha-linha button{white-space:nowrap;background:#e9edf5;color:#16203a}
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

  async function verificarAdmin() {
    if (!sessao) { ehAdmin = false; return; }
    const { data, error } = await sb.from('ckr_pedidos_admins').select('user_id').eq('user_id', sessao.user.id).eq('ativo', true).maybeSingle();
    ehAdmin = !error && !!data;
  }
  async function renderConta() {
    if (!sessao) {
      conteudo.innerHTML = `<h3>Entre ou crie sua conta</h3><p>Com sua conta, você consulta seus pedidos e acompanha cada etapa da entrega.</p>
      <label>E-mail</label><input id="ckrEmail" type="email" autocomplete="email" placeholder="seuemail@exemplo.com">
      <label>Senha</label><div class="ckr-senha-linha"><input id="ckrSenha" type="password" autocomplete="current-password" placeholder="Mínimo de 6 caracteres"><button type="button" id="ckrMostrarSenha" aria-label="Mostrar senha">Mostrar</button></div>
      <div class="ckr-botoes"><button id="ckrEntrar">Entrar</button><button class="verde" id="ckrCadastrar">Criar minha conta</button><button class="sec" id="ckrRecuperar">Esqueci a senha</button></div>
      <div id="ckrAuthMsg" class="ckr-msg" hidden></div>`;
      $p('ckrEntrar').onclick = entrar; $p('ckrCadastrar').onclick = cadastrar; $p('ckrRecuperar').onclick = recuperar;
      $p('ckrMostrarSenha').onclick = () => {
        const campo = $p('ckrSenha');
        const visivel = campo.type === 'password';
        campo.type = visivel ? 'text' : 'password';
        $p('ckrMostrarSenha').textContent = visivel ? 'Ocultar' : 'Mostrar';
        $p('ckrMostrarSenha').setAttribute('aria-label', visivel ? 'Ocultar senha' : 'Mostrar senha');
      };
      if (modoRecuperacao) renderNovaSenha();
      return;
    }
    await verificarAdmin();
    conteudo.innerHTML = `<div class="ckr-msg">Conectado como <b>${escapeHtml(sessao.user.email)}</b></div>
      <div class="ckr-botoes"><button id="ckrAtualizar">Atualizar pedidos</button>${ehAdmin ? '<button class="verde" id="ckrAdmin">Painel CKR — Gerenciar pedidos</button>' : ''}<button class="sec" id="ckrSair">Sair</button></div>
      <div id="ckrPedidosLista"><p>Carregando seus pedidos…</p></div>`;
    $p('ckrAtualizar').onclick = listarPedidos; $p('ckrSair').onclick = sair;
    if (ehAdmin) $p('ckrAdmin').onclick = listarTodosPedidos;
    await listarPedidos();
  }
  function authMsg(msg) { const el = $p('ckrAuthMsg'); if (el) { el.hidden = false; el.textContent = msg; } }
  function erroAuth(e) {
    const m = String(e?.message || e || 'Erro desconhecido');
    if (/failed to fetch|fetch failed|networkerror|load failed/i.test(m))
      return 'O navegador não conseguiu conectar ao Supabase. Verifique a internet, o endereço do projeto e se o projeto está ativo. Isso não é um erro de senha.';
    if (/rate limit|too many requests|429/i.test(m))
      return 'Muitas tentativas em pouco tempo. Aguarde um pouco antes de tentar novamente.';
    if (/smtp|email|mail/i.test(m))
      return 'O Supabase recusou o envio do e-mail: ' + m + '. Verifique a configuração SMTP em Authentication > SMTP Settings.';
    return m;
  }
  async function entrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    if (!email || !password) return authMsg('Informe seu e-mail e sua senha.');
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return authMsg('Não foi possível entrar: ' + erroAuth(error));
      sessao = data.session; preencherCliente(); await renderConta();
    } catch (e) { authMsg('Falha ao tentar entrar: ' + erroAuth(e)); }
  }
  async function cadastrar() {
    const email = $p('ckrEmail').value.trim(), password = $p('ckrSenha').value;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return authMsg('Informe um e-mail válido.');
    if (password.length < 6) return authMsg('A senha precisa ter pelo menos 6 caracteres.');
    try {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) return authMsg('Não foi possível criar a conta: ' + erroAuth(error));
      if (data.session) { sessao = data.session; preencherCliente(); await renderConta(); }
      else authMsg('Solicitação de cadastro recebida. Se o Supabase estiver configurado para confirmar e-mail, confira sua caixa de entrada e o spam. Se nada chegar, o administrador precisa configurar o SMTP do Supabase.');
    } catch (e) { authMsg('Falha ao criar a conta: ' + erroAuth(e)); }
  }
  async function recuperar() {
    const email = $p('ckrEmail').value.trim();
    if (!email) return authMsg('Digite seu e-mail no campo acima para receber o link de recuperação.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return authMsg('O formato do e-mail parece inválido. Confira e tente novamente.');
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) return authMsg('Não foi possível solicitar a recuperação: ' + erroAuth(error));
      authMsg('Solicitação enviada ao serviço de e-mail. Confira a caixa de entrada, spam e lixo eletrônico. Se não chegar, o SMTP do Supabase precisa ser configurado.');
    } catch (e) { authMsg('Falha ao solicitar a recuperação: ' + erroAuth(e)); }
  }
  function renderNovaSenha() {
    conteudo.innerHTML = `<h3>Definir nova senha</h3><p>Digite sua nova senha para concluir a recuperação.</p>
      <label>Nova senha</label><div class="ckr-senha-linha"><input id="ckrNovaSenha" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres"><button type="button" id="ckrMostrarNova">Mostrar</button></div>
      <div class="ckr-botoes"><button class="verde" id="ckrSalvarNova">Salvar nova senha</button></div><div id="ckrAuthMsg" class="ckr-msg" hidden></div>`;
    $p('ckrMostrarNova').onclick = () => { const i=$p('ckrNovaSenha'),v=i.type==='password'; i.type=v?'text':'password'; $p('ckrMostrarNova').textContent=v?'Ocultar':'Mostrar'; };
    $p('ckrSalvarNova').onclick = async () => {
      const password=$p('ckrNovaSenha').value;
      if(password.length<6) return authMsg('A nova senha precisa ter pelo menos 6 caracteres.');
      try {
        const {error}=await sb.auth.updateUser({password});
        if(error) return authMsg('Não foi possível alterar a senha: '+erroAuth(error));
        modoRecuperacao=false;
        authMsg('Senha alterada com sucesso. Agora você já pode entrar com a nova senha.');
      } catch(e) { authMsg('Falha ao alterar a senha: '+erroAuth(e)); }
    };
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
    if (!cpfOk(F.cpf)) { err('f_cpf','CPF inválido. Confira os números.'); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(F.email.trim())) { err('f_email','Informe um e-mail válido.'); return false; }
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
    const msg = `🔗 PEDIDO DE LINK DE PAGAMENTO — CKR COLCHÕES\nPedido nº: ${numero}\n\nOlá! Quero fechar este pedido:\n${linhas}\nTotal: ${R(total)}\nForma de pagamento escolhida: ${resumo}\n\n➡️ Por favor, me enviem o LINK DE PAGAMENTO por aqui.\n\n👤 DADOS DO CLIENTE\nNome: ${F.nome.trim()}\nCPF: ${F.cpf}\nE-mail: ${F.email.trim()}\nTelefone: ${F.tel}\nEndereço informado: ${endereco('')}\n\n${tipo==='entrega'?'🚚 ENTREGA em: '+endereco(sEntrega)+'\nPrazo: até 24h após a confirmação da compra.':'🏬 RETIRADA NA LOJA: '+LOJA.endereco}`;
    const pedido = { numero, cliente_id:sessao.user.id, nome_cliente:F.nome.trim(), cpf_cliente:F.cpf, email_cliente:F.email.trim(), telefone_cliente:F.tel, endereco_cliente:endereco(''), endereco_entrega_texto:enderecoEntrega, tipo_entrega:tipo, total, pagamento_escolhido:resumo, pagamento_status:'aguardando', status:'aguardando_pagamento', mensagem_whatsapp:msg };
    const { data: salvo, error } = await sb.from('pedidos').insert(pedido).select('id').single();
    if (error) throw new Error(error.message);
    const linhasItens = itens.map(i => ({ ...i, pedido_id:salvo.id }));
    const { error: itensError } = await sb.from('pedido_itens').insert(linhasItens);
    if (itensError) throw new Error('Pedido gravado, mas houve erro ao gravar os itens: ' + itensError.message);
    await sb.from('ckr_clientes').upsert({ user_id:sessao.user.id, nome:F.nome.trim(), cpf:F.cpf, email:F.email.trim(), telefone:F.tel, endereco:endereco(''), atualizado_em:new Date().toISOString() }, { onConflict:'user_id' });
    return { numero, msg };
  }
  const enviarOriginal = window.enviar;
  window.enviar = async function () {
    if (!validarPedido()) return;
    if (!sessao) { abrir(); authMsg('Para registrar e acompanhar este pedido, entre ou crie sua conta. Depois volte ao carrinho e toque em finalizar novamente.'); return; }
    const janela = window.open('about:blank', '_blank');
    try {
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
    return html.replace('<div class="ico">📲</div>', '<div class="ico">📲</div><p><b>Número do pedido: ' + escapeHtml(numero) + '</b></p><p>Você também pode acompanhar as etapas em <b>Minha conta / Pedidos</b>.</p>');
  };

  sb.auth.getSession().then(async ({ data }) => { sessao = data.session; if (sessao) preencherCliente(); });
  sb.auth.onAuthStateChange((_event, session) => {
    sessao = session;
    if (_event === 'PASSWORD_RECOVERY') {
      modoRecuperacao = true;
      if (modal.classList.contains('aberto')) renderNovaSenha();
      else abrir();
      return;
    }
    if (modal.classList.contains('aberto') && !modoRecuperacao) renderConta();
  });
})();
