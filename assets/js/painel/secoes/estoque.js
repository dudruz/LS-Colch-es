// Estoque: matriz produto × tamanho, ajustes, o que pedir, pedidos à fábrica e movimentações
import { painel, fmt } from '../../api.js';
import { h, raw, $, $$, debounce } from '../../html.js';
import { icp, ROT, toast, modal, confirmar, carregando, vazio, erroBloco } from '../ui.js';
import { abaTrocas, novaTroca } from '../trocas.js?v=20261217f';

const PASSOS = ['pedido', 'faturado', 'em_transito', 'recebido'];
const EM_ROTA = ['pedido', 'faturado', 'em_transito'];
const hojeISO = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const dataCurta = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');

export default async function estoque(el, ctx) {
  if (typeof ctx.pode.editar !== 'function') ctx.pode = { ...ctx.pode, ver: () => true, editar: () => !!(ctx.pode.admin || ctx.pode.vender) }; // compatível com app.js antigo em cache
  const abas = ['comprar', 'pedidos', 'trocas', 'movimentos', ...(ctx.pode.admin ? ['split'] : [])];
  const aba = abas.includes(ctx.params[0]) ? ctx.params[0] : 'matriz';
  el.innerHTML = String(h`
    <div class="cabeca"><div><h1>Estoque</h1><p>Disponível = em estoque menos o que já está reservado em vendas a entregar e o que está travado em troca (*).</p></div>
      ${ctx.pode.editar('estoque') ? h`<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-acao="troca">${icp.troca(18)} Nova troca</button><button class="btn btn-g" data-acao="pedido">${icp.mais()} Pedido à fábrica</button></div>` : ''}</div>
    <div class="seg" role="tablist">
      ${[['matriz', 'Estoque por tamanho'], ['comprar', 'O que pedir'], ['pedidos', 'Pedidos à fábrica'], ['trocas', 'Trocas'], ['movimentos', 'Movimentações'], ...(ctx.pode.admin ? [['split', 'Saldo Split']] : [])].map(([k, t]) => h`<a class="sb" role="tab" href="#/estoque${k === 'matriz' ? '' : '/' + k}" aria-selected="${String(aba === k)}" style="display:inline-flex;align-items:center;text-decoration:none">${t}</a>`)}
    </div>
    <div data-corpo class="pilha" style="gap:22px">${carregando()}</div>`);
  const corpo = $('[data-corpo]', el);
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-acao="pedido"]')) novoPedido(ctx, () => ctx.ir('#/estoque/pedidos'));
    if (e.target.closest('[data-acao="troca"]')) {
      if (aba === 'trocas') { $('[data-nova]', el)?.click(); return; } // a aba já recarrega a lista
      if (await novaTroca(ctx)) ctx.ir('#/estoque/trocas');
    }
  });
  if (aba === 'comprar') return comprar(corpo, ctx);
  if (aba === 'pedidos') return pedidos(corpo, ctx);
  if (aba === 'trocas') return abaTrocas(corpo, ctx);
  if (aba === 'movimentos') return movimentos(corpo);
  if (aba === 'split') return abaSplit(corpo, ctx);
  return matriz(corpo, ctx);
}

