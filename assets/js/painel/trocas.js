// =====================================================================
// Trocas com a fábrica (Ortobom): lista por etapa, nova troca e avanço de etapa.
// Troca da loja: o item avariado fica travado no estoque (aparece com *) até o novo chegar.
// Troca de cliente: o novo chega e vai para o cliente; não entra no estoque.
// =====================================================================
import { painel, fmt, hojeSP, supabase } from '../api.js';
import { h, raw, $, $$ } from '../html.js';
import { icp, ROT, toast, modal, confirmar, carregando, vazio, erroBloco } from './ui.js';

export const ETAPAS = ['aprovada', 'a_caminho', 'chegou', 'concluida', 'recolhida'];
const ESPERANDO = ['aprovada', 'a_caminho'];
const dataBR = (iso) => (iso ? fmt.data(iso + 'T12:00:00Z') : '');
const TAM = { S: 'Solteiro', V: 'Viúva', C: 'Casal', Q: 'Queen', K: 'King' };
const nomeTam = (c) => TAM[c] || c || '';
const nomeProduto = (t) => `${t.produto_variacoes?.produtos?.nome || 'Produto'} · ${nomeTam(t.produto_variacoes?.tamanho_codigo)}`;
const custoDe = (t) => Number(t.produto_variacoes?.produto_custos?.custo ?? t.produto_variacoes?.produto_custos?.[0]?.custo ?? 0);

/** Rótulo do botão que leva à próxima etapa */
function proximaEtapa(t) {
  const i = ETAPAS.indexOf(t.status);
  if (i < 0 || i >= ETAPAS.length - 1) return null;
  const para = ETAPAS[i + 1];
  const rot = {
    a_caminho: 'Marcar como a caminho',
    chegou: 'O novo chegou',
    concluida: t.tipo === 'cliente' ? 'Entregue ao cliente' : 'Reposto na loja',
    recolhida: 'Antigo recolhido pela fábrica'
  }[para];
  return { para, rot };
}

/** Fotos na ordem da ficha: etiqueta primeiro, depois as do defeito */
function fotosDaTroca(t) {
  const lista = [];
  if (t.foto_etiqueta) lista.push({ caminho: t.foto_etiqueta, rotulo: 'Etiqueta', arquivo: `troca-${t.numero}-etiqueta` });
  (t.fotos || []).forEach((c, i) => lista.push({ caminho: c, rotulo: `Defeito ${i + 1}`, arquivo: `troca-${t.numero}-defeito-${i + 1}` }));
  return lista;
}

/** Tira a foto da troca e apaga o arquivo da pasta privada */
async function removerFoto(t, caminho) {
  const campos = caminho === t.foto_etiqueta ? { foto_etiqueta: null } : { fotos: (t.fotos || []).filter((c) => c !== caminho) };
  const { error } = await supabase.from('trocas').update(campos).eq('id', t.id);
  if (error) throw new Error(error.code === '42501' ? 'Você não tem permissão para fazer isso.' : 'Não foi possível remover a foto.');
  await supabase.storage.from('trocas').remove([caminho]); // se falhar, o arquivo só fica órfão na pasta
}

