// Equipe e acessos: ativar contas, definir papel, % de comissão e o que cada pessoa vê em cada seção
import { auth, painel } from '../../api.js';
import { h, raw, $ } from '../../html.js';
import { ROT, opcoes, toast, modal, carregando, vazio, erroBloco, iniciais } from '../ui.js';

const DESCRICAO = {
  admin: 'Tudo, inclusive equipe, produtos, site, estoque e comissões.',
  gerente: 'Igual ao administrador.',
  vendedor: 'Vendas, CRM, agenda e as próprias metas. Não altera produtos, estoque nem site.',
  entregador: 'Agenda de entregas: conclui e muda status. Vê o estoque.',
  leitura: 'Vê tudo, não altera nada (ex.: contador, sócio).',
  parceiro: 'Só Tráfego e campanhas, em modo leitura e sem dados de clientes (ex.: agência de tráfego).'
};

// Seções controláveis e o padrão de cada papel (espelha acesso_padrao no banco)
const SECOES = [
  ['inicio', 'Visão geral'], ['fechamento', 'Fechamento do mês'], ['trafego', 'Tráfego'], ['vendas', 'Vendas'], ['orcamentos', 'Orçamentos'], ['crm', 'CRM e leads'],
  ['entregas', 'Entregas'], ['estoque', 'Estoque'], ['metas', 'Metas'], ['produtos', 'Produtos'], ['site', 'Site']
];
const NIVEIS = { nenhum: 'Não vê', ver: 'Vê', editar: 'Vê e edita' };
const PADRAO = {
  vendedor: { inicio: 'ver', vendas: 'editar', orcamentos: 'editar', crm: 'editar', entregas: 'editar', estoque: 'ver', metas: 'ver' },
  entregador: { entregas: 'editar', estoque: 'ver' },
  leitura: Object.fromEntries(SECOES.map(([k]) => [k, 'ver'])),
  parceiro: { trafego: 'ver' }
};
const padraoDe = (papel, secao) => (['admin', 'gerente'].includes(papel) ? 'editar' : (PADRAO[papel] || {})[secao] || 'nenhum');