// ---------------------------------------------------------------------
async function matriz(corpo, ctx) {
  const f = { categoria: '', alertas: false, busca: '' };
  let linhas = [];
  async function carregar() {
    try { linhas = await painel.estoque.matriz(); render(); } catch (err) { corpo.innerHTML = String(erroBloco(err)); }
  }
  function render() {
    const ativas = linhas.filter((l) => l.ativo);
    const tamanhos = [...new Map(ativas.sort((a, b) => a.tamanho_ordem - b.tamanho_ordem).map((l) => [l.tamanho_codigo, l.tamanho])).entries()];
    const categorias = [...new Set(ativas.map((l) => l.categoria).filter(Boolean))];
    const termo = f.busca.trim().toLowerCase();
    const porProduto = new Map();
    ativas.forEach((l) => {
      if (f.categoria && l.categoria !== f.categoria) return;
      if (termo && !(`${l.produto} ${l.codigo || ''}`).toLowerCase().includes(termo)) return;
      if (!porProduto.has(l.produto_id)) porProduto.set(l.produto_id, { nome: l.produto, codigo: l.codigo, categoria: l.categoria, cel: {} });
      porProduto.get(l.produto_id).cel[l.tamanho_codigo] = l;
    });
    let produtos = [...porProduto.values()];
    if (f.alertas) produtos = produtos.filter((p) => Object.values(p.cel).some((c) => c.nivel !== 'ok'));
    const zerados = ativas.filter((l) => l.nivel === 'zerado').length;
    const baixos = ativas.filter((l) => l.nivel === 'baixo').length;

    corpo.innerHTML = String(h`
      <div class="gk">
        <div class="card kpi"><span class="rot">Unidades em estoque</span><span class="num">${ativas.reduce((a, l) => a + l.quantidade, 0)}${ativas.some((l) => l.em_troca) ? h`<span class="alerta-txt" title="Inclui itens travados em troca">*</span>` : ''}</span></div>
        <div class="card kpi"><span class="rot">Reservadas</span><span class="num">${ativas.reduce((a, l) => a + l.reservado, 0)}</span></div>
        <div class="card kpi"><span class="rot">Travadas em troca *</span><span class="num">${ativas.reduce((a, l) => a + (l.em_troca || 0), 0)}</span></div>
        <div class="card kpi"><span class="rot">A caminho (pedidos à fábrica)</span><span class="num">${ativas.reduce((a, l) => a + (l.a_caminho || 0), 0)}</span></div>
        <div class="card kpi"><span class="rot">Abaixo do mínimo</span><span class="num ${baixos ? 'alerta-txt' : ''}">${baixos}</span></div>
        <div class="card kpi"><span class="rot">Zerados</span><span class="num ${zerados ? 'alerta-txt' : ''}">${zerados}</span></div>
      </div>
      <div class="card pilha">
        <div class="hd">
          <div class="chips"><button class="chip" data-cat="" aria-pressed="${String(!f.categoria)}">Todas</button>${categorias.map((c) => h`<button class="chip" data-cat="${c}" aria-pressed="${String(f.categoria === c)}">${c}</button>`)}</div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <label class="busca"><span class="sr">Buscar</span>${icp.busca()}<input class="inp" type="search" data-busca value="${f.busca}" placeholder="Produto ou código" style="width:200px"></label>
            <button type="button" class="sw" role="switch" aria-checked="${String(f.alertas)}" data-alertas><span>Só alertas</span><span class="trk"></span></button>
          </div>
        </div>
        ${produtos.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th>Produto</th>${tamanhos.map(([cod, nome]) => h`<th class="r" title="${nome}">${cod}</th>`)}<th class="r">Total</th></tr></thead><tbody>
          ${produtos.map((p) => h`<tr><td><span class="clr">${p.nome}</span><span class="sub">${[p.codigo, p.categoria].filter(Boolean).join(' · ')}</span></td>
            ${tamanhos.map(([cod]) => { const c = p.cel[cod]; return c ? h`<td class="r"><button type="button" class="cel ${c.nao_repor ? 'lv-nr' : 'lv-' + c.nivel}" data-var="${c.variacao_id}" title="${c.quantidade} em estoque · ${c.reservado} reservado(s)${c.em_troca ? ` · ${c.em_troca} travado(s) em troca` : ''} · ${c.nao_repor ? 'não repor' : 'mínimo ' + c.minimo}${c.a_caminho ? ` · ${c.a_caminho} a caminho${c.proxima_previsao ? ' (previsão ' + dataCurta(c.proxima_previsao) + ')' : ''}` : ''}" ${ctx.pode.editar('estoque') ? '' : raw('tabindex="-1"')}>${c.disponivel}${c.em_troca ? '*' : ''}</button>${c.a_caminho ? h`<span class="sub" style="color:var(--azul,#2563eb);white-space:nowrap" title="A caminho">+${c.a_caminho}${c.proxima_previsao ? ' · ' + dataCurta(c.proxima_previsao) : ''}</span>` : ''}</td>` : h`<td class="r"><span class="cel lv-na">—</span></td>`; })}
            <td class="r clr">${Object.values(p.cel).reduce((a, c) => a + c.disponivel, 0)}${Object.values(p.cel).some((c) => c.em_troca) ? '*' : ''}</td></tr>`)}
        </tbody></table></div>` : vazio(f.alertas ? 'Nenhum item abaixo do mínimo.' : 'Nenhum produto encontrado.')}
        <div class="legenda"><span><span class="cel lv-ok" style="cursor:default">4</span> ok</span><span><span class="cel lv-baixo" style="cursor:default">1</span> abaixo do mínimo</span><span><span class="cel lv-zerado" style="cursor:default">0</span> zerado ou negativo (vendido sem estoque)</span><span><span class="cel lv-nr" style="cursor:default">1</span> não repor (vende até acabar, fora do "O que pedir")</span><span style="color:var(--azul,#2563eb)">+2 · 28/11 = a caminho e previsão de chegada</span><span><span class="cel lv-ok" style="cursor:default">1*</span> tem item travado em troca (não pode vender até o novo chegar)</span>${ctx.pode.editar('estoque') ? h`<span class="mut">Clique no número para ajustar.</span>` : ''}</div>
      </div>`);
  }
  corpo.addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { f.categoria = cat.dataset.cat; return render(); }
    if (e.target.closest('[data-alertas]')) { f.alertas = !f.alertas; return render(); }
    const cel = e.target.closest('[data-var]');
    if (cel && ctx.pode.editar('estoque')) { const l = linhas.find((x) => x.variacao_id === cel.dataset.var); if (l && (await ajustar(l))) carregar(); }
  });
  corpo.addEventListener('input', debounce((e) => { if (e.target.matches('[data-busca]')) { f.busca = e.target.value; render(); $('[data-busca]', corpo)?.focus(); const i = $('[data-busca]', corpo); if (i) i.setSelectionRange(i.value.length, i.value.length); } }, 300));
  await carregar();
}

async function ajustar(l) {
  return modal({
    titulo: `${l.produto} · ${l.tamanho}`, confirmar: 'Salvar',
    corpo: h`<div class="gk" style="grid-template-columns:repeat(3,1fr)">
        <div><span class="rot">Em estoque</span><div class="num" style="font-size:30px">${l.quantidade}</div></div>
        <div><span class="rot">Reservado</span><div class="num" style="font-size:30px">${l.reservado}</div></div>
        <div><span class="rot">Disponível</span><div class="num" style="font-size:30px">${l.disponivel}${l.em_troca ? '*' : ''}</div></div></div>
      ${l.em_troca ? h`<p class="alerta-txt" style="margin:0;font-size:13px">* ${l.em_troca} unidade(s) travada(s) em troca com a fábrica: contam no estoque, mas não podem ser vendidas. <a class="lnk" href="#/estoque/trocas">Ver trocas</a></p>` : ''}
      <div class="g2">
        <label class="lbl">Movimento<select class="inp" name="tipo"><option value="1">Entrada (+)</option><option value="-1">Saída / perda (−)</option></select></label>
        <label class="lbl">Quantidade<input class="inp" name="qtd" type="number" min="0" value="0"></label>
        <label class="lbl" style="grid-column:1/-1">Motivo<input class="inp" name="motivo" placeholder="Ex.: contagem, avaria, devolução, mostruário" maxlength="200"></label>
        <label class="lbl">Estoque mínimo<input class="inp" name="minimo" type="number" min="0" value="${l.minimo}"></label>
        <label class="lbl" style="grid-column:1/-1;display:flex;gap:10px;align-items:flex-start;cursor:pointer">
          <input type="checkbox" name="nao_repor" ${l.nao_repor ? raw('checked') : ''} style="margin-top:3px">
          <span><span class="clr">Não repor</span><span class="sub" style="display:block">Vende o que tem e não pede mais à fábrica. Sai da lista "O que pedir" e dos alertas de estoque baixo.</span></span>
        </label>
      </div>`,
    async aoConfirmar(f) {
      const qtd = Number(f.get('qtd')) || 0;
      const minimo = Number(f.get('minimo'));
      if (qtd < 0) throw new Error('Quantidade inválida.');
      if (qtd > 0) {
        if (!String(f.get('motivo') || '').trim()) throw new Error('Informe o motivo do ajuste.');
        await painel.estoque.ajustar(l.variacao_id, qtd * Number(f.get('tipo')), String(f.get('motivo')).trim());
      }
      if (Number.isFinite(minimo) && minimo !== l.minimo) await painel.estoque.definirMinimo(l.variacao_id, minimo);
      const naoRepor = f.get('nao_repor') === 'on';
      if (naoRepor !== !!l.nao_repor) await painel.estoque.definirNaoRepor(l.variacao_id, naoRepor);
      toast('Estoque atualizado.', 'ok');
    }
  });
}

// Compra em caixa fechada: arredonda para cima até o múltiplo da caixa (ex.: travesseiros de 12 em 12).
const emCaixas = (l, n) => { const m = Math.max(1, Number(l.multiplo_compra) || 1); return n > 0 ? Math.ceil(n / m) * m : 0; };

// ---------------------------------------------------------------------
// O que pedir: o que precisa ser comprado, já descontando o que está a caminho.
// Itens marcados "não repor" ficam de fora.
// Sugestão = estoque mínimo + vendas dos últimos 30 dias − disponível − a caminho,
// arredondada para cima até a caixa fechada quando o produto é comprado em caixa.
async function comprar(corpo, ctx) {
  const f = { categoria: '' };
  let linhas = [];
  const qtdEditada = new Map();
  const marcados = new Set();
  const sugestao = (l) => emCaixas(l, Math.max(0, (l.minimo || 0) + (l.vendidos_30d || 0) - l.disponivel - (l.a_caminho || 0)));
  async function carregar() {
    try {
      linhas = (await painel.estoque.matriz()).filter((l) => l.ativo && !l.nao_repor && sugestao(l) > 0);
      // primeiro o que já foi vendido sem estoque, depois a maior sugestão
      linhas.sort((a, b) => Number(b.disponivel < 0) - Number(a.disponivel < 0) || sugestao(b) - sugestao(a) || a.produto.localeCompare(b.produto));
      linhas.forEach((l) => marcados.add(l.variacao_id));
      render();
    } catch (err) { corpo.innerHTML = String(erroBloco(err)); }
  }
  const qtd = (l) => (qtdEditada.has(l.variacao_id) ? qtdEditada.get(l.variacao_id) : sugestao(l));
  function visiveis() { return linhas.filter((l) => !f.categoria || l.categoria === f.categoria); }
  function render() {
    const lista = visiveis();
    const categorias = [...new Set(linhas.map((l) => l.categoria).filter(Boolean))];
    const semEstoque = linhas.filter((l) => l.disponivel < 0);
    const selecionados = lista.filter((l) => marcados.has(l.variacao_id) && qtd(l) > 0);
    corpo.innerHTML = String(h`
      <div class="gk">
        <div class="card kpi"><span class="rot">Itens para pedir</span><span class="num">${linhas.length}</span></div>
        <div class="card kpi"><span class="rot">Peças sugeridas</span><span class="num">${linhas.reduce((a, l) => a + qtd(l), 0)}</span></div>
        <div class="card kpi"><span class="rot">Vendidos sem estoque</span><span class="num ${semEstoque.length ? 'alerta-txt' : ''}">${semEstoque.length}</span></div>
      </div>
      <div class="card pilha">
        <div class="hd">
          <div class="chips"><button class="chip" data-cat="" aria-pressed="${String(!f.categoria)}">Todas</button>${categorias.map((c) => h`<button class="chip" data-cat="${c}" aria-pressed="${String(f.categoria === c)}">${c}</button>`)}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn" data-csv>Baixar lista (CSV)</button>
            ${ctx.pode.editar('estoque') ? h`<button class="btn btn-g" data-pedir ${selecionados.length ? '' : raw('disabled')}>${icp.mais()} Criar pedido com ${selecionados.length} item(ns)</button>` : ''}
          </div>
        </div>
        <p class="mut" style="margin:0;font-size:13px">Sugestão = estoque mínimo + vendas dos últimos 30 dias − disponível − o que já está a caminho (produtos comprados em caixa são arredondados para a caixa fechada). Itens marcados como "não repor" não aparecem aqui. Ajuste a quantidade antes de criar o pedido.</p>
        ${lista.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th style="width:32px"><input type="checkbox" data-todos aria-label="Marcar todos" ${lista.every((l) => marcados.has(l.variacao_id)) ? raw('checked') : ''}></th><th>Produto</th><th>Tam.</th><th class="r">Estoque</th><th class="r">Reserv.</th><th class="r">Disp.</th><th class="r">A caminho</th><th class="r">Vend. 30d</th><th class="r">Mín.</th><th class="r">Pedir</th></tr></thead><tbody>
          ${lista.map((l) => h`<tr>
            <td><input type="checkbox" data-marca="${l.variacao_id}" ${marcados.has(l.variacao_id) ? raw('checked') : ''} aria-label="Incluir no pedido"></td>
            <td><span class="clr">${l.produto}</span><span class="sub">${[l.sku, l.categoria].filter(Boolean).join(' · ')}${l.disponivel < 0 ? raw(' · <span class="alerta-txt">vendido sem estoque</span>') : ''}</span></td>
            <td>${l.tamanho_codigo}</td>
            <td class="r">${l.quantidade}</td><td class="r">${l.reservado}</td>
            <td class="r ${l.disponivel <= 0 ? 'alerta-txt' : ''}">${l.disponivel}</td>
            <td class="r">${l.a_caminho ? `${l.a_caminho}${l.proxima_previsao ? ' · ' + dataCurta(l.proxima_previsao) : ''}` : '—'}</td>
            <td class="r">${l.vendidos_30d || 0}</td><td class="r">${l.minimo}</td>
            <td class="r"><input class="inp" type="number" min="0" data-qtd="${l.variacao_id}" value="${qtd(l)}" style="width:72px;text-align:right"></td>
          </tr>`)}
        </tbody></table></div>` : vazio('Nada para pedir agora: o estoque disponível mais o que está a caminho cobre o mínimo e as vendas recentes.')}
      </div>`);
  }
  corpo.addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { f.categoria = cat.dataset.cat; return render(); }
    if (e.target.closest('[data-csv]')) {
      const lista = visiveis().filter((l) => marcados.has(l.variacao_id) && qtd(l) > 0);
      const linhasCsv = [['Produto', 'Tamanho', 'SKU', 'Quantidade'], ...lista.map((l) => [l.produto, l.tamanho, l.sku || '', qtd(l)])];
      const csv = linhasCsv.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `pedido-ls-${hojeISO()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return;
    }
    if (e.target.closest('[data-pedir]')) {
      const itens = visiveis().filter((l) => marcados.has(l.variacao_id) && qtd(l) > 0).map((l) => ({ variacaoId: l.variacao_id, quantidade: qtd(l) }));
      return novoPedido(ctx, () => ctx.ir('#/estoque/pedidos'), itens);
    }
  });
  corpo.addEventListener('change', (e) => {
    const m = e.target.closest('[data-marca]');
    if (m) { m.checked ? marcados.add(m.dataset.marca) : marcados.delete(m.dataset.marca); return render(); }
    if (e.target.closest('[data-todos]')) { visiveis().forEach((l) => (e.target.checked ? marcados.add(l.variacao_id) : marcados.delete(l.variacao_id))); return render(); }
    const q = e.target.closest('[data-qtd]');
    if (q) { qtdEditada.set(q.dataset.qtd, Math.max(0, Number(q.value) || 0)); render(); }
  });
  await carregar();
}

// ---------------------------------------------------------------------
async function pedidos(corpo, ctx) {
  let filtro = 'rota';
  let ps = [];
  async function render() {
    let saldoSplit = null;
    try { [ps, saldoSplit] = await Promise.all([painel.estoque.pedidos(), ctx.pode.admin ? painel.split.saldo().catch(() => null) : null]); } catch (err) { corpo.innerHTML = String(erroBloco(err)); return; }
    const hoje = hojeISO();
    const emRota = ps.filter((p) => EM_ROTA.includes(p.status));
    const lista = filtro === 'rota' ? emRota : ps;
    const pecasRota = emRota.reduce((a, p) => a + (p.pedido_fabrica_itens || []).reduce((b, i) => b + i.quantidade, 0), 0);
    const atrasados = emRota.filter((p) => p.previsao && p.previsao < hoje).length;
    const veCusto = ctx.pode.ver('produtos');
    const totalPedido = (itens) => itens.reduce((a, i) => a + i.quantidade * Number(i.custo_unitario || 0), 0);
    const semCusto = (itens) => itens.filter((i) => i.custo_unitario == null).length;
    corpo.innerHTML = String(h`
      <div class="hd" style="align-items:center">
        <div class="chips"><button class="chip" data-filtro="rota" aria-pressed="${String(filtro === 'rota')}">Em rota (${emRota.length})</button><button class="chip" data-filtro="todos" aria-pressed="${String(filtro === 'todos')}">Todos (${ps.length})</button></div>
        <span class="mut" style="font-size:13px">${saldoSplit != null ? h`<a href="#/estoque/split" class="lnk">Saldo na Split: ${fmt.reaisCentavos(saldoSplit)}</a> · ` : ''}${pecasRota} peça(s) a caminho${atrasados ? raw(` · <span class="alerta-txt">${atrasados} pedido(s) atrasado(s)</span>`) : ''}</span>
      </div>
      ${lista.length ? h`${lista.map((p) => {
      const passo = PASSOS.indexOf(p.status);
      const itens = p.pedido_fabrica_itens || [];
      return h`<div class="card pilha">
        <div class="hd"><div><span class="rot">Pedido ${p.codigo || ''}</span><h2 class="ttl" style="margin-top:4px">${itens.reduce((a, i) => a + i.quantidade, 0)} peça(s) · feito em ${fmt.data(p.feito_em + 'T12:00:00Z')}</h2>
          <span class="mut" style="font-size:13px">${p.status === 'recebido' ? `Recebido em ${fmt.data(p.recebido_em + 'T12:00:00Z')}` : p.previsao ? `Previsão de chegada: ${fmt.data(p.previsao + 'T12:00:00Z')}` : 'Sem previsão'}</span>
          ${EM_ROTA.includes(p.status) && p.previsao && p.previsao < hoje ? h` <span class="pill st-warn">Atrasado</span>` : ''}
          ${veCusto && itens.length ? h`<span class="mut" style="font-size:13px"> · Total pago: <span class="clr">${fmt.reaisCentavos(totalPedido(itens))}</span>${semCusto(itens) ? raw(` <span class="alerta-txt">(${semCusto(itens)} item(ns) sem custo)</span>`) : ''}</span>` : ''}
          ${ctx.pode.editar('estoque') && EM_ROTA.includes(p.status) ? h` <button type="button" class="lnk" data-previsao="${p.id}" data-atual="${p.previsao || ''}" style="font-size:13px">Alterar previsão</button>` : ''}</div>
          ${p.status === 'cancelado' ? h`<span class="pill st-mute">Cancelado</span>` : h`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${PASSOS.map((s, i) => h`<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px" class="${i <= passo ? 'clr' : 'mut'}"><span class="passo ${i <= passo ? 'on' : ''}">${i + 1}</span>${ROT.pedidos[s]}</span>`)}</div>`}
        </div>
        <div class="tabela"><table class="tbl"><thead><tr><th>Produto</th><th>Tamanho</th><th>SKU</th><th class="r">Qtd.</th>${veCusto ? h`<th class="r">Custo un.</th><th class="r">Total</th>` : ''}</tr></thead><tbody>
          ${itens.map((i) => h`<tr><td>${i.produto_variacoes?.produtos?.nome || '—'}</td><td>${i.produto_variacoes?.tamanho_codigo || ''}</td><td class="mut">${i.produto_variacoes?.sku || ''}</td><td class="r">${i.quantidade}</td>
            ${veCusto ? h`<td class="r">${i.custo_unitario != null ? fmt.reaisCentavos(i.custo_unitario) : h`<span class="alerta-txt">—</span>`}</td><td class="r">${i.custo_unitario != null ? fmt.reaisCentavos(i.quantidade * i.custo_unitario) : ''}</td>` : ''}</tr>`)}
        </tbody></table></div>
        ${saldoSplit != null && p.status !== 'cancelado' && (Number(p.split_usado) > 0 || (EM_ROTA.includes(p.status) && totalPedido(itens) > 0)) ? (() => {
          const usado = Number(p.split_usado) || 0, tot = totalPedido(itens);
          return h`<div class="hd" style="font-size:13px;padding:10px 14px;border:1px solid var(--linha);border-radius:12px">
            <span>${usado > 0 ? h`Pago com saldo da Split: <span class="clr">${fmt.reaisCentavos(usado)}</span>${tot > usado ? h` · completar de outra forma: <span class="clr">${fmt.reaisCentavos(tot - usado)}</span>` : ''}` : h`<span class="mut">Não usa saldo da Split</span>`}</span>
            ${ctx.pode.editar('estoque') ? h`<button type="button" class="lnk" data-split="${p.id}">${usado > 0 ? 'Alterar' : 'Usar saldo da Split'}</button>` : ''}</div>`;
        })() : ''}
        ${veCusto && ctx.pode.editar('estoque') && p.status !== 'cancelado' ? h`<div><button type="button" class="lnk" data-custos="${p.id}" style="font-size:13px">${semCusto(itens) ? 'Lançar custos deste pedido' : 'Alterar custos deste pedido'}</button></div>` : ''}
        ${p.observacao ? h`<p class="mut" style="margin:0;font-size:13px">${p.observacao}</p>` : ''}
        ${ctx.pode.editar('estoque') && !['recebido', 'cancelado'].includes(p.status) ? h`<div style="display:flex;gap:10px;flex-wrap:wrap">
          ${passo < 2 ? h`<button class="btn btn-p" data-avancar="${p.id}" data-para="${PASSOS[passo + 1]}">Marcar como ${ROT.pedidos[PASSOS[passo + 1]].toLowerCase()}</button>` : ''}
          <button class="btn btn-g btn-p" data-receber="${p.id}">${icp.check()} Recebi a mercadoria</button>
          <button class="btn btn-perigo btn-p" data-cancelar="${p.id}">Cancelar pedido</button></div>` : ''}
      </div>`;
    })}` : vazio(filtro === 'rota' ? 'Nenhum pedido em rota no momento.' : 'Nenhum pedido à fábrica registrado.')}`);
  }
  corpo.addEventListener('click', async (e) => {
    const fl = e.target.closest('[data-filtro]');
    if (fl) { filtro = fl.dataset.filtro; return render(); }
    const sp = e.target.closest('[data-split]');
    if (sp) {
      const p = ps.find((x) => x.id === sp.dataset.split);
      const usado = Number(p.split_usado) || 0, tot = (p.pedido_fabrica_itens || []).reduce((a, i) => a + i.quantidade * Number(i.custo_unitario || 0), 0);
      const saldo = await painel.split.saldo();
      const disponivel = Math.round((saldo + usado) * 100) / 100;
      const sugestao = usado || Math.min(disponivel, tot || disponivel);
      const ok = await modal({
        titulo: `Saldo da Split no pedido ${p.codigo || ''}`, confirmar: 'Salvar',
        corpo: h`<p class="mut" style="margin:0;font-size:13px">Disponível para este pedido: <span class="clr">${fmt.reaisCentavos(disponivel)}</span>${tot ? h` · total do pedido: <span class="clr">${fmt.reaisCentavos(tot)}</span>` : ''}</p>
          <label class="lbl">Usar do saldo (R$)<input class="inp" name="valor" type="number" step="0.01" min="0" max="${disponivel}" value="${sugestao.toFixed(2)}"></label>
          <p class="mut" style="margin:0;font-size:12px">Coloque 0 para não usar. O que faltar você completa de outra forma.</p>`,
        async aoConfirmar(f) {
          const v = Number(f.get('valor')) || 0;
          if (v < 0) throw new Error('Use um valor positivo.');
          if (v > disponivel + 0.001) throw new Error(`O saldo disponível é ${fmt.reaisCentavos(disponivel)}.`);
          await painel.estoque.usarSplit(p.id, v);
          toast('Saldo da Split atualizado.', 'ok');
        }
      });
      if (ok) render();
      return;
    }
    const cu = e.target.closest('[data-custos]');
    if (cu) {
      const p = ps.find((x) => x.id === cu.dataset.custos);
      const ok = await modal({
        titulo: `Custos do pedido ${p.codigo || ''}`, confirmar: 'Salvar custos', largura: 620,
        corpo: h`<p class="mut" style="margin:0;font-size:13px">Quanto foi pago por peça neste pedido (já com o desconto da negociação). O custo atual do produto passa a ser o do pedido mais recente.</p>
          <div class="tabela"><table class="tbl"><thead><tr><th>Produto</th><th class="r">Qtd.</th><th class="r">Custo un. (R$)</th></tr></thead><tbody>
          ${(p.pedido_fabrica_itens || []).map((i) => h`<tr><td>${i.produto_variacoes?.produtos?.nome || '—'} <span class="mut">· ${i.produto_variacoes?.tamanho_codigo || ''}</span></td><td class="r">${i.quantidade}</td>
            <td class="r"><input class="inp" data-custo-item="${i.id}" type="number" step="0.01" min="0" value="${i.custo_unitario ?? ''}" style="width:130px;height:38px;text-align:right"></td></tr>`)}
          </tbody></table></div>`,
        async aoConfirmar(f, form) {
          const itens = $$('[data-custo-item]', form).map((inp) => ({ id: inp.dataset.custoItem, custo: inp.value === '' ? null : Number(inp.value) }));
          if (itens.some((i) => i.custo != null && (isNaN(i.custo) || i.custo < 0))) throw new Error('Confira os valores: use números positivos.');
          await painel.estoque.custosPedido(itens);
          toast('Custos salvos.', 'ok');
        }
      });
      if (ok) render();
      return;
    }
    const pv = e.target.closest('[data-previsao]');
    if (pv) {
      const ok = await modal({
        titulo: 'Alterar previsão de chegada', confirmar: 'Salvar',
        corpo: h`<label class="lbl">Nova previsão<input class="inp" name="previsao" type="date" value="${pv.dataset.atual}"></label>`,
        async aoConfirmar(f) { await painel.estoque.previsaoPedido(pv.dataset.previsao, f.get('previsao')); toast('Previsão atualizada.', 'ok'); }
      });
      if (ok) render();
      return;
    }
    const av = e.target.closest('[data-avancar]'), rc = e.target.closest('[data-receber]'), cc = e.target.closest('[data-cancelar]');
    try {
      if (av) { await painel.estoque.statusPedido(av.dataset.avancar, av.dataset.para); toast('Pedido atualizado.', 'ok'); }
      else if (rc) {
        if (!(await confirmar('Confirmar o recebimento? As quantidades entram no estoque agora.', { titulo: 'Receber pedido', botao: 'Receber', perigo: false }))) return;
        await painel.estoque.receberPedido(rc.dataset.receber); toast('Mercadoria recebida e estoque atualizado.', 'ok'); ctx.atualizarContadores();
      } else if (cc) {
        if (!(await confirmar('Cancelar este pedido à fábrica?', { botao: 'Cancelar pedido' }))) return;
        await painel.estoque.statusPedido(cc.dataset.cancelar, 'cancelado');
      } else return;
      render();
    } catch (err) { toast(err.message, 'erro'); }
  });
  await render();
}

export async function novoPedido(ctx, aoSalvar, itensIniciais = []) {
  const veCusto = ctx.pode.ver('produtos');
  const [linhas, custos, saldoSplit] = await Promise.all([painel.estoque.matriz(), veCusto ? painel.estoque.custosAtuais().catch(() => ({})) : {}, ctx.pode.admin ? painel.split.saldo().catch(() => null) : null]);
  const ativas = linhas.filter((l) => l.ativo);
  const opcoesVar = h`<option value="">Escolha</option>${ativas.map((l) => h`<option value="${l.variacao_id}">${l.produto} · ${l.tamanho} (disp. ${l.disponivel}${l.a_caminho ? ', a caminho ' + l.a_caminho : ''})</option>`)}`;
  const linhaItem = (varId = '', qtd = 1) => {
    const d = document.createElement('div');
    d.className = 'g2'; d.dataset.item = ''; d.style.gridTemplateColumns = veCusto ? '1fr 80px 130px 40px' : '1fr 90px 40px'; d.style.alignItems = 'end';
    d.innerHTML = String(h`<label class="lbl">Produto e tamanho<select class="inp" data-v>${opcoesVar}</select></label><label class="lbl">Qtd.<input class="inp" data-q type="number" min="1" value="${qtd}"></label>${veCusto ? h`<label class="lbl">Custo un. (R$)<input class="inp" data-cu type="number" step="0.01" min="0"></label>` : ''}<button type="button" class="btn btn-i" data-rem aria-label="Remover">${icp.lixo()}</button>`);
    $('[data-v]', d).value = varId;
    if (veCusto) dicaCusto(d);
    return d;
  };
  // Mostra o último custo como referência, sem preencher: cada pedido tem o seu custo
  function dicaCusto(d) {
    const c = custos[$('[data-v]', d).value];
    $('[data-cu]', d).placeholder = c != null ? `último ${c.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '';
  }
  const ok = await modal({
    titulo: 'Novo pedido à fábrica', confirmar: 'Registrar pedido', largura: 640,
    corpo: h`<div class="g2"><label class="lbl">Código do pedido<input class="inp" name="codigo" placeholder="Ex.: ORT-2026-118"></label><label class="lbl">Previsão de chegada<input class="inp" name="previsao" type="date"></label></div>
      <div class="pilha" data-itens style="gap:10px"></div>
      <div style="display:flex;gap:16px;flex-wrap:wrap"><button type="button" class="lnk" data-add>${icp.mais(14)} Adicionar item</button><button type="button" class="lnk" data-sugerir>Sugerir itens abaixo do mínimo</button></div>
      ${saldoSplit != null ? h`<div class="g2" style="align-items:end"><label class="lbl">Usar saldo da Split (R$)<input class="inp" name="split" type="number" step="0.01" min="0" max="${saldoSplit}" value="0"></label>
        <p class="mut" style="margin:0 0 10px;font-size:13px" data-split-info>Saldo disponível: <span class="clr">${fmt.reaisCentavos(saldoSplit)}</span></p></div>` : ''}
      ${veCusto ? h`<p class="mut" style="margin:0;font-size:12px">Custo unitário: quanto vai pagar por peça neste pedido, já com desconto. Pode deixar em branco e lançar depois no card do pedido.</p>` : ''}
      <label class="lbl">Observação<textarea class="inp" name="observacao" maxlength="500"></textarea></label>`,
    aoAbrir(form) {
      const caixa = $('[data-itens]', form);
      if (itensIniciais.length) itensIniciais.forEach((i) => caixa.append(linhaItem(i.variacaoId, i.quantidade)));
      else caixa.append(linhaItem());
      if (veCusto) form.addEventListener('change', (e) => { if (e.target.matches('[data-v]')) dicaCusto(e.target.closest('[data-item]')); });
      // Split: sugere usar o saldo até o total dos custos digitados, enquanto você não mexer no campo
      const campoSplit = form.elements.split;
      if (campoSplit) {
        let mexeu = false;
        campoSplit.addEventListener('input', () => { mexeu = true; atualizarSplit(); });
        const atualizarSplit = () => {
          const tot = $$('[data-item]', form).reduce((a, d) => a + (Number($('[data-q]', d).value) || 0) * (Number($('[data-cu]', d)?.value) || 0), 0);
          if (!mexeu) campoSplit.value = Math.min(saldoSplit, tot).toFixed(2);
          const usa = Number(campoSplit.value) || 0;
          $('[data-split-info]', form).innerHTML = String(h`Saldo disponível: <span class="clr">${fmt.reaisCentavos(saldoSplit)}</span>${tot ? h`<br>Total do pedido: <span class="clr">${fmt.reaisCentavos(tot)}</span>${tot > usa ? h` · completar: <span class="clr">${fmt.reaisCentavos(tot - usa)}</span>` : ''}` : ''}`);
        };
        form.addEventListener('input', (e) => { if (e.target.matches('[data-q],[data-cu]')) atualizarSplit(); });
        form.addEventListener('click', (e) => { if (e.target.closest('[data-rem]')) setTimeout(atualizarSplit); });
      }
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-add]')) caixa.append(linhaItem());
        if (e.target.closest('[data-rem]')) e.target.closest('[data-item]').remove();
        if (e.target.closest('[data-sugerir]')) {
          const alertas = ativas.filter((l) => (l.minimo || 0) - l.disponivel - (l.a_caminho || 0) > 0);
          if (!alertas.length) return toast('Nenhum item abaixo do mínimo (contando o que já está a caminho).');
          $$('[data-item]', caixa).forEach((d) => { if (!$('[data-v]', d).value) d.remove(); });
          alertas.forEach((l) => caixa.append(linhaItem(l.variacao_id, emCaixas(l, Math.max(1, l.minimo - l.disponivel - (l.a_caminho || 0))))));
        }
      });
    },
    async aoConfirmar(f, form) {
      const itens = $$('[data-item]', form).map((d) => {
        const cu = $('[data-cu]', d)?.value;
        return { variacaoId: $('[data-v]', d).value, quantidade: Number($('[data-q]', d).value) || 0, custo: cu ? Number(cu) : null };
      }).filter((i) => i.variacaoId && i.quantidade > 0);
      const splitUsado = Number(f.get('split')) || 0;
      if (splitUsado < 0 || (saldoSplit != null && splitUsado > saldoSplit + 0.001)) throw new Error(`O saldo da Split é ${fmt.reaisCentavos(saldoSplit || 0)}.`);
      const ped = await painel.estoque.criarPedido({ codigo: f.get('codigo') || null, previsao: f.get('previsao') || null, observacao: f.get('observacao') || null, itens, splitUsado });
      if (ped.split_aviso) toast(`Pedido registrado, mas o saldo da Split não foi usado: ${ped.split_aviso}`, 'erro');
      else toast('Pedido registrado.', 'ok');
    }
  });
  if (ok) aoSalvar?.();
}

