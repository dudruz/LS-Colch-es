// Fechamento do mês: tudo o que precisa ser conferido com o representante no fim do mês.
// Só conferência: não trava vendas nem estoque. Guarda observações e quem conferiu.
import { painel, fmt, hojeSP } from '../../api.js';
import { h, raw, $ } from '../../html.js';
import { ROT, toast, carregando, vazio, erroBloco } from '../ui.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const somaMes = (ym, n) => { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const dataBR = (iso) => (iso ? fmt.data(iso + 'T12:00:00Z') : '—');
const n = (v) => Number(v) || 0;

const kpi = (rot, valor, sub = '') => h`<div class="card kpi"><span class="rot">${rot}</span><span class="num">${valor}</span>${sub ? h`<span class="delta mut">${sub}</span>` : h`<span class="delta mut">&nbsp;</span>`}</div>`;
const tabela = (cab, linhas, vazioTxt) => (linhas.length
  ? h`<div class="tabela"><table class="tbl" style="margin-top:10px"><thead><tr>${cab.map(([t, r]) => h`<th class="${r ? 'r' : ''}">${t}</th>`)}</tr></thead><tbody>${linhas}</tbody></table></div>`
  : vazio(vazioTxt));

export default async function fechamento(el, ctx) {
  let mes = (ctx.params[0] && /^\d{4}-\d{2}$/.test(ctx.params[0])) ? ctx.params[0] : hojeSP().slice(0, 7);
  const podeEditar = ctx.pode.editar('fechamento');

  el.innerHTML = String(h`
    <div class="cabeca fech-cab"><div><h1>Fechamento do mês</h1><p>Tudo o que precisa ser conferido no fim do mês. Só conferência: não trava vendas nem estoque.</p></div>
      <div class="nao-imprimir" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-i" data-mes="-1" aria-label="Mês anterior">‹</button>
        <input class="inp" type="month" data-escolher value="${mes}" style="width:170px">
        <button class="btn btn-i" data-mes="1" aria-label="Próximo mês">›</button>
        <button class="btn btn-g" data-imprimir>Imprimir / PDF</button>
      </div></div>
    <div data-corpo class="pilha" style="gap:22px">${carregando()}</div>`);
  const corpo = $('[data-corpo]', el);

  async function carregar() {
    corpo.innerHTML = String(carregando());
    let d;
    try { d = await painel.fechamento.obter(mes + '-01'); } catch (err) { corpo.innerHTML = String(erroBloco(err)); return; }
    const v = d.vendas, es = d.estoque, tr = d.trocas, fb = d.fabrica, ld = d.leads, mt = d.metas, reg = d.registro;
    const margem = n(v.faturamento) - n(v.custo_produtos);
    const conv = n(ld.novos) ? (n(ld.vendidos) / n(ld.novos)) * 100 : 0;
    const metaPct = mt.meta_loja ? Math.min(100, (n(v.faturamento) / n(mt.meta_loja)) * 100) : 0;
    const temTroca = n(es.em_troca_hoje) > 0;

    corpo.innerHTML = String(h`
      <h2 class="ttl so-imprimir">LS Colchões · Fechamento de ${nomeMes(mes)}</h2>
      <div class="card hd" style="padding:14px 18px">
        <span class="clr" style="font-weight:600">${maiuscula(nomeMes(mes))}</span>
        ${reg?.conferido_em ? h`<span class="pill st-ok">Conferido por ${reg.conferido_por_nome || '—'} em ${fmt.dataHora(reg.conferido_em)}</span>` : h`<span class="pill st-wait">Ainda não conferido</span>`}
      </div>

      <section class="pilha" style="gap:14px"><span class="rot">Vendas</span>
        <div class="gk">
          ${kpi('Faturamento', fmt.reais(v.faturamento), `${v.quantidade} venda(s)`)}
          ${kpi('Ticket médio', fmt.reais(v.ticket_medio))}
          ${kpi('Custo dos produtos', fmt.reais(v.custo_produtos), n(v.itens_sem_custo) ? `${v.itens_sem_custo} item(ns) sem custo cadastrado` : '')}
          ${kpi('Margem bruta', fmt.reais(margem), n(v.faturamento) ? fmt.pct((margem / n(v.faturamento)) * 100) + ' do faturamento' : '')}
          ${kpi('Descontos dados', fmt.reais(v.descontos))}
          ${kpi('Canceladas', String(v.canceladas), n(v.valor_cancelado) ? fmt.reais(v.valor_cancelado) : '')}
        </div>
        ${mt.meta_loja ? h`<div class="card pilha"><div class="hd"><span class="rot">Meta da loja</span><span class="clr">${fmt.reais(v.faturamento)} de ${fmt.reais(mt.meta_loja)} · ${fmt.pct(metaPct)}</span></div><div class="bar"><i style="width:${metaPct}%"></i></div>
          ${mt.por_vendedor.length ? tabela([['Vendedor'], ['Meta', 1], ['Realizado', 1], ['%', 1]], mt.por_vendedor.map((x) => h`<tr><td>${x.vendedor}</td><td class="r">${fmt.reais(x.meta)}</td><td class="r">${fmt.reais(x.realizado)}</td><td class="r">${x.meta ? fmt.pct((n(x.realizado) / n(x.meta)) * 100) : '—'}</td></tr>`), '') : ''}</div>` : ''}
        <div class="row">
          <div class="card"><span class="rot">Por forma de pagamento</span>
            ${tabela([['Forma'], ['Vendas', 1], ['Total', 1]], v.por_pagamento.map((x) => h`<tr><td>${ROT.formas[x.forma] || maiuscula(x.forma)}</td><td class="r">${x.qtd}</td><td class="r">${fmt.reais(x.total)}</td></tr>`), 'Nenhuma venda no mês.')}</div>
          <div class="card"><span class="rot">Por vendedor</span>
            ${tabela([['Vendedor'], ['Vendas', 1], ['Total', 1]], v.por_vendedor.map((x) => h`<tr><td>${x.vendedor}</td><td class="r">${x.qtd}</td><td class="r">${fmt.reais(x.total)}</td></tr>`), 'Nenhuma venda no mês.')}</div>
        </div>
        <div class="card"><span class="rot">Produtos vendidos</span>
          ${tabela([['Produto'], ['Tamanho'], ['Qtd.', 1], ['Total', 1]], v.produtos.map((x) => h`<tr><td>${x.produto}</td><td>${x.tamanho}</td><td class="r">${x.qtd}</td><td class="r">${fmt.reais(x.total)}</td></tr>`), 'Nenhum produto vendido no mês.')}
          ${Object.keys(v.por_status).length ? h`<p class="mut" style="margin:10px 0 0;font-size:13px">Situação das vendas do mês: ${Object.entries(v.por_status).map(([s, q]) => `${ROT.status[s] || s}: ${q}`).join(' · ')}</p>` : ''}
        </div>
      </section>

      <section class="pilha" style="gap:14px"><span class="rot">Fábrica (Ortobom)</span>
        <div class="row">
          <div class="card"><span class="rot">Pedidos feitos no mês</span>
            ${tabela([['Pedido'], ['Feito em'], ['Situação'], ['Peças', 1], ['Custo', 1]], fb.feitos.map((p) => h`<tr><td>${p.codigo || '—'}</td><td>${dataBR(p.feito_em)}</td><td>${ROT.pedidos[p.status] || p.status}</td><td class="r">${p.itens}</td><td class="r">${fmt.reais(p.custo)}</td></tr>`), 'Nenhum pedido feito no mês.')}</div>
          <div class="card"><span class="rot">Recebidos no mês</span>
            ${tabela([['Pedido'], ['Recebido em'], ['Peças', 1], ['Custo', 1]], fb.recebidos.map((p) => h`<tr><td>${p.codigo || '—'}</td><td>${dataBR(p.recebido_em)}</td><td class="r">${p.itens}</td><td class="r">${fmt.reais(p.custo)}</td></tr>`), 'Nada recebido no mês.')}</div>
        </div>
        <div class="card"><span class="rot">Ainda a caminho (hoje)</span>
          ${tabela([['Pedido'], ['Situação'], ['Previsão'], ['Peças', 1], ['Custo', 1]], fb.a_caminho.map((p) => h`<tr><td>${p.codigo || '—'}</td><td>${ROT.pedidos[p.status] || p.status}</td><td>${dataBR(p.previsao)}</td><td class="r">${p.itens}</td><td class="r">${fmt.reais(p.custo)}</td></tr>`), 'Nenhum pedido a caminho.')}</div>
      </section>

      ${d.split ? h`<section class="pilha" style="gap:14px"><span class="rot">Saldo da Split (Ortobom)</span>
        <div class="gk">
          ${kpi('Vendas na Split', fmt.reais(d.split.vendas_split), 'vendidas no mês')}
          ${kpi('Entrou no saldo', fmt.reais(d.split.entradas), '60% das vendas pagas')}
          ${kpi('Usado em pedidos', fmt.reais(d.split.usado))}
          ${kpi('Saldo no fim do mês', fmt.reais(d.split.saldo_fim), `começou com ${fmt.reais(d.split.saldo_inicio)}${Number(d.split.ajustes) ? ` · ajustes ${fmt.reais(d.split.ajustes)}` : ''}`)}
        </div>
      </section>` : ''}

      <section class="pilha" style="gap:14px"><span class="rot">Trocas com a fábrica</span>
        <div class="gk">
          ${kpi('Abertas no mês', String(tr.abertas_no_mes))}
          ${kpi('Concluídas no mês', String(tr.concluidas_no_mes))}
          ${kpi('Antigo a recolher', String(tr.aguardando_recolha))}
          ${kpi('Custo parado (hoje)', fmt.reais(tr.custo_parado))}
        </div>
        <div class="card"><span class="rot">Em andamento (hoje)</span>
          ${tabela([['#'], ['Tipo'], ['Produto'], ['Cliente'], ['Motivo'], ['Situação'], ['Previsão']], tr.abertas.map((t) => h`<tr><td>${t.numero}</td><td>${t.tipo === 'cliente' ? 'Cliente' : 'Loja *'}</td><td>${t.produto} · ${t.tamanho}</td><td>${t.cliente || '—'}</td><td style="white-space:normal;max-width:260px">${t.motivo}</td><td>${ROT.trocas[t.status] || t.status}${t.atrasada ? h` <span class="pill st-warn">Atrasada</span>` : ''}</td><td>${dataBR(t.previsao)}</td></tr>`), 'Nenhuma troca em andamento.')}
        </div>
      </section>

      <section class="pilha" style="gap:14px"><span class="rot">Estoque</span>
        <div class="gk">
          ${kpi('Entradas no mês', String(es.entradas), 'peças')}
          ${kpi('Saídas no mês', String(es.saidas), 'peças')}
          ${kpi('Ajustes no mês', String(es.ajustes), 'lançamentos')}
          ${kpi('Peças em estoque (hoje)', raw(`${es.pecas_hoje}${temTroca ? '<span class="alerta-txt">*</span>' : ''}`), temTroca ? `* inclui ${es.em_troca_hoje} travada(s) em troca` : '')}
          ${kpi('Valor em estoque (custo, hoje)', raw(`${fmt.reais(es.valor_custo_hoje)}${temTroca ? '<span class="alerta-txt">*</span>' : ''}`), temTroca ? `* inclui ${fmt.reais(es.valor_em_troca_hoje)} em troca` : '')}
        </div>
        ${n(es.variacoes_sem_custo) ? h`<p class="alerta-txt" style="margin:0;font-size:13px">${es.variacoes_sem_custo} produto(s) com estoque estão sem custo cadastrado e ficam fora do valor. Cadastre em Produtos.</p>` : ''}
        <p class="mut" style="margin:0;font-size:12px">Peças e valor em estoque mostram a posição de hoje. Entradas, saídas e ajustes são do mês escolhido.</p>
      </section>

      <section class="pilha" style="gap:14px"><span class="rot">Leads e campanhas</span>
        <div class="gk">
          ${kpi('Leads novos', String(ld.novos))}
          ${kpi('Viraram venda', String(ld.vendidos), fmt.pct(conv) + ' de conversão')}
          ${kpi('Perdidos', String(ld.perdidos))}
          ${kpi('Ainda em aberto', String(ld.em_aberto))}
          ${kpi('Investimento em anúncios', fmt.reais(d.investimento_total), n(d.investimento_total) && n(ld.novos) ? fmt.reaisCentavos(n(d.investimento_total) / n(ld.novos)) + ' por lead' : '')}
        </div>
        <div class="row">
          <div class="card"><span class="rot">Leads por origem</span>
            ${tabela([['Origem'], ['Leads', 1]], Object.entries(ld.por_origem).sort((a, b) => b[1] - a[1]).map(([o, q]) => h`<tr><td>${ROT.origens[o] || o}</td><td class="r">${q}</td></tr>`), 'Nenhum lead no mês.')}</div>
          <div class="card"><span class="rot">Motivos de perda</span>
            ${tabela([['Motivo'], ['Leads', 1]], ld.motivos_perda.map((x) => h`<tr><td>${ROT.motivos[x.motivo] || x.motivo}</td><td class="r">${x.qtd}</td></tr>`), 'Nenhum lead perdido no mês.')}</div>
        </div>
        <div class="card"><span class="rot">Campanhas</span>
          ${tabela([['Anúncio'], ['Leads do mês', 1], ['Vendas no mês', 1], ['Faturamento', 1], ['Investimento', 1], ['Custo por lead', 1]], d.campanhas.map((c) => h`<tr><td style="white-space:normal">${c.nome}</td><td class="r">${c.leads}</td><td class="r">${c.vendidos}</td><td class="r">${fmt.reais(c.faturamento)}</td><td class="r">${n(c.investimento) ? fmt.reais(c.investimento) : '—'}</td><td class="r">${n(c.investimento) && n(c.leads) ? fmt.reaisCentavos(n(c.investimento) / n(c.leads)) : '—'}</td></tr>`), 'Nenhuma campanha com leads no mês.')}
          ${!n(d.investimento_total) ? h`<p class="mut" style="margin:10px 0 0;font-size:12px">Investimento do mês não lançado. Registre em Tráfego e campanhas para ver o custo por lead.</p>` : ''}
        </div>
      </section>

      <section class="card pilha"><span class="rot">Conferência</span>
        <label class="lbl">Observações do fechamento<textarea class="inp" data-obs rows="4" maxlength="3000" ${podeEditar ? '' : raw('readonly')} placeholder="Ex.: conferido com o Jean; pedido ORT-2026-1512 faturado; 2 trocas aguardando recolha">${reg?.observacoes || ''}</textarea></label>
        ${podeEditar ? h`<div class="nao-imprimir" style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn" data-salvar>Salvar observações</button>
          <button class="btn btn-g" data-conferir>${reg?.conferido_em ? 'Conferir de novo' : 'Marcar como conferido'}</button></div>` : ''}
      </section>`);
  }

  el.addEventListener('click', async (e) => {
    const m = e.target.closest('[data-mes]');
    if (m) { mes = somaMes(mes, Number(m.dataset.mes)); $('[data-escolher]', el).value = mes; return carregar(); }
    if (e.target.closest('[data-imprimir]')) return window.print();
    const salvar = e.target.closest('[data-salvar]');
    const conferir = e.target.closest('[data-conferir]');
    if (!salvar && !conferir) return;
    const obs = $('[data-obs]', el)?.value.trim() || null;
    try {
      if (conferir) { await painel.fechamento.conferir(mes + '-01', obs); toast('Mês marcado como conferido.', 'ok'); carregar(); }
      else { await painel.fechamento.salvar(mes + '-01', { observacoes: obs }); toast('Observações salvas.', 'ok'); }
    } catch (err) { toast(err.message, 'erro'); }
  });
  el.addEventListener('change', (e) => {
    if (e.target.matches('[data-escolher]') && /^\d{4}-\d{2}$/.test(e.target.value)) { mes = e.target.value; carregar(); }
  });

  await carregar();
}