const LOJA = {
  nome: 'LS Colchões', cnpj: '68.020.458/0001-46', whatsapp: '(31) 97180-1487',
  endereco: "Av. Prefeito João Daher, 1277, loja 3 · Joana D'Arc · Lagoa Santa/MG", site: 'lscolchoes.com.br'
};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Ficha da troca: abre uma página pronta para salvar em PDF ou imprimir */
async function fichaPdf(t) {
  const janela = window.open('', '_blank');
  if (!janela) { toast('Libere as janelas pop-up deste site para gerar a ficha.', 'erro'); return; }
  janela.document.write('<p style="font-family:sans-serif;padding:24px">Montando a ficha da troca…</p>');
  const itens = fotosDaTroca(t);
  const urls = await painel.trocas.urlsFotos(itens.map((i) => i.caminho));
  const etiqueta = itens[0]?.rotulo === 'Etiqueta' ? urls[0] : null;
  const defeitos = itens.map((i, k) => ({ ...i, url: urls[k] })).filter((i) => i.rotulo !== 'Etiqueta' && i.url);
  const nomes = { ...ROT.trocas, concluida: t.tipo === 'cliente' ? 'Entregue ao cliente' : 'Reposto na loja' };
  const logo = new URL('../assets/img/ls-logo-cor.svg', location.href).href;
  const cod = String(t.codigo_barras || '').replace(/\s/g, '');
  const linha = (rot, val) => (val ? `<tr><th>${esc(rot)}</th><td>${val}</td></tr>` : '');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Troca #${t.numero} · ${esc(LOJA.nome)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 24px; font-size: 13px; }
  .cab { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 3px solid #062A4F; padding-bottom: 12px; }
  .cab img { height: 54px; }
  .cab .loja { text-align: right; font-size: 11.5px; line-height: 1.5; color: #333; }
  h1 { font-size: 20px; margin: 18px 0 4px; color: #062A4F; }
  .sub { color: #555; margin: 0 0 14px; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 14px; }
  th, td { text-align: left; padding: 7px 10px; border: 1px solid #d5d9e0; vertical-align: top; }
  th { width: 34%; background: #f3f5f8; font-weight: 600; color: #333; }
  h2 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: #062A4F; margin: 18px 0 6px; }
  .etq { display: flex; gap: 18px; align-items: flex-start; }
  .etq img.foto { width: 300px; max-height: 300px; object-fit: contain; border: 1px solid #ccc; border-radius: 6px; }
  .cod svg { max-width: 100%; }
  .fotos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .fotos figure { margin: 0; break-inside: avoid; }
  .fotos img { width: 100%; height: 260px; object-fit: contain; border: 1px solid #ccc; border-radius: 6px; background: #fafafa; }
  .fotos figcaption { font-size: 11px; color: #555; margin-top: 3px; }
  .visto { border: 2px solid ${t.visto_em ? '#2e7d4f' : '#c9a65a'}; border-radius: 8px; padding: 10px 14px; margin-top: 16px; font-size: 13px; }
  .rod { margin-top: 18px; font-size: 10.5px; color: #777; border-top: 1px solid #ddd; padding-top: 8px; }
  .acoes { position: fixed; bottom: 16px; right: 16px; }
  .acoes button { font: inherit; padding: 8px 14px; border-radius: 8px; border: 0; background: #062A4F; color: #fff; cursor: pointer; }
  @media print { .acoes { display: none; } body { padding: 0; } }
</style></head><body>
<div class="acoes"><button onclick="window.print()">Salvar PDF / Imprimir</button></div>
<div class="cab"><img src="${logo}" alt="${esc(LOJA.nome)}">
  <div class="loja"><strong>${esc(LOJA.nome)}</strong><br>CNPJ ${LOJA.cnpj}<br>${esc(LOJA.endereco)}<br>WhatsApp ${LOJA.whatsapp} · ${LOJA.site}</div></div>
<h1>Solicitação de troca #${t.numero}</h1>
<p class="sub">Revenda Ortobom · aberta em ${fmt.data(t.criado_em)} · situação: ${esc(nomes[t.status] || t.status)}</p>
<h2>Produto</h2>
<table>
  ${linha('Produto', esc(t.produto_variacoes?.produtos?.nome || '—'))}
  ${linha('Tamanho', esc(nomeTam(t.produto_variacoes?.tamanho_codigo) || '—'))}
  ${linha('Código do produto (SKU)', esc(t.produto_variacoes?.sku || ''))}
  ${linha('Tipo de troca', t.tipo === 'cliente' ? 'Produto já vendido a cliente' : 'Produto do estoque da loja')}
  ${t.tipo === 'cliente' ? linha('Cliente', esc([t.clientes?.nome, t.clientes?.cidade].filter(Boolean).join(' · ') || '—')) : ''}
  ${t.tipo === 'cliente' && t.vendas?.numero ? linha('Venda', `#${t.vendas.numero}${t.vendas.data_venda ? ' · ' + fmt.data(t.vendas.data_venda) : ''}`) : ''}
  ${linha('Previsão de chegada do novo', t.previsao ? dataBR(t.previsao) : '')}
</table>
<h2>Etiqueta</h2>
<div class="etq">
  ${etiqueta ? `<img class="foto" src="${etiqueta}" alt="Foto da etiqueta">` : ''}
  <div style="flex:1">
    <table>${linha('Código de barras', esc(cod || 'não informado'))}${linha('Data de fabricação', t.data_fabricacao ? dataBR(t.data_fabricacao) : 'não informada')}</table>
    ${cod ? '<div class="cod"><svg id="barras"></svg></div>' : ''}
  </div>
</div>
<h2>Motivo da troca</h2>
<table>${linha('Motivo / defeito', esc(t.motivo).replace(/\n/g, '<br>'))}${linha('Observação', t.observacao ? esc(t.observacao).replace(/\n/g, '<br>') : '')}</table>
${defeitos.length ? `<h2>Fotos do defeito</h2><div class="fotos">${defeitos.map((d) => `<figure><img src="${d.url}" alt="${esc(d.rotulo)}"><figcaption>${esc(d.rotulo)}</figcaption></figure>`).join('')}</div>` : ''}
<div class="visto">${t.visto_em
    ? `&#10003; <strong>Aprovado</strong> · visto de ${esc(t.visto?.nome || '—')} (representante Ortobom) em ${fmt.dataHora(t.visto_em)}`
    : 'Aguardando o visto de aprovação do representante Ortobom.'}</div>
<p class="rod">Ficha gerada pelo painel da LS Colchões em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.</p>
<script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
<script>
  (function () {
    var cod = ${JSON.stringify(cod)};
    if (cod && window.JsBarcode) {
      try { JsBarcode('#barras', cod, { format: /^\\d{13}$/.test(cod) ? 'EAN13' : 'CODE128', height: 60, width: 2, fontSize: 14, margin: 4 }); }
      catch (e) { try { JsBarcode('#barras', cod, { format: 'CODE128', height: 60, width: 2, fontSize: 14, margin: 4 }); } catch (e2) {} }
    }
    var imgs = Array.prototype.slice.call(document.images);
    Promise.all(imgs.map(function (i) { return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; }); }))
      .then(function () { setTimeout(function () { window.print(); }, 300); });
  })();
</script></body></html>`;
  // página própria (blob) para as imagens e o código de barras carregarem normalmente
  janela.location.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
}

const tagTipo = (tipo) => h`<span class="tag ${tipo === 'cliente' ? 'o-instagram' : 'o-site'}">${tipo === 'cliente' ? 'Cliente' : 'Loja'}</span>`;

function passos(t) {
  if (t.status === 'cancelada') return h`<span class="pill st-mute">Cancelada</span>`;
  const atual = ETAPAS.indexOf(t.status);
  const nomes = { ...ROT.trocas, concluida: t.tipo === 'cliente' ? 'Entregue ao cliente' : 'Reposto na loja' };
  return h`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${ETAPAS.map((s, i) => h`<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px" class="${i <= atual ? 'clr' : 'mut'}"><span class="passo ${i <= atual ? 'on' : ''}">${i + 1}</span>${nomes[s]}</span>`)}</div>`;
}

// ---------------------------------------------------------------------
// Aba Estoque › Trocas
export async function abaTrocas(corpo, ctx) {
  let filtro = 'andamento';
  let lista = [];
  const podeEditar = ctx.pode.editar('estoque');

  async function carregar() {
    try { lista = await painel.trocas.listar(); render(); } catch (err) { corpo.innerHTML = String(erroBloco(err)); }
  }

  function render() {
    const hoje = hojeSP();
    const atrasada = (t) => ESPERANDO.includes(t.status) && t.previsao && t.previsao < hoje;
    const andamento = lista.filter((t) => !['recolhida', 'cancelada'].includes(t.status));
    const grupos = {
      andamento,
      travadas: lista.filter((t) => t.tipo === 'loja' && ESPERANDO.includes(t.status)),
      atrasadas: lista.filter(atrasada),
      recolher: lista.filter((t) => t.status === 'concluida'),
      todas: lista
    };
    const vis = grupos[filtro];
    const custoParado = lista.filter((t) => ESPERANDO.includes(t.status)).reduce((a, t) => a + custoDe(t), 0);

    corpo.innerHTML = String(h`
      <div class="gk">
        <div class="card kpi"><span class="rot">Travadas na loja *</span><span class="num">${grupos.travadas.length}</span></div>
        <div class="card kpi"><span class="rot">Esperando a fábrica</span><span class="num">${lista.filter((t) => ESPERANDO.includes(t.status)).length}</span></div>
        <div class="card kpi"><span class="rot">Atrasadas</span><span class="num ${grupos.atrasadas.length ? 'alerta-txt' : ''}">${grupos.atrasadas.length}</span></div>
        <div class="card kpi"><span class="rot">Antigo a recolher</span><span class="num">${grupos.recolher.length}</span></div>
        <div class="card kpi"><span class="rot">Custo parado em troca</span><span class="num">${fmt.reais(custoParado)}</span></div>
      </div>
      <div class="hd" style="align-items:center">
        <div class="chips">
          ${[['andamento', 'Em andamento'], ['travadas', 'Travadas na loja'], ['atrasadas', 'Atrasadas'], ['recolher', 'A recolher'], ['todas', 'Todas']].map(([k, t]) => h`<button class="chip" data-filtro="${k}" aria-pressed="${String(filtro === k)}">${t} (${grupos[k].length})</button>`)}
        </div>
        ${podeEditar ? h`<button class="btn btn-g btn-p" data-nova>${icp.mais(16)} Nova troca</button>` : ''}
      </div>
      ${vis.length ? h`${vis.map((t) => {
        const prox = proximaEtapa(t);
        return h`<div class="card pilha" data-troca="${t.id}">
          <div class="hd">
            <div><span class="rot">Troca #${t.numero} · ${tagTipo(t.tipo)}</span>
              <h2 class="ttl" style="margin-top:4px">${nomeProduto(t)}${t.tipo === 'loja' && ESPERANDO.includes(t.status) ? h` <span class="alerta-txt" title="Travado no estoque: não pode vender">*</span>` : ''}</h2>
              <span class="mut" style="font-size:13px">Aberta em ${fmt.data(t.criado_em)}${t.previsao && ESPERANDO.includes(t.status) ? ` · previsão de chegada ${dataBR(t.previsao)}` : ''}${t.chegou_em ? ` · chegou em ${dataBR(t.chegou_em)}` : ''}</span>
              ${atrasada(t) ? h` <span class="pill st-warn">Atrasada</span>` : ''}
            </div>
            ${passos(t)}
          </div>
          <div class="g2" style="font-size:14px">
            <div><span class="rot">Motivo</span><div style="white-space:pre-wrap">${t.motivo}</div></div>
            <div><span class="rot">Etiqueta</span><div>${t.codigo_barras ? h`Código de barras <span class="clr">${t.codigo_barras}</span>` : h`<span class="mut">Sem código de barras</span>`}${t.data_fabricacao ? h` · fabricado em <span class="clr">${dataBR(t.data_fabricacao)}</span>` : ''}</div></div>
            ${t.tipo === 'cliente' ? h`<div><span class="rot">Cliente</span><div>${t.clientes?.nome || '—'}${t.vendas?.numero ? h` · <button type="button" class="lnk" data-venda="${t.vendas.id}">venda #${t.vendas.numero}</button>` : ''}</div></div>` : ''}
            ${t.observacao ? h`<div><span class="rot">Observação</span><div class="mut" style="white-space:pre-wrap">${t.observacao}</div></div>` : ''}
          </div>
          ${t.foto_etiqueta || t.fotos?.length ? h`<div data-fotos="${t.id}" style="display:flex;gap:12px;flex-wrap:wrap"><span class="mut" style="font-size:13px">Carregando fotos…</span></div>` : ''}
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            ${t.visto_em ? h`<span class="pill st-ok">${icp.check(12)} Visto de aprovação: ${t.visto?.nome || '—'} em ${fmt.dataHora(t.visto_em)}</span>${podeEditar ? h` <button type="button" class="lnk" data-tirar-visto="${t.id}" style="font-size:13px">Tirar visto</button>` : ''}`
              : podeEditar && t.status !== 'cancelada' ? h`<button class="btn btn-p" data-visto="${t.id}">${icp.check(16)} Dar visto de aprovação (representante)</button>` : h`<span class="pill st-wait">Sem visto de aprovação</span>`}
            <button class="btn btn-p" data-ficha="${t.id}">${icp.orcamentos(16)} Ficha da troca (PDF)</button>
          </div>
          ${podeEditar && !['recolhida', 'cancelada'].includes(t.status) ? h`<div style="display:flex;gap:10px;flex-wrap:wrap">
            ${prox ? h`<button class="btn btn-g btn-p" data-avancar="${t.id}" data-para="${prox.para}">${icp.check()} ${prox.rot}</button>` : ''}
            ${ESPERANDO.includes(t.status) ? h`<button class="btn btn-p" data-previsao="${t.id}">Alterar previsão</button>` : ''}
            <button class="btn btn-p" data-add-fotos="${t.id}">${icp.upload(16)} Fotos</button>
            ${ESPERANDO.includes(t.status) ? h`<button class="btn btn-perigo btn-p" data-cancelar="${t.id}">Cancelar troca</button>` : ''}
          </div>` : ''}
        </div>`;
      })}` : vazio(filtro === 'andamento' ? 'Nenhuma troca em andamento.' : 'Nada por aqui.')}`);

    // fotos: links temporários da pasta privada (etiqueta primeiro), cada uma com "Baixar"
    vis.filter((t) => t.foto_etiqueta || t.fotos?.length).forEach(async (t) => {
      const caixa = $(`[data-fotos="${t.id}"]`, corpo);
      if (!caixa) return;
      const itens = fotosDaTroca(t);
      const urls = await painel.trocas.urlsFotos(itens.map((i) => i.caminho));
      caixa.innerHTML = urls.length
        ? String(h`${itens.map((i, k) => h`<figure style="margin:0;display:flex;flex-direction:column;gap:6px;align-items:flex-start">
            <a href="${urls[k]}" target="_blank" rel="noopener"><img src="${urls[k]}" alt="${i.rotulo}" style="width:110px;height:110px;object-fit:cover;border-radius:10px;border:1px solid var(--linha,#ffffff22)"></a>
            <figcaption class="mut" style="font-size:12px">${i.rotulo}</figcaption>
            <span style="display:flex;gap:12px"><button type="button" class="lnk" style="font-size:12px" data-baixar="${i.caminho}" data-nome="${i.arquivo}">${icp.baixo(12)} Baixar</button>${podeEditar ? h`<button type="button" class="lnk alerta-txt" style="font-size:12px" data-remover-foto="${i.caminho}" data-troca-id="${t.id}">${icp.lixo(12)} Remover</button>` : ''}</span></figure>`)}`)
        : String(h`<span class="mut" style="font-size:13px">Não foi possível abrir as fotos.</span>`);
    });
  }

  corpo.addEventListener('click', async (e) => {
    const fl = e.target.closest('[data-filtro]');
    if (fl) { filtro = fl.dataset.filtro; return render(); }
    if (e.target.closest('[data-nova]')) { if (await novaTroca(ctx)) carregar(); return; }
    function achar(id) { return lista.find((t) => t.id === id); }
    const bx = e.target.closest('[data-baixar]');
    if (bx) {
      try { const u = await painel.trocas.urlBaixar(bx.dataset.baixar, bx.dataset.nome); const a = document.createElement('a'); a.href = u; a.download = bx.dataset.nome; document.body.append(a); a.click(); a.remove(); }
      catch (err) { toast(err.message, 'erro'); }
      return;
    }
    const rf = e.target.closest('[data-remover-foto]');
    if (rf) {
      const t = achar(rf.dataset.trocaId);
      const etq = rf.dataset.removerFoto === t.foto_etiqueta;
      if (!(await confirmar(`Remover esta foto ${etq ? 'da etiqueta' : 'do defeito'} da troca #${t.numero}? Ela é apagada de vez.`, { titulo: 'Remover foto', botao: 'Remover' }))) return;
      try { await removerFoto(t, rf.dataset.removerFoto); toast('Foto removida.', 'ok'); carregar(); }
      catch (err) { toast(err.message || 'Não foi possível remover a foto.', 'erro'); }
      return;
    }
    const fc = e.target.closest('[data-ficha]');
    if (fc) { fichaPdf(achar(fc.dataset.ficha)); return; }
    const vd = e.target.closest('[data-venda]');
    if (vd) { const m = await import('./secoes/vendas.js'); m.detalheVenda(ctx, vd.dataset.venda); return; }
    const av = e.target.closest('[data-avancar]');
    const pv = e.target.closest('[data-previsao]');
    const ft = e.target.closest('[data-add-fotos]');
    const cc = e.target.closest('[data-cancelar]');
    const vs = e.target.closest('[data-visto]');
    const tv = e.target.closest('[data-tirar-visto]');
    try {
      if (vs) {
        const t = achar(vs.dataset.visto);
        if (!(await confirmar(`Dar o visto de aprovação na troca #${t.numero}? Fica registrado o seu nome, a data e a hora.`, { titulo: 'Visto de aprovação', botao: 'Dar visto', perigo: false }))) return;
        await painel.trocas.darVisto(t.id); toast('Visto registrado.', 'ok'); return carregar();
      }
      if (tv) {
        if (!(await confirmar('Tirar o visto de aprovação desta troca?', { botao: 'Tirar visto' }))) return;
        await painel.trocas.tirarVisto(tv.dataset.tirarVisto); return carregar();
      }
      if (av) {
        const t = achar(av.dataset.avancar);
        const msg = av.dataset.para === 'chegou' && t.tipo === 'loja'
          ? 'Confirmar que o produto novo chegou? A trava sai e o item volta a ficar disponível para venda.'
          : `Confirmar: ${proximaEtapa(t).rot.toLowerCase()}?`;
        if (!(await confirmar(msg, { titulo: `Troca #${t.numero}`, botao: 'Confirmar', perigo: false }))) return;
        await painel.trocas.atualizar(t.id, { status: av.dataset.para });
        toast('Troca atualizada.', 'ok'); ctx.atualizarContadores?.();
      } else if (pv) {
        const t = achar(pv.dataset.previsao);
        const ok = await modal({
          titulo: 'Previsão de chegada', confirmar: 'Salvar',
          corpo: h`<label class="lbl">Nova previsão<input class="inp" name="previsao" type="date" value="${t.previsao || ''}"></label>`,
          async aoConfirmar(f) { await painel.trocas.atualizar(t.id, { previsao: f.get('previsao') || null }); }
        });
        if (!ok) return;
        toast('Previsão atualizada.', 'ok');
      } else if (ft) {
        const t = achar(ft.dataset.addFotos);
        const ok = await modal({
          titulo: `Fotos da troca #${t.numero}`, confirmar: 'Enviar',
          corpo: h`<label class="lbl">Foto da etiqueta (código de barras e data de fabricação)${t.foto_etiqueta ? ' · substitui a atual' : ''}<input class="inp" name="etiqueta" type="file" accept="image/*"></label>
            <label class="lbl">Fotos do defeito<input class="inp" name="fotos" type="file" accept="image/*" multiple></label>`,
          async aoConfirmar(f) {
            const etq = f.get('etiqueta');
            const arqs = f.getAll('fotos').filter((a) => a && a.size);
            if (!(etq && etq.size) && !arqs.length) throw new Error('Escolha pelo menos uma foto.');
            if (etq && etq.size) await painel.trocas.trocarEtiqueta(t, etq);
            if (arqs.length) await painel.trocas.adicionarFotos(t, arqs);
          }
        });
        if (!ok) return;
        toast('Fotos enviadas.', 'ok');
      } else if (cc) {
        const t = achar(cc.dataset.cancelar);
        if (!(await confirmar('Cancelar esta troca? Se for da loja, o item volta a ficar disponível para venda.', { botao: 'Cancelar troca' }))) return;
        await painel.trocas.atualizar(t.id, { status: 'cancelada' });
      } else return;
      carregar();
    } catch (err) { toast(err.message, 'erro'); }
  });

  await carregar();
}

// ---------------------------------------------------------------------
// Nova troca (abre do estoque ou da venda). Retorna true se registrou.
export async function novaTroca(ctx, { clienteId = null, clienteNome = '', vendaId = null, tipo = null } = {}) {
  const linhas = (await painel.estoque.matriz()).filter((l) => l.ativo);
  const opcoesVar = (paraLoja) => h`<option value="">Escolha</option>${linhas
    .filter((l) => !paraLoja || l.quantidade > 0)
    .map((l) => h`<option value="${l.variacao_id}">${l.produto} · ${l.tamanho}${paraLoja ? ` (em estoque ${l.quantidade}, disponível ${l.disponivel})` : ''}</option>`)}`;
  const tipoIni = tipo || (clienteId ? 'cliente' : 'loja');

  const ok = await modal({
    titulo: 'Nova troca com a fábrica', confirmar: 'Registrar troca', largura: 680,
    corpo: h`
      <div class="seg" role="radiogroup" style="margin-bottom:4px">
        <label class="sb" style="cursor:pointer"><input type="radio" name="tipo" value="loja" ${tipoIni === 'loja' ? raw('checked') : ''}> Produto da loja</label>
        <label class="sb" style="cursor:pointer"><input type="radio" name="tipo" value="cliente" ${tipoIni === 'cliente' ? raw('checked') : ''}> Produto de cliente</label>
      </div>
      <p class="mut" data-explica style="margin:0;font-size:13px"></p>
      <label class="lbl">Produto e tamanho<select class="inp" name="variacao" data-var required></select></label>
      <div class="pilha" data-bloco-cliente style="gap:10px">
        <label class="lbl">Cliente<input class="inp" data-busca-cli placeholder="Nome ou WhatsApp" value="${clienteNome}" autocomplete="off"></label>
        <input type="hidden" name="cliente_id" value="${clienteId || ''}">
        <div data-res-cli class="pilha" style="gap:6px"></div>
        <label class="lbl">Venda<select class="inp" name="venda_id" data-vendas><option value="">Sem venda vinculada</option></select></label>
      </div>
      <div class="g2">
        <label class="lbl">Código de barras (etiqueta)<input class="inp" name="codigo_barras" inputmode="numeric" maxlength="60"></label>
        <label class="lbl">Data de fabricação (etiqueta)<input class="inp" name="data_fabricacao" type="date"></label>
        <label class="lbl">Previsão de chegada do novo<input class="inp" name="previsao" type="date"></label>
      </div>
      <div class="g2">
        <label class="lbl">Foto da etiqueta (opcional)<input class="inp" name="etiqueta" type="file" accept="image/*"></label>
        <label class="lbl">Fotos do defeito (opcional)<input class="inp" name="fotos" type="file" accept="image/*" multiple></label>
      </div>
      <label class="lbl">Motivo / defeito<textarea class="inp" name="motivo" maxlength="600" required placeholder="Ex.: mola solta no lado direito, tecido rasgado na lateral"></textarea></label>
      <label class="lbl">Observação<textarea class="inp" name="observacao" maxlength="500"></textarea></label>`,
    aoAbrir(form) {
      const sel = $('[data-var]', form);
      const bloco = $('[data-bloco-cliente]', form);
      const explica = $('[data-explica]', form);
      const vendasSel = $('[data-vendas]', form);
      const campoCli = $('[name=cliente_id]', form);
      const tipoAtual = () => $('[name=tipo]:checked', form).value;
      function trocarTipo() {
        const loja = tipoAtual() === 'loja';
        const antes = sel.value;
        sel.innerHTML = String(opcoesVar(loja));
        sel.value = antes;
        bloco.hidden = loja;
        explica.textContent = loja
          ? 'O item avariado fica travado no estoque (aparece com *) e não pode ser vendido até o novo chegar.'
          : 'O avariado volta do cliente e não entra no estoque. O novo chega e vai direto para o cliente.';
      }
      async function carregarVendas(id) {
        vendasSel.innerHTML = '<option value="">Sem venda vinculada</option>';
        if (!id) return;
        try {
          const vs = await painel.trocas.vendasDoCliente(id);
          vendasSel.innerHTML += String(h`${vs.map((v) => h`<option value="${v.id}">#${v.numero} · ${fmt.data(v.data_venda)} · ${v.itens || ''} · ${fmt.reais(v.total)}</option>`)}`);
          if (vendaId) vendasSel.value = vendaId;
        } catch { /* sem vendas */ }
      }
      $$('[name=tipo]', form).forEach((r) => r.addEventListener('change', trocarTipo));
      trocarTipo();
      if (clienteId) carregarVendas(clienteId);

      let espera = null;
      $('[data-busca-cli]', form).addEventListener('input', (e) => {
        campoCli.value = '';
        clearTimeout(espera);
        const termo = e.target.value.trim();
        const res = $('[data-res-cli]', form);
        if (termo.length < 2) { res.innerHTML = ''; return; }
        espera = setTimeout(async () => {
          try {
            const cs = await painel.clientes.buscar(termo);
            res.innerHTML = String(cs.length
              ? h`${cs.map((c) => h`<button type="button" class="btn btn-p" data-cli="${c.id}" data-nome="${c.nome}" style="justify-content:flex-start">${c.nome} <span class="mut">· ${c.whatsapp || ''}${c.cidade ? ' · ' + c.cidade : ''}</span></button>`)}`
              : h`<span class="mut" style="font-size:13px">Nenhum cliente encontrado.</span>`);
          } catch { res.innerHTML = ''; }
        }, 300);
      });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cli]');
        if (!b) return;
        campoCli.value = b.dataset.cli;
        $('[data-busca-cli]', form).value = b.dataset.nome;
        $('[data-res-cli]', form).innerHTML = '';
        carregarVendas(b.dataset.cli);
      });
    },
    async aoConfirmar(f) {
      const tipoSel = f.get('tipo');
      const variacao = f.get('variacao');
      const motivo = String(f.get('motivo') || '').trim();
      if (!variacao) throw new Error('Escolha o produto e o tamanho.');
      if (!motivo) throw new Error('Descreva o motivo ou defeito.');
      if (tipoSel === 'cliente' && !f.get('cliente_id')) throw new Error('Escolha o cliente da lista.');
      const fotos = f.getAll('fotos').filter((a) => a && a.size);
      const etq = f.get('etiqueta');
      await painel.trocas.criar({
        tipo: tipoSel,
        variacao_id: variacao,
        motivo,
        codigo_barras: String(f.get('codigo_barras') || '').trim() || null,
        data_fabricacao: f.get('data_fabricacao') || null,
        previsao: f.get('previsao') || null,
        observacao: String(f.get('observacao') || '').trim() || null,
        cliente_id: tipoSel === 'cliente' ? f.get('cliente_id') : null,
        venda_id: tipoSel === 'cliente' ? (f.get('venda_id') || null) : null
      }, fotos, etq && etq.size ? etq : null);
      toast(tipoSel === 'loja' ? 'Troca registrada. O item ficou travado no estoque.' : 'Troca registrada.', 'ok');
    }
  });
  return !!ok;
}

// ---------------------------------------------------------------------
// Card resumido (visão geral)
export async function cardTrocas() {
  try {
    const r = await painel.trocas.resumo();
    const e = r.porEtapa;
    return h`<div class="card"><div class="hd"><span class="rot">Trocas com a fábrica</span><a class="lnk" href="#/estoque/trocas">Ver trocas</a></div>
      ${r.total ? h`<div class="gk" style="margin-top:12px;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">
        <div><span class="rot">Travadas na loja *</span><div class="num" style="font-size:28px">${r.travadas}</div></div>
        <div><span class="rot">Aprovadas</span><div class="num" style="font-size:28px">${e.aprovada || 0}</div></div>
        <div><span class="rot">A caminho</span><div class="num" style="font-size:28px">${e.a_caminho || 0}</div></div>
        <div><span class="rot">Chegaram</span><div class="num" style="font-size:28px">${e.chegou || 0}</div></div>
        <div><span class="rot">A recolher</span><div class="num" style="font-size:28px">${e.concluida || 0}</div></div>
        <div><span class="rot">Custo parado</span><div class="num" style="font-size:28px">${fmt.reais(r.custoParado)}</div></div>
      </div>
      ${r.atrasadas ? h`<p class="alerta-txt" style="margin:10px 0 0;font-size:13px">${r.atrasadas} troca(s) com a previsão de chegada vencida.</p>` : ''}
      <p class="mut" style="margin:8px 0 0;font-size:12px">* Itens travados contam no estoque, mas não podem ser vendidos até o novo chegar.</p>` : vazio('Nenhuma troca em andamento.')}
    </div>`;
  } catch { return ''; }
}