// ---------------------------------------------------------------------
// Saldo da Split: venda no crédito da Split deixa 60% de saldo para pagar pedidos à Ortobom
const TIPOS_SPLIT = { venda: ['Venda', 'st-ok'], estorno: ['Estorno', 'st-warn'], pedido: ['Pedido', 'st-info'], ajuste: ['Ajuste', 'st-mute'] };
async function abaSplit(corpo, ctx) {
  async function render() {
    let ext;
    try { ext = await painel.split.extrato(); } catch (err) { corpo.innerHTML = String(erroBloco(err)); return; }
    const saldo = ext.length ? Number(ext[0].saldo_apos) : 0;
    const mes = hojeISO().slice(0, 7);
    const doMes = ext.filter((m) => new Date(new Date(m.criado_em).getTime() - 3 * 3600e3).toISOString().slice(0, 7) === mes);
    const soma = (tipos) => doMes.filter((m) => tipos.includes(m.tipo)).reduce((a, m) => a + Number(m.valor), 0);
    corpo.innerHTML = String(h`
      <div class="gk">
        <div class="card kpi"><span class="rot">Saldo na Split</span><span class="num">${fmt.reaisCentavos(saldo)}</span><span class="delta mut">para usar em pedidos à Ortobom</span></div>
        <div class="card kpi"><span class="rot">Entrou no mês</span><span class="num">${fmt.reaisCentavos(soma(['venda', 'estorno']))}</span><span class="delta mut">60% das vendas pagas na Split</span></div>
        <div class="card kpi"><span class="rot">Usado em pedidos no mês</span><span class="num">${fmt.reaisCentavos(-soma(['pedido']))}</span><span class="delta mut">&nbsp;</span></div>
      </div>
      <div class="card pilha">
        <div class="hd"><span class="rot">Extrato</span><button type="button" class="btn btn-p" data-ajustar>Ajustar saldo</button></div>
        ${ext.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th>Quando</th><th>Movimento</th><th>Descrição</th><th class="r">Valor</th><th class="r">Saldo</th></tr></thead><tbody>
          ${ext.map((m) => { const [rot, cls] = TIPOS_SPLIT[m.tipo] || [m.tipo, 'st-mute'];
            return h`<tr><td>${fmt.dataHora(m.criado_em)}</td><td><span class="pill ${cls}">${rot}</span></td>
              <td style="white-space:normal">${m.motivo || ''}${m.cliente ? h`<span class="sub">${m.cliente}</span>` : ''}${m.tipo === 'ajuste' && m.criado_por_nome ? h`<span class="sub">por ${m.criado_por_nome}</span>` : ''}</td>
              <td class="r ${Number(m.valor) < 0 ? 'alerta-txt' : 'clr'}">${Number(m.valor) > 0 ? '+' : '−'} ${fmt.reaisCentavos(Math.abs(m.valor))}</td><td class="r">${fmt.reaisCentavos(m.saldo_apos)}</td></tr>`; })}
        </tbody></table></div>` : vazio('Nenhum movimento ainda. O saldo começa em R$ 0,00.')}
        <p class="mut" style="margin:0;font-size:12px">Na venda em “Crédito na Split” (até 12x), 40% caem na conta da loja e 60% entram aqui quando o pagamento é marcado como recebido. Venda cancelada devolve; pedido à fábrica que usa o saldo desconta. Use “Ajustar saldo” para acertar com o extrato da Blu.</p>
      </div>`);
  }
  corpo.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-ajustar]')) return;
    const ok = await modal({
      titulo: 'Ajustar saldo da Split', confirmar: 'Lançar ajuste',
      corpo: h`<div class="g2"><label class="lbl">Tipo<select class="inp" name="sinal"><option value="1">Entrada (+)</option><option value="-1">Saída (−)</option></select></label>
        <label class="lbl">Valor (R$)<input class="inp" name="valor" type="number" step="0.01" min="0.01" required></label></div>
        <label class="lbl">Motivo<input class="inp" name="motivo" maxlength="200" required placeholder="Ex.: conferido com o extrato da Blu"></label>`,
      async aoConfirmar(f) {
        const v = Number(f.get('valor')) || 0, motivo = String(f.get('motivo') || '').trim();
        if (v <= 0) throw new Error('Informe o valor.');
        if (!motivo) throw new Error('Informe o motivo do ajuste.');
        await painel.split.ajustar(Math.round(v * Number(f.get('sinal')) * 100) / 100, motivo);
        toast('Ajuste lançado.', 'ok');
      }
    });
    if (ok) render();
  });
  await render();
}

// ---------------------------------------------------------------------
async function movimentos(corpo) {
  try {
    const ms = await painel.estoque.movimentos(80);
    corpo.innerHTML = String(h`<div class="card">${ms.length ? h`<div class="tabela"><table class="tbl"><thead><tr><th>Quando</th><th>Produto</th><th>Movimento</th><th class="r">Qtd.</th><th>Motivo</th></tr></thead><tbody>
      ${ms.map((m) => h`<tr><td>${fmt.dataHora(m.criado_em)}</td><td>${m.produto_variacoes?.produtos?.nome || '—'} <span class="mut">· ${m.produto_variacoes?.tamanho_codigo || ''}</span></td>
        <td><span class="pill ${m.tipo === 'entrada' ? 'st-ok' : m.tipo === 'saida' ? 'st-warn' : m.tipo === 'reserva' ? 'st-wait' : 'st-info'}">${ROT.movimentos[m.tipo]}</span></td>
        <td class="r ${m.quantidade < 0 ? 'alerta-txt' : 'clr'}">${m.quantidade > 0 && m.tipo !== 'reserva' ? '+' : ''}${m.quantidade}</td><td style="white-space:normal">${m.motivo || '—'}</td></tr>`)}
    </tbody></table></div>` : vazio('Nenhuma movimentação ainda.')}</div>`);
  } catch (err) { corpo.innerHTML = String(erroBloco(err)); }
}