export default async function equipe(el, ctx) {
  el.innerHTML = String(h`
    <div class="cabeca"><div><h1>Equipe e acessos</h1><p>Toda conta nova nasce sem acesso. Ative aqui e escolha o papel.</p></div></div>
    <div class="row">
      <div class="card" style="flex:2 1 560px" data-lista>${carregando()}</div>
      <aside class="card pilha" style="flex:1 1 280px"><span class="rot">Como adicionar alguém</span>
        <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:13px">
          <li>No Supabase, abra <strong class="clr">Authentication → Users → Add user</strong> e convide pelo e-mail.</li>
          <li>A pessoa recebe o convite e cria a senha.</li>
          <li>Ela aparece aqui como <em>inativa</em>: escolha o papel e ative.</li>
        </ol>
        <span class="rot" style="margin-top:8px">O que cada papel pode fazer</span>
        <ul class="lst">${Object.entries(DESCRICAO).map(([k, t]) => h`<li style="flex-direction:column;align-items:flex-start;gap:2px"><span class="clr" style="font-weight:600">${ROT.papeis[k]}</span><span class="mut">${t}</span></li>`)}</ul>
      </aside>
    </div>
    <div class="card" data-permissoes id="permissoes" style="margin-top:16px"></div>`);
  const lista = $('[data-lista]', el);
  const blocoPerm = $('[data-permissoes]', el);
  let pessoas = [];

  async function carregar() {
    try { pessoas = await ctx.equipe(true); render(); } catch (err) { lista.innerHTML = String(erroBloco(err)); }
  }
  function render() {
    lista.innerHTML = String(pessoas.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th>Pessoa</th><th>Papel</th><th class="r">Comissão (%)</th><th>Acesso</th><th></th></tr></thead><tbody>
      ${pessoas.map((p) => { const eu = p.id === ctx.perfil.id; return h`<tr data-id="${p.id}">
        <td><span style="display:flex;gap:12px;align-items:center"><span class="avatar ${p.ativo ? '' : 'az'}">${iniciais(p.nome || p.email)}</span><span>
          <input class="inp" data-campo="nome" value="${p.nome || ''}" placeholder="Nome" style="height:36px;width:200px" aria-label="Nome">
          <span class="sub">${p.email || ''}${eu ? ' · você' : ''}</span>
          ${eu || p.papel !== 'admin' || ctx.perfil.papel === 'admin' ? h`<button type="button" class="lnk" data-senha style="font-size:12px">Trocar senha</button>` : ''}</span></span></td>
        <td><select class="inp" data-campo="papel" style="height:36px;width:auto" ${eu ? raw('disabled title="Você não pode mudar o próprio papel"') : ''}>${opcoes(ROT.papeis, p.papel)}</select></td>
        <td class="r"><input class="inp" data-campo="comissao_percentual" type="number" step="0.1" min="0" max="100" value="${p.comissao_percentual ?? ''}" placeholder="padrão" style="height:36px;width:100px" ${['admin', 'gerente', 'vendedor'].includes(p.papel) ? '' : raw('disabled')}></td>
        <td><button type="button" class="sw" role="switch" data-ativo aria-checked="${String(p.ativo)}" ${eu ? raw('disabled') : ''}><span>${p.ativo ? 'Ativo' : 'Inativo'}</span><span class="trk"></span></button></td>
        <td>${['admin', 'gerente'].includes(p.papel) ? h`<span class="mut" style="font-size:12px">Acesso total</span>` : h`<button type="button" class="lnk" data-ver-perm="${p.id}">O que vê</button>`}</td>
      </tr>`; })}</tbody></table></div>` : vazio('Nenhuma conta ainda.'));
    renderPermissoes();
  }

  function renderPermissoes() {
    const outros = pessoas.filter((p) => !['admin', 'gerente'].includes(p.papel));
    blocoPerm.innerHTML = String(h`
      <div class="hd"><div><span class="rot">O que cada pessoa vê</span>
        <p class="mut" style="margin:4px 0 0;font-size:13px">O papel define o padrão. Mude uma seção para liberar ou bloquear só para aquela pessoa. Administrador e gerente veem e editam tudo.</p></div></div>
      ${outros.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th>Pessoa</th>${SECOES.map(([, n]) => h`<th>${n}</th>`)}</tr></thead><tbody>
        ${outros.map((p) => { const perm = p.permissoes || {}; return h`<tr data-perm="${p.id}">
          <td><span class="clr" style="font-weight:600">${p.nome || p.email}</span><span class="sub">${ROT.papeis[p.papel] || p.papel}${p.ativo ? '' : ' · inativo'}</span></td>
          ${SECOES.map(([k]) => { const pad = padraoDe(p.papel, k); const atual = perm[k] || ''; return h`<td><select class="inp" data-secao="${k}" style="height:34px;width:auto;font-size:12px${atual ? ';border-color:var(--ouro, #C9A65A)' : ''}" aria-label="${k}">
            <option value="" ${atual ? '' : raw('selected')}>Padrão: ${NIVEIS[pad]}</option>
            ${Object.entries(NIVEIS).map(([v, t]) => h`<option value="${v}" ${atual === v ? raw('selected') : ''}>${t}</option>`)}
          </select></td>`; })}
        </tr>`; })}</tbody></table></div>` : vazio('Só há administradores na equipe.')}`);
  }

  blocoPerm.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-secao]');
    if (!sel) return;
    const id = sel.closest('[data-perm]').dataset.perm;
    const p = pessoas.find((x) => x.id === id);
    const perm = { ...(p.permissoes || {}) };
    if (sel.value) perm[sel.dataset.secao] = sel.value; else delete perm[sel.dataset.secao];
    salvar(id, { permissoes: Object.keys(perm).length ? perm : null }, 'Permissão atualizada. Vale no próximo acesso da pessoa.');
  });

  async function trocarSenha(p) {
    const eu = p.id === ctx.perfil.id;
    const nome = p.nome || p.email;
    const ok = await modal({
      titulo: eu ? 'Trocar minha senha' : `Trocar senha de ${nome}`,
      confirmar: 'Trocar senha', largura: 440,
      corpo: h`
        <input type="text" name="usuario" value="${p.email || ''}" autocomplete="username" hidden>
        ${eu ? h`<label class="lbl">Senha atual<input class="inp" name="atual" type="password" autocomplete="current-password"></label>`
          : h`<p class="mut" style="margin:0;font-size:13px">A senha antiga para de funcionar. Passe a nova para ${nome} por um canal seguro.</p>`}
        <label class="lbl">Nova senha (mínimo 8 caracteres)<input class="inp" name="s1" type="password" autocomplete="new-password"></label>
        <label class="lbl">Repita a nova senha<input class="inp" name="s2" type="password" autocomplete="new-password"></label>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" data-mostrar> Mostrar senha</label>`,
      aoAbrir: (form) => {
        $('[data-mostrar]', form).addEventListener('change', (e) => {
          ['atual', 's1', 's2'].forEach((n) => { if (form.elements[n]) form.elements[n].type = e.target.checked ? 'text' : 'password'; });
        });
        form.elements[eu ? 'atual' : 's1'].focus();
      },
      aoConfirmar: async (f) => {
        const atual = f.get('atual'), s1 = f.get('s1');
        if (eu && !atual) throw new Error('Digite a senha atual.');
        if (s1.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (s1 !== f.get('s2')) throw new Error('As duas senhas não são iguais.');
        if (eu) await auth.trocarMinhaSenha(atual, s1); else await painel.trocarSenha(p.id, s1);
        return true;
      }
    });
    if (ok) toast(eu ? 'Sua senha foi trocada.' : `Senha de ${nome} trocada.`, 'ok');
  }

  async function salvar(id, campos, msg = 'Salvo.') {
    try { const r = await painel.salvarPerfil(id, campos); Object.assign(pessoas.find((p) => p.id === id), r); render(); toast(msg, 'ok'); } catch (err) { toast(err.message, 'erro'); render(); }
  }
  lista.addEventListener('click', (e) => {
    const vp = e.target.closest('[data-ver-perm]');
    if (vp) { const linha = blocoPerm.querySelector(`[data-perm="${vp.dataset.verPerm}"]`); (linha || blocoPerm).scrollIntoView({ behavior: 'smooth', block: 'center' }); linha?.classList.add('destaque'); setTimeout(() => linha?.classList.remove('destaque'), 1600); return; }
    const ts = e.target.closest('[data-senha]');
    if (ts) { trocarSenha(pessoas.find((p) => p.id === ts.closest('[data-id]').dataset.id)); return; }
    const s = e.target.closest('[data-ativo]');
    if (!s || s.disabled) return;
    const id = s.closest('[data-id]').dataset.id;
    const ativo = s.getAttribute('aria-checked') !== 'true';
    salvar(id, { ativo }, ativo ? 'Acesso liberado.' : 'Acesso bloqueado.');
  });
  lista.addEventListener('change', (e) => {
    const campo = e.target.dataset.campo;
    if (!campo) return;
    const id = e.target.closest('[data-id]').dataset.id;
    let v = e.target.value.trim();
    if (campo === 'comissao_percentual') v = v === '' ? null : Number(v);
    if (campo === 'nome' && !v) return toast('O nome não pode ficar vazio.', 'erro');
    salvar(id, { [campo]: v });
  });
  await carregar();
}
