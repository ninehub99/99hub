/* 99 HUB, versão de teste. Uma tela para cada função: loja, preparação, estoque, compras e dono.
   api.rpc(nome, dados) fala com a base. Erros: {rede:true} = sem conexão, {sessao:true} = precisa entrar de novo, senão {message}. */
function HUB(root, api, opt = {}) {
  const LOGO = opt.logo || 'icon-192.png', guarda = opt.guarda || localStorage, chaves = () => guarda.chaves ? guarda.chaves() : Object.keys(guarda);
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const N = v => v == null ? '–' : (+v).toLocaleString('pt-BR', {maximumFractionDigits: 3});
  const fz = {timeZone: 'America/Sao_Paulo'};
  const dia = d => new Date(d).toLocaleDateString('sv', fz), hoje = () => dia(Date.now());
  const quando = d => !d ? '' : (dia(d) == hoje() ? 'hoje, ' : new Date(d).toLocaleDateString('pt-BR', {...fz, day: '2-digit', month: '2-digit'}) + ', ') + new Date(d).toLocaleTimeString('pt-BR', {...fz, hour: '2-digit', minute: '2-digit'});
  const prev = d => !d ? 'sem previsão' : d == hoje() ? 'chega hoje' : (d < hoje() ? 'atrasada, era ' : 'chega ') + d.slice(8) + '/' + d.slice(5, 7);
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  const ST = {na_fila: ['Na fila', 'y'], separando: ['Separando', 'p'], a_caminho: ['A caminho', 'b'], recebido: ['Recebido', 'g'], cancelado: ['Cancelado', ''], nao_atendido: ['Sem estoque', 'r'], a_chegar: ['A chegar', 'b'], chegou: ['Chegou', 'g'], cancelada: ['Cancelada', ''], pronto: ['Pronto', 'g']};
  const tag = s => `<span class="st ${ST[s][1]}">${ST[s][0]}</span>`;
  const MARCA = {nine_nine: 'Nine Nine', vila_traduca: 'Vila Traduca'}, LISTA = {loja: 'Lista da loja', salao: 'Lista do salão', preparacao: 'Lista da Preparação', vila_traduca: 'Lista da Vila Traduca'};
  const MOT = ['Sem estoque', 'Loja já tem bastante', 'Outro motivo'], MOTR = ['Não veio', 'Veio com defeito', 'Outro motivo'];
  let cat, D, IT, eu, v = {t: 'home'}, busca = '', aberto = {}, dlg, aviso, taviso, net = true, box = [], ras = {}, det = {}, res, per = 0, ppl, pend = false, vistos, vivo = true, enviando;

  // ---------- memória do celular, separada por pessoa
  const K = k => 'hub.' + (eu ? eu.id : '') + '.' + k;
  const le = (k, p) => { try { return JSON.parse(guarda.getItem(K(k))) ?? p } catch { return p } };
  const poe = (k, x) => { try { guarda.setItem(K(k), JSON.stringify(x)) } catch { diz('A memória do celular está cheia. Não feche o app antes de enviar.', 1) } };
  const salva = () => poe('ras', ras);
  // Um registro por envio: duas abas abertas não apagam o trabalho uma da outra.
  const leBox = () => { const p = K('box.'); return box = chaves().filter(k => k.startsWith(p)).map(k => { try { return JSON.parse(guarda.getItem(k)) } catch {} }).filter(Boolean).sort((a, b) => a.em - b.em || (a.o || 0) - (b.o || 0)) };
  const tira = b => { guarda.removeItem(K('box.' + b.k)); leBox() };

  const diz = (t, bad) => { aviso = [t, bad]; clearTimeout(taviso); taviso = setTimeout(() => { aviso = null; const t = root.querySelector('.toast'); t && t.remove() }, bad ? 6000 : 3000); desenha() };
  const loc = i => (cat.locais.find(l => l.id == i) || {nome: i}).nome;
  const it = i => IT[i] || [i, 'Item ' + i, '', ''];
  const passo = i => it(i)[2] == 'kg' ? .5 : 1;
  const ped = i => (D.pedidos || []).find(p => p.id == i), cmp = i => (D.compras || []).find(c => c.id == i), prd = i => (D.preparados || []).find(c => c.id == i), fl = i => (D.fila || []).find(f => f.id == i), cnt = i => (D.contagens || []).find(c => c.id == i);
  const TIPO = {preparo: 'Precisam de preparo', preparada: 'Prontos da Preparação', direta: 'Vão direto, sem preparo'}, tipo = i => it(i)[4] || 'direta', todos = () => Object.keys(IT).map(Number);
  const MES = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', {month: 'long'}), prep = () => eu.papel == 'preparacao', casa = () => prep() ? 'mp' : 'home';
  // A Preparação guarda e separa os itens prontos. Num pedido de loja, eles são a parte dela; o resto é do estoque.
  const daPrep = (p, l) => p.tipo == 'pedido' && p.local != 'pre' ? (l || p.it || []).filter(x => x[1] != null && tipo(x[0]) == 'preparada') : [], SEMP = 'Preparação não separou';
  const secao = i => /BURGER$/.test(it(i)[3]) ? 'Burger' : 'Preparação', partes = l => ['Preparação', 'Burger'].map(n => [n, l.filter(x => secao(x[0]) == n).length]).filter(x => x[1]).map(x => x[1] + ' de ' + x[0]).join(' e ');
  const porGrupo = (ids, f, feito) => [...new Set(ids.map(i => it(i)[3]))].sort().map(g => { const l = ids.filter(i => it(i)[3] == g); return `<div class="g"><div class="gh">${E(g)}<i>${feito ? l.filter(feito).length + ' de ' : ''}${l.length}</i></div>${l.map(f).join('')}</div>` }).join('');
  const aberto1 = f => !f.pr && ['na_fila', 'separando'].includes(f.st);
  // Do dia 25 ao dia 5 a tela oferece marcar a contagem que fecha o mês.
  const fecha = () => { const h = hoje(), d = +h.slice(8); if (d >= 25) return h.slice(0, 8) + '01'; if (d > 5) return null; const x = new Date(h.slice(0, 8) + '01T12:00'); x.setMonth(x.getMonth() - 1); return x.toLocaleDateString('sv').slice(0, 8) + '01' };
  // Estoque mínimo: a contagem abaixo dele vira lista de compras, já descontado o que está a chegar.
  const doEst = () => todos().filter(i => tipo(i) != 'preparada' && !it(i)[5]), min = i => +(D.min || {})[i] || 0, central = () => (cat.locais.find(l => l.tipo == 'estoque') || {}).id;
  const vem = i => r3((D.compras || []).filter(c => c.st == 'a_chegar' && c.dest == central()).reduce((s, c) => s + (+(c.it.find(x => x[0] == i) || [])[1] || 0), 0));
  const repor = (i, tem) => min(i) && tem < min(i) ? Math.max(0, r3(min(i) - tem - vem(i))) : 0;
  const semContar = () => doEst().filter(i => { const u = (D.ultima || {})[i]; return !u || Date.now() - new Date(u[2]) > 7 * 864e5 }).length;
  // Pães: a loja pede direto à padaria. Aqui fica o registro por dia da semana. D.paes = [local, dia, item, quantidade].
  const paes = () => todos().filter(i => /^PÃO/.test(it(i)[1])), soma = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv') };
  const semana = n => { const h = hoje(), w = (new Date(h + 'T12:00').getDay() + 6) % 7, a = soma(h, 7 * n - w); return [0, 1, 2, 3, 4, 5, 6].map(i => soma(a, i)) };
  const pao = (l, d, i) => { const x = (D.paes || []).find(x => x[0] == l && x[1] == d && x[2] == i); return x ? +x[3] : null }, temSem = (l, S) => S.some(d => paes().some(i => pao(l, d, i) != null));
  const chegouPao = (l, d, i) => { let t = null; (D.compras || []).forEach(c => { if (c.dest == l && c.st == 'chegou' && dia(c.chegou) == d) { const x = c.it.find(x => x[0] == i); if (x && x[2] != null) t = (t || 0) + +x[2] } }); return t };
  // Semana ainda não salva vem preenchida com a anterior, para o gerente só ajustar.
  const vPao = (d, i, S) => (ras.pao || {})[d + '|' + i] ?? pao(eu.local, d, i) ?? (temSem(eu.local, S) ? null : pao(eu.local, soma(d, -7), i));
  const curto = i => { const n = it(i)[1].replace(/^PÃO /, ''); return n[0] + n.slice(1).toLowerCase() }, DS = d => { const n = new Date(d + 'T12:00').toLocaleDateString('pt-BR', {weekday: 'long'}).replace('-feira', ''); return n[0].toUpperCase() + n.slice(1) }, dm = d => d.slice(8) + '/' + d.slice(5, 7);
  const naFila = i => box.find(b => b.id == i && !b.erro);
  const r3 = x => Math.round(x * 1000) / 1000;

  // ---------- base
  let catEm = 0;
  function usaCat(c) { cat = c; eu = c.eu; IT = Object.fromEntries((c.itens || []).map(i => [i[0], i])) }
  async function recat() { const q = api.quem(), c = await api.rpc('catalogo'); if (api.quem() != q) return false; if (!c.eu || !c.eu.papel) { saiu('Seu acesso ainda não foi liberado. Fale com o responsável.'); return false } catEm = Date.now(); guarda.setItem('hub.cat.' + q, JSON.stringify(c)); usaCat(c); return true }
  function comeca() { ras = le('ras', {}); leBox(); D = le('D', {pedidos: [], compras: [], faltas: [], preparados: [], contagens: []}); det = {}; res = ppl = null; vistos = null; v = {t: eu.papel == 'dono' ? 'resumo' : 'home'}; desenha() }
  async function entra() { // abre na hora com o que já está guardado desta mesma pessoa, e atualiza em seguida
    const q = api.quem(); let c = null; try { c = JSON.parse(guarda.getItem('hub.cat.' + q)) } catch {}
    if (c && c.eu && c.eu.id == q) { usaCat(c); comeca() } else { v = {t: 'abrindo'}; desenha() }
    const antes = eu && eu.papel + eu.local;
    try { if (!await recat()) return; if (eu.papel + eu.local != antes) comeca() } catch (e) { if (e.velha || api.quem() != q) return; if (e.sessao) return saiu(e.message); if (!eu) { v = {t: 'abrindo', msg: 'Sem internet. Tente de novo.'}; return desenha() } net = false; return desenha(true) }
    await puxa(1); envia() }
  function saiu(msg) { dlg = null; api.sair && api.sair(); if (eu) try { guarda.removeItem(K('D')) } catch {} eu = null; v = {t: 'login', msg}; desenha() }
  let cheioEm = 0;
  async function puxa(tudo) {
    if (!eu || !vivo) return; const q = eu.id; if (Date.now() - cheioEm > 18e4) tudo = 1; // de tempos em tempos baixa tudo, para nada ficar escondido
    try { const n = await api.rpc('painel', {p_ver: tudo ? null : D.ver ?? null}); if (!eu || eu.id != q) return; net = true; if (tudo) cheioEm = Date.now();
      if (n.pedidos) { D = n; det = {}; poe('D', D); if (v.t == 'resumo') resumo();
        if (eu.papel == 'estoque' || prep()) { const f = (prep() ? (D.fila || []).filter(aberto1) : D.pedidos.filter(p => p.st == 'na_fila')).map(p => p.id); if (vistos && f.some(i => !vistos.includes(i))) { toca(); diz('Chegou pedido novo.') } vistos = f } }
    } catch (e) { if (e.velha || !eu || eu.id != q) return; if (e.sessao) return saiu(e.message); net = !e.rede }
    leBox(); desenha(true) }
  // Fila de envio do celular: guarda antes de mandar, na ordem. O código criado aqui impede duplicar.
  function manda(fn, dados, nome, id) { const k = uuid(), b = {k, fn, dados: /^(enviar|receber|receber_compra|separar_preparacao|avisar_acabando)$/.test(fn) ? {...dados, p_k: k} : dados, nome, id, quem: eu.nome, em: Date.now(), o: ++ordem}; poe('box.' + k, b); leBox(); return envia() }
  let ordem = 0;
  async function envia() {
    if (enviando || !eu) return; enviando = true; const q = eu.id, troca = () => !eu || eu.id != q || api.quem() != q;
    try { for (;;) { if (troca()) return; const b = leBox().find(b => !b.erro); if (!b) break;
      try { await api.rpc(b.fn, b.dados); if (troca()) { guarda.removeItem('hub.' + q + '.box.' + b.k); return } net = true; tira(b) }
      catch (e) { if (troca() || e.velha) return; if (e.rede) { net = false; break } if (e.sessao) return saiu(e.message); poe('box.' + b.k, {...b, erro: e.message}); leBox(); aviso = null } } } finally { enviando = false }
    await puxa() }
  async function agora(fn, dados, ok) { // ações que só valem com internet
    const q = eu.id; try { await api.rpc(fn, dados); if (!eu || eu.id != q) return; net = true; await puxa(); ok && diz(ok); return true }
    catch (e) { if (e.velha || !eu || eu.id != q) return; if (e.sessao) return saiu(e.message); if (e.rede) net = false; else await puxa(); diz(e.rede ? 'Sem internet. Tente de novo quando a conexão voltar.' : e.message, 1); return false } }
  async function abre(id) { if (det[id]) return; const q = eu.id; try { const x = await api.rpc('abrir', {p_id: id}); if (!eu || eu.id != q) return; det[id] = x; desenha(true) } catch (e) { if (e.sessao && eu && eu.id == q) saiu(e.message) } }
  async function resumo() { const d = new Date(); const de = dia(+d - per * 864e5); const q = eu.id, pp = per; try { const x = await api.rpc('resumo', {p_de: de, p_ate: hoje(), p_local: null}); if (!eu || eu.id != q || pp != per) return; res = x; desenha(true) } catch (e) { if (e.velha || !eu || eu.id != q) return; e.sessao ? saiu(e.message) : (net = !e.rede, desenha(true)) } }
  async function pessoas() { const q = eu.id; try { const x = await api.rpc('pessoas'); if (!eu || eu.id != q) return; ppl = x; desenha(true) } catch (e) { if (e.velha || !eu || eu.id != q) return; diz(e.message || 'Sem internet.', 1) } }
  function toca() { try { const c = new (window.AudioContext || webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g).connect(c.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .7); o.start(); o.stop(c.currentTime + .7) } catch {} }

  // ---------- peças da tela
  const nome = (i, s) => `<div class="m">${E(it(i)[1])}<span class="u">${E(it(i)[2])}</span>${s ? `<span class="s">${s}</span>` : ''}</div>`;
  const step = (k, i, q) => `<div class="step"><button data-a="mais:${k}:${i}:-1" aria-label="Diminuir">−</button><input inputmode="decimal" data-q="${k}:${i}" value="${q ? N(q).replace(/\./g, '') : ''}" placeholder="0" aria-label="Quantidade de ${E(it(i)[1])}"><button data-a="mais:${k}:${i}:1" aria-label="Aumentar">+</button></div>`;
  const bar = (t, b, a, off, x = '') => `<div class="bar">${t ? `<p>${t}</p>` : ''}${x ? '<div class="two">' + x : ''}<button class="big" data-a="${a}" ${off ? 'disabled' : ''}>${b}</button>${x ? '</div>' : ''}</div>`;
  const vazio = t => `<div class="emp">${t}</div>`;
  const nIt = n => n + (n == 1 ? ' item' : ' itens');
  const cartao = (p, c = '') => `<button class="c ${c}" data-a="ver:${p.id}"><span class="h"><b>${eu.papel == 'loja' || eu.papel == 'preparacao' ? (p.tipo == 'pedido' ? 'Pedido ' : 'Envio ') + p.n : E(loc(p.local))}</b>${tag(p.st)}</span><span class="s">${eu.papel == 'loja' || eu.papel == 'preparacao' ? '' : (p.tipo == 'pedido' ? 'Pedido ' : 'Envio sem pedido ') + p.n + ', '}${nIt(p.qi)}, ${E(p.por)}, ${quando(p.em)}${p.marca != 'nine_nine' ? ', ' + MARCA[p.marca] : ''}${p.lista == 'salao' ? ', salão' : ''}</span>${p.st == 'separando' ? `<span class="s">Separando: ${E(p.sepn)}</span>` : ''}${p.qp && ['estoque', 'dono'].includes(eu.papel) && ['na_fila', 'separando'].includes(p.st) ? `<span class="s"><span class="st ${p.pr ? 'g' : 'y'}">${p.pr ? 'Preparação entregou' : `Preparação separando ${nIt(p.qp)}`}</span></span>` : ''}${p.obs ? `<div class="obs">${E(p.obs)}</div>` : ''}</button>`;
  const cartaoF = (f, c = '') => `<button class="c ${c}" data-a="ver:${f.id}"><span class="h"><b>${E(loc(f.local))}</b><span class="st ${f.st == 'cancelado' ? '' : f.pr ? 'g' : 'y'}">${f.st == 'cancelado' ? 'Cancelado' : f.pr ? 'Entregue' : 'Separar'}</span></span><span class="s">Pedido ${f.n}, ${partes(f.it)}, ${E(f.por)}, ${quando(f.em)}${f.lista == 'salao' ? ', salão' : ''}</span>${f.obs ? `<div class="obs">${E(f.obs)}</div>` : ''}</button>`;
  const cartaoC = c => `<button class="c" data-a="ver:${c.id}"><span class="h"><b>${E(c.forn)}</b>${tag(c.st)}</span><span class="s">Compra ${c.n}, ${nIt(c.it.length)}, para ${E(loc(c.dest))}${c.st == 'a_chegar' ? ', <b style="font-size:14px">' + prev(c.prev) + '</b>' : c.chegou ? ', ' + quando(c.chegou) : ''}</span></button>`;
  function escolhe(k, ids, linha, tem) { // lista de itens com busca e grupos
    const c = ras[k] || {}, b = busca.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), g = {};
    ids.forEach(i => { if (b && !it(i)[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(b)) return; (g[it(i)[3]] ||= []).push(i) });
    const gs = Object.keys(g);
    return `<div class="fld"><input type="search" data-busca placeholder="Procurar item" aria-label="Procurar item" value="${E(busca)}"></div>` + (gs.map(n => { const m = g[n].filter(i => tem ? tem(i) : c[i]).length, op = b || aberto[k + n] || gs.length == 1;
      return `<div class="g"><button class="gh" data-a="grupo:${E(k + n)}" aria-expanded="${!!op}">${E(n)}<i>${m ? m + ' de ' : ''}${g[n].length} ${op ? '▴' : '▾'}</i></button>${op ? g[n].map(i => linha ? linha(i) : `<div class="r ${c[i] ? 'f' : ''}">${nome(i)}${step(k, i, c[i])}</div>`).join('') : ''}</div>` }).join('') || vazio('Nenhum item com esse nome.')) }
  const lista = l => (cat.listas || {})[l] || [];
  const minhas = () => [...new Set((cat.usa || []).filter(u => u[0] == eu.local).flatMap(u => lista(u[2])))], naLoja = () => todos().filter(i => it(i)[5]);
  const cx = (k, i, t) => `<label class="cx"><span>${t}</span><input inputmode="decimal" data-n="${k}:${i}" value="${(ras[k] || {})[i] == null ? '' : N(ras[k][i]).replace(/\./g, '')}" aria-label="${t}, ${E(it(i)[1])}"></label>`;
  const linhaC = i => { const u = (D.ultima || {})[i], f = (D.faltas || []).find(f => f.item == i), est = eu.papel == 'estoque', on = (ras.ct || {})[i] != null; return `<div class="r ${on ? 'f' : ''}">${nome(i, [u ? `Última: ${N(u[0])}${est && +u[1] ? ', pediu ' + N(u[1]) : ''}, ${quando(u[2]).split(',')[0]}` : '', est && min(i) ? 'Mínimo ' + N(min(i)) : '', est && vem(i) ? N(vem(i)) + ' a chegar' : '', est && f && f.faltou ? 'Faltou ' + N(f.faltou) + ' para as lojas' : ''].filter(Boolean).join('. '))}${cx('ct', i, 'Tem')}${est ? cx('cp', i, 'Comprar') : ''}</div>` };
  const comprar = () => (D.faltas || []).filter(f => tipo(f.item) != 'preparada'), preparar = () => (D.faltas || []).filter(f => tipo(f.item) == 'preparada');
  const cartaoP = p => `<button class="c" data-a="ver:${p.id}"><span class="h"><b>Produção ${p.n}</b>${tag(p.st)}</span><span class="s">${nIt(p.it.filter(x => x[1] != null || x[2] != null).length)}, ${E(p.por)}, ${quando(p.em)}</span>${p.obs ? `<div class="obs">${E(p.obs)}</div>` : ''}</button>`;
  const cartaoK = c => `<button class="c" data-a="ver:${c.id}"><span class="h"><b>${eu.papel == 'dono' ? E(loc(c.local)) : 'Contagem ' + c.n}</b>${c.mes ? `<span class="st g">Fim de ${MES(c.mes)}</span>` : ''}</span><span class="s">${nIt(c.qi)}, ${E(c.por)}, ${quando(c.em)}${c.qp ? `, ${c.qp} para repor` : ''}</span></button>`;
  const contagens = () => (D.contagens || []).map(cartaoK).join('') || vazio('Nenhuma contagem ainda.');
  const cheio = k => Object.entries(ras[k] || {}).filter(([i, q]) => !isNaN(i) && q > 0).map(([i, q]) => ({item: +i, qtd: q}));
  const decide = (k, i, ref, t, L, M, sub) => { const d = (ras[k] || {})[i], q = d && d.q, s = !d ? '' : q >= ref ? 'ok' : q > 0 ? 'par' : 'zero', p = passo(i);
    return `<div class="r ${s}">${nome(i, sub)}<div class="q">${t} <b>${N(ref)}</b></div><div class="dec">${[['ok', ref], ['par', r3(Math.max(ref - p, p < ref ? p : 0))], ['zero', 0]].map((o, j) => `<button data-a="dec:${k}:${i}:${o[1]}" class="${s == o[0] ? 'on' : ''}" aria-pressed="${s == o[0]}" ${j == 1 && ref <= p ? 'disabled' : ''}>${L[j]}</button>`).join('')}</div>${s && s != 'ok' || q > ref ? `<div class="x">${s == 'par' || q > ref ? step(k, i, q) : ''}${q < ref ? `<select data-m="${k}:${i}" aria-label="Motivo">${M.map(m => `<option ${m == (d.m || M[0]) ? 'selected' : ''}>${m}</option>`).join('')}</select>` : ''}</div>` : ''}<div class="prt">Separado: ______</div></div>` };
  const extras = (k, base, t) => { const e = Object.keys(ras[k] || {}).filter(i => !isNaN(i) && !base.includes(+i)); return (e.length ? `<h2>${t}</h2><div class="g">${e.map(i => `<div class="r f">${nome(i)}${step(k, i, ras[k][i].q)}</div>`).join('')}</div>` : '') };
  const saida = (k, base, M) => Object.entries(ras[k] || {}).filter(([i, d]) => !isNaN(i) && (base[i] !== undefined || d.q > 0)).map(([i, d]) => ({item: +i, qtd: d.q, ...(base[i] !== undefined && d.q < base[i] ? {motivo: d.m || M[0]} : {})}));
  const hist = id => { const d = det[id]; return d && d.log ? `<h2>O que aconteceu</h2><ul class="log">${d.log.map(l => `<li><b>${E(l.quem)}</b> ${E(l.acao)}, ${quando(l.em)}${l.motivo ? `<span class="s">${E(l.motivo)}</span>` : ''}</li>`).join('')}</ul>` : '' };
  const itens = (l, cab) => `<div class="tw"><table><thead><tr><th>Item</th>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr><td>${E(it(x[0])[1])} <span class="u">${E(it(x[0])[2])}</span>${x[4] || x[5] ? `<span class="s">${E([...new Set([x[4], x[5]].filter(Boolean))].join('. '))}</span>` : ''}</td>${cab.map((c, j) => `<td class="${j && x[j + 1] != null && x[j] != null && +x[j + 1] < +x[j] ? 'd' : ''}">${N(x[j + 1])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const quem = p => ({loja: 1, preparacao: 1})[p] ? 'loja' : p;

  // ---------- telas
  function tela() {
    const L = quem(eu.papel), faltas = D.faltas || [];
    const cab = (t, s, h, volta) => `<div class="top" style="--h:${h || 'var(--ink)'}">${volta ? '<button data-a="volta">‹ Voltar</button>' : `<img alt="" src="${LOGO}">`}<div class="t"><b>${E(t)}</b><span>${E(s)}</span></div>${volta ? '' : '<button data-a="sair">Sair</button>'}</div>`;
    const onde = eu.papel == 'dono' ? eu.nome : (eu.local ? loc(eu.local) : 'Compras') + ', ' + eu.nome;
    const presos = box.filter(b => b.erro), esp = box.length - presos.length;
    const rede = (esp ? `<div class="net">${esp == 1 ? '1 envio guardado' : esp + ' envios guardados'} neste celular, aguardando internet.</div>` : !net ? '<div class="net">Sem internet. Você pode continuar, nada se perde.</div>' : '') + presos.map(b => `<div class="net bad">${E(b.nome)} não foi aceito: ${E(b.erro)} <div class="acs"><button data-a="refaz:${b.k}">Corrigir</button><button data-a="insiste:${b.k}">Tentar de novo</button><button data-a="descarta:${b.k}">Descartar</button></div></div>`).join('');
    const nav = {estoque: [['home', 'Fila', D.pedidos.filter(p => p.st == 'na_fila').length], ['env', 'Enviados'], ['com', 'Chegadas', D.compras.filter(c => c.st == 'a_chegar' && c.prev && c.prev <= hoje()).length], ['cont', 'Contagem', semContar() ? '!' : 0]], loja: prep() ? [['home', 'Fila', (D.fila || []).filter(f => aberto1(f) && !naFila(f.id)).length], ['mp', 'Pedir', D.pedidos.filter(p => p.st == 'a_caminho').length], ['pronto', 'Produção', preparar().length], ['cont', 'Contagem']] : [['home', 'Pedidos'], ['pao', 'Pães', temSem(eu.local, semana(0)) ? 0 : '!'], ['cont', 'Contagem']], compras: [['home', 'Comprar', comprar().length], ['com', 'Compras feitas'], ['min', 'Mínimos']], dono: [['resumo', 'Resumo'], ['pedidos', 'Pedidos'], ['com', 'Compras'], ['pao', 'Pães'], ['cont', 'Contagens'], ['pessoas', 'Pessoas']]}[L];
    const base = (corpo, b = '') => cab('99 HUB', onde) + rede + (nav ? `<div class="nav">${nav.map(n => `<button data-a="ir:${n[0]}" class="${v.t == n[0] ? 'on' : ''}">${n[1]}${n[2] ? `<span class="n">${n[2]}</span>` : ''}</button>`).join('')}</div>` : '') + `<div class="scr">${corpo}</div>` + b;
    const sub = (t, s, h, corpo, b = '') => cab(t, s, h, 1) + rede + `<div class="scr">${corpo}</div>` + b;

    if (v.t == 'ver') { const p = ped(v.id), c = cmp(v.id), d = prd(v.id), k = cnt(v.id), f = fl(v.id); if (p) return verPedido(p, sub, L); if (f) return verFila(f, sub); if (c) return verCompra(c, sub, L); if (d) return verPreparado(d, sub, L); if (k) return verContagem(k, sub); v = {t: L == 'dono' ? 'resumo' : 'home'} }

    if (v.t == 'novo') { // loja pede, ou estoque manda sem pedido
      const av = L == 'estoque', usa = (cat.usa || []).filter(u => u[0] == (av ? ras.avLocal : eu.local)), u = usa[Math.min(ras.usa || 0, usa.length - 1)], k = av ? 'avulso' : 'ped' + (u ? u[1] + u[2] : ''), n = cheio(k).length;
      return sub(av ? 'Envio sem pedido' : 'Novo pedido', av ? 'Do estoque para a loja' : onde, av ? 'var(--env)' : 'var(--sol)',
        (av ? `<div class="fld"><label for="hl">Para onde vai</label><select id="hl" data-r="avLocal"><option value="">Escolha</option>${cat.locais.filter(l => l.tipo != 'estoque').map(l => `<option value="${l.id}" ${ras.avLocal == l.id ? 'selected' : ''}>${E(l.nome)}</option>`).join('')}</select></div>` : '') +
        (usa.length > 1 ? `<div class="seg">${usa.map((x, i) => `<button data-a="usa:${i}" class="${x == u ? 'on' : ''}">${x[1] == 'nine_nine' ? LISTA[x[2]] : MARCA[x[1]]}</button>`).join('')}</div>` : '') +
        (u ? escolhe(k, lista(u[2]), av ? 0 : i => `<div class="r ${(ras[k] || {})[i] ? 'f' : ''}">${nome(i, (D.ultima || {})[i] ? `Tinha ${N(D.ultima[i][0])}, contado ${quando(D.ultima[i][2]).split(',')[0]}` : '')}${step(k, i, (ras[k] || {})[i])}</div>`) + `<div class="fld"><label for="ho">Recado para ${av ? 'a loja' : 'o estoque'} (opcional)</label><textarea id="ho" rows="2" maxlength="500" data-r="obs">${E(ras.obs || '')}</textarea></div>` : ''),
        bar(n ? nIt(n) + '. A lista fica guardada se você sair.' : 'Escolha os itens e as quantidades.', av ? 'Enviar para a loja' : 'Enviar ao estoque', `${av ? 'avulso' : 'pedir'}:${k}:${u ? u[1] + ':' + u[2] : ''}`, !n || !u)) }

    if (v.t == 'comprar') { const k = 'compra', n = cheio(k).length;
      return sub('Nova compra', 'Compras', 'var(--com)', `<div class="fld"><label for="hf">Fornecedor</label><input id="hf" data-r="forn" list="hfl" maxlength="80" autocomplete="off" value="${E(ras.forn || '')}"><datalist id="hfl">${[...new Set(D.compras.map(c => c.forn))].map(f => `<option value="${E(f)}">`).join('')}</datalist></div>
        <div class="fld"><label for="hd">Onde vai chegar</label><select id="hd" data-r="dest">${cat.locais.slice().sort((a, b) => (b.tipo == 'estoque') - (a.tipo == 'estoque')).map(l => `<option value="${l.id}" ${ras.dest == l.id ? 'selected' : ''}>${E(l.nome)}</option>`).join('')}</select></div>
        <div class="fld"><label for="hp">Previsão de chegada</label><input id="hp" type="date" data-r="prev" value="${E(ras.prev || '')}"></div>
        ${n ? `<h2>Itens desta compra</h2><div class="g">${cheio(k).map(x => { const f = faltas.find(f => f.item == x.item); return `<div class="r f">${nome(x.item, f ? `${f.faltou ? 'Faltou ' + N(f.faltou) : ''}${f.acabando ? (f.faltou ? '. ' : '') + 'Está acabando' : ''}` : '')}${step(k, x.item, x.qtd)}</div>` }).join('')}</div>` : ''}<h2>Incluir outro item</h2>${escolhe(k, todos().filter(i => tipo(i) != 'preparada'))}`,
        bar('Sem preço aqui. O valor vem da nota, na área financeira.', `Registrar compra de ${nIt(n)}`, 'comprar', !n || (ras.forn || '').trim().length < 2)) }

    if (v.t == 'cont') return base((['estoque', 'dono'].includes(L) ? `${L == 'estoque' && semContar() ? `<div class="obs" style="margin-bottom:10px">${nIt(semContar())} sem contagem nos últimos 7 dias. Conte o estoque pelo menos uma vez por semana.</div>` : ''}<button class="sec" style="margin:0 0 12px" data-a="ir:min">Estoque mínimo: ${doEst().filter(min).length} de ${nIt(doEst().length)}</button>` : '') + contagens(), L == 'dono' ? '' : bar(Object.keys(ras.ct || {}).length ? 'Você tem uma contagem começada.' : '', Object.keys(ras.ct || {}).length ? 'Continuar a contagem' : 'Contar agora', 'ir:contar'));

    if (v.t == 'pao') { const n = ras.psem || 0, S = semana(n), P = paes(), dono = L == 'dono', seg = `<div class="seg">${[[-1, 'Passada'], [0, 'Esta semana'], [1, 'Próxima']].map(x => `<button data-a="psem:${x[0]}" class="${x[0] == n ? 'on' : ''}">${x[1]}</button>`).join('')}</div>`;
      const chega = (l, d) => P.map(i => [i, chegouPao(l, d, i)]).filter(x => x[1] != null).map(x => N(x[1]) + ' ' + curto(x[0]).toLowerCase()).join(', ');
      const tab = l => `<div class="tw"><table><thead><tr><th>Dia</th>${P.map(i => `<th>${E(curto(i))}</th>`).join('')}<th>Chegou</th></tr></thead><tbody>${S.map(d => `<tr><td>${DS(d)} <span class="u">${dm(d)}</span></td>${P.map(i => `<td>${N(pao(l, d, i))}</td>`).join('')}<td>${chega(l, d) || '–'}</td></tr>`).join('')}</tbody></table></div>`;
      if (dono) return base(seg + (cat.locais.filter(l => l.tipo == 'loja').map(l => `<h2>${E(l.nome)}</h2>` + (temSem(l.id, S) ? tab(l.id) : '<p>Ainda não preencheu esta semana.</p>')).join('')));
      if (n < 0) return base(seg + (temSem(eu.local, S) ? tab(eu.local) : vazio('Nada preenchido nesta semana.')));
      const sv = temSem(eu.local, S), mud = S.some(d => (P.some(i => (ras.pao || {})[d + '|' + i] != null))), tot = P.map(i => N(S.reduce((t, d) => t + (vPao(d, i, S) || 0), 0)) + ' ' + curto(i).toLowerCase()).join(', '), hj = S.includes(hoje()) && sv;
      return base(seg + `<p>Quantos pães a loja pede à padaria em cada dia. ${sv ? '' : 'Já vem com a semana anterior: confira, mude o que precisar e salve.'}</p><div class="g">${S.map(d => `<div class="r ${d == hoje() ? 'f' : ''}"><div class="m">${DS(d)}<span class="s">${dm(d)}${d == hoje() ? ', hoje' : ''}${chega(eu.local, d) ? '. Chegou ' + chega(eu.local, d) : ''}</span></div>${P.map(i => `<label class="cx"><span>${E(curto(i))}</span><input inputmode="numeric" data-n="pao:${d}|${i}" value="${vPao(d, i, S) == null ? '' : N(vPao(d, i, S)).replace(/\./g, '')}" aria-label="${E(curto(i))}, ${DS(d)}"></label>`).join('')}</div>`).join('')}</div>`,
        bar(`Total da semana: ${tot}.`, sv && !mud ? 'Semana salva' : 'Salvar a semana', 'paes', sv && !mud, hj ? '<button class="sec" data-a="chpao">Chegou o pão</button>' : '')) }

    if (v.t == 'min') { const m = ras.mn || {}, n = Object.keys(m).length, so = ras.mso, ids = doEst().filter(i => !so || !min(i)), muda = L != 'estoque', tl = L == 'compras' ? base : (c, b) => sub('Estoque mínimo', 'Estoque central', 'var(--com)', c, b);
      return tl(`<p>Quando a contagem fica abaixo do mínimo, o item entra sozinho na lista de Compras. ${muda ? 'Ao mudar um mínimo, a lista se ajusta pela última contagem. Escreva 0 para tirar.' : 'Quem ajusta os mínimos é Compras.'}</p><div class="seg"><button data-a="mso:" class="${so ? '' : 'on'}">Todos</button><button data-a="mso:1" class="${so ? 'on' : ''}">Sem mínimo</button></div>` +
        escolhe('mn', ids, i => `<div class="r ${m[i] != null ? 'f' : ''}">${nome(i, (D.ultima || {})[i] && L == 'estoque' ? `Última contagem: ${N(D.ultima[i][0])}` : '')}${!muda ? `<div class="q">Mínimo <b>${N(min(i) || null)}</b></div>` : `<label class="cx"><span>Mínimo</span><input inputmode="decimal" data-n="mn:${i}" value="${m[i] != null || min(i) ? N(m[i] ?? min(i)).replace(/\./g, '') : ''}" aria-label="Mínimo de ${E(it(i)[1])}"></label>`}</div>`, i => m[i] ?? min(i)),
        !muda ? '' : bar(n ? '' : 'Mude os números que precisar.', n ? `Salvar ${n == 1 ? '1 mudança' : n + ' mudanças'}` : 'Salvar', 'minimos', !n)) }

    if (v.t == 'contar') { const est = L == 'estoque', c = ras.ct || {}, p = ras.cp || {}, n = Object.keys(c).length, so = Object.keys(p).filter(i => p[i] > 0 && c[i] == null).length, nc = Object.keys(p).filter(i => p[i] > 0).length, tp = ras.ctipo == 'direta' ? 'direta' : 'preparo', m = fecha();
      const ids = est ? todos().filter(i => tipo(i) == tp && !it(i)[5]) : [...(prep() ? todos().filter(i => tipo(i) == 'preparada') : []), ...minhas(), ...(prep() ? [] : naLoja())];
      const lc = est ? Object.keys(p).filter(i => p[i] > 0) : [];
      return sub('Contagem', onde, 'var(--env)', (est ? `<div class="g"><button class="gh" data-a="grupo:lc" aria-expanded="${!!aberto.lc}">Lista de compras desta contagem<i>${nIt(lc.length)} ${aberto.lc ? '▴' : '▾'}</i></button>${aberto.lc ? lc.map(i => `<div class="r">${nome(i, [c[i] != null ? 'Tem ' + N(c[i]) : '', min(i) ? 'mínimo ' + N(min(i)) : ''].filter(Boolean).join(', '))}<div class="q">Comprar <b>${N(p[i])}</b></div></div>`).join('') || '<div class="r">Nada abaixo do mínimo até agora.</div>' : ''}</div>` : '') + (est ? `<div class="seg">${Object.entries({preparo: 'Com preparo', direta: 'Diretos'}).map(([k, t]) => `<button data-a="ctipo:${k}" class="${k == tp ? 'on' : ''}">${t}</button>`).join('')}</div>` : '') + `<p>Escreva o que tem. Se acabou, escreva 0. O que ficar em branco não entra na contagem.${est ? ' O que estiver abaixo do mínimo entra sozinho em Comprar, e você pode mudar.' : ''}</p>` + (m ? `<button class="sec" style="margin:0 0 12px" data-a="fimmes" aria-pressed="${!!ras.cmes}">${ras.cmes ? '✓ Esta é a contagem do fim de ' : 'Marcar como contagem do fim de '}${MES(m)}</button>` : '') + escolhe('ct', ids, linhaC, i => c[i] != null),
        bar(so ? (so == 1 ? 'Falta escrever quanto tem em 1 item pedido.' : `Falta escrever quanto tem em ${so} itens pedidos.`) : n ? `${nIt(n)} na contagem${nc ? `, ${nc} para comprar` : ''}.` : 'Você pode contar só uma parte e fechar.', 'Fechar contagem', 'contou', !n || so)) }

    if (v.t == 'pronto') { const uso = ras.puso, n = cheio('pf').length, nu = cheio('pu').length, f = preparar();
      return base((f.length ? '<h2>Faltou para as lojas</h2>' + faltasLista(f, 'pf') : '') + `<h2>Anotar produção</h2><div class="seg"><button data-a="puso:" class="${uso ? '' : 'on'}">Ficou pronto</button><button data-a="puso:1" class="${uso ? 'on' : ''}">Usei (opcional)</button></div>` + escolhe(uso ? 'pu' : 'pf', todos().filter(i => uso ? tipo(i) == 'preparo' || lista('preparacao').includes(i) : tipo(i) == 'preparada')) + ((D.preparados || []).length ? '<h2>Últimos 7 dias</h2>' + D.preparados.map(cartaoP).join('') : ''),
        bar(n ? `${nIt(n)} para anotar${nu ? `, ${nu} usado${nu > 1 ? 's' : ''}` : ''}.` : 'Escolha o que ficou pronto e quanto.', 'Anotar produção', 'mandar', !n)) }

    if (v.t == 'direta') { const n = cheio('cd').length, nl = naLoja();
      return sub('Chegou do fornecedor', 'Entrega direto na loja', 'var(--com)', `<div class="fld"><label for="hf">Fornecedor</label><input id="hf" data-r="cdf" maxlength="80" autocomplete="off" list="hfl" value="${E(ras.cdf || '')}"><datalist id="hfl">${[...new Set(D.compras.map(c => c.forn))].map(f => `<option value="${E(f)}">`).join('')}</datalist></div><div class="fld"><label for="hn">Número da nota</label><input id="hn" inputmode="numeric" maxlength="60" data-r="cdn" value="${E(ras.cdn || '')}"></div>` + escolhe('cd', [...nl, ...minhas().filter(i => !nl.includes(i))]),
        bar(n ? '' : 'Escolha o que chegou e quanto.', 'Confirmar chegada', 'direta', !n || (ras.cdf || '').trim().length < 2)) }

    if (v.t == 'extra' || v.t == 'acaba') { const k = v.t == 'acaba' ? 'acaba' : v.k;
      if (v.t == 'acaba') return sub('Está acabando', 'Avisar sem contar', 'var(--env)', '<p>Escolha o item e quanto você sugere repor.</p>' + escolhe(k, Object.keys(IT).map(Number)), bar('', 'Avisar Compras', 'avisar', !cheio(k).length));
      return sub('Incluir item', 'Não estava na lista', v.k[0] != 's' ? 'var(--com)' : 'var(--env)', escolhe('ex', Object.keys(IT).map(Number).filter(i => !(ras[k] || {})[i])), bar('', 'Incluir', 'incluir:' + k, !cheio('ex').length)) }

    if (prep() && v.t == 'home') { const F = D.fila || [], es = F.filter(f => aberto1(f) && !naFila(f.id)).reverse(), en = F.filter(f => f.pr || naFila(f.id)), so = {};
      es.forEach(f => f.it.forEach(x => { const o = so[x[0]] ||= [0, []]; o[0] = r3(o[0] + +x[1]); o[1].push(E(loc(f.local)) + ' ' + N(x[1])) })); const ks = Object.keys(so);
      return base(`<h2>Separar${es.length > 1 ? ', o mais antigo primeiro' : ''}</h2>` + (es.map(f => cartaoF(f, 'new')).join('') || vazio('Nenhum pedido com itens da Preparação ou Burger.')) +
        (es.length > 1 ? `<div class="g"><button class="gh" data-a="grupo:soma" aria-expanded="${!!aberto.soma}">Total dos ${es.length} pedidos<i>${nIt(ks.length)} ${aberto.soma ? '▴' : '▾'}</i></button>${aberto.soma ? ks.map(i => `<div class="r">${nome(i, so[i][1].join(', '))}<div class="q"><b>${N(so[i][0])}</b></div></div>`).join('') : ''}</div>` : '') +
        (en.length ? '<h2>Já entregues ao estoque</h2>' + en.map(f => naFila(f.id) ? `<div class="c"><span class="h"><b>${E(loc(f.local))}</b><span class="st y">Aguardando internet</span></span><span class="s">Pedido ${f.n}, guardado neste celular</span></div>` : cartaoF(f)).join('') : '')) }

    if (L == 'loja') { const P = D.pedidos, ch = P.filter(p => p.st == 'a_caminho' && !naFila(p.id)), an = P.filter(p => ['na_fila', 'separando'].includes(p.st)), ou = P.filter(p => ['recebido', 'cancelado', 'nao_atendido'].includes(p.st)), cs = D.compras.filter(c => c.st == 'a_chegar' && !naFila(c.id)), cd = D.compras.filter(c => c.st == 'chegou').slice(0, 10);
      return base(box.filter(b => !b.erro).map(b => `<div class="c new"><span class="h"><b>${E(b.nome)}</b><span class="st y">Aguardando internet</span></span><span class="s">Guardado neste celular, ${quando(b.em)}</span></div>`).join('') +
        (ch.length ? '<h2>Chegando: confira ao receber</h2>' + ch.map(p => cartao(p, 'new')).join('') : '') + (cs.length ? '<h2>Fornecedor entrega direto aqui</h2>' + cs.map(cartaoC).join('') : '') +
        (an.length ? '<h2>No estoque</h2>' + an.map(p => cartao(p)).join('') : '') + (ou.length ? '<h2>Últimos 7 dias</h2>' + ou.map(p => cartao(p)).join('') : '') + (cd.length ? '<h2>Chegou do fornecedor</h2>' + cd.map(cartaoC).join('') : '') || vazio('Nenhum pedido nos últimos dias.'), bar('', 'Fazer pedido', 'ir:novo', 0, prep() ? '' : '<button class="sec" data-a="ir:direta">Chegou do fornecedor</button>')) }

    if (L == 'estoque') {
      if (v.t == 'env') return base('<button class="sec" data-a="ir:novo" style="margin:0 0 12px">Mandar algo sem pedido</button>' + (D.pedidos.filter(p => !['na_fila', 'separando'].includes(p.st)).map(p => cartao(p)).join('') || vazio('Nada enviado nos últimos dias.')));
      if (v.t == 'com') { return base(comprasFeitas() + (comprar().length ? '<h2>Já pedido para Compras</h2>' + faltasLista(comprar()) : '') + (preparar().length ? '<h2>Já pedido para a Preparação</h2>' + faltasLista(preparar()) : '') + '<button class="sec" data-a="ir:acaba">Avisar que algo está acabando</button>') }
      const f = D.pedidos.filter(p => p.st == 'na_fila').reverse(), s = D.pedidos.filter(p => p.st == 'separando' && !naFila(p.id));
      return base((s.length ? '<h2>Em separação</h2>' + s.map(p => cartao(p)).join('') : '') + `<h2>Esperando${f.length ? ', o mais antigo primeiro' : ''}</h2>` + (f.map(p => cartao(p, 'new')).join('') || vazio('Nenhum pedido na fila.'))) }

    if (L == 'compras') { if (v.t == 'com') return base(comprasFeitas(1), bar('', 'Nova compra', 'ir:comprar'));
      const n = cheio('compra').length;
      const fa = ['preparo', 'direta'].map(t => [t, comprar().filter(f => tipo(f.item) == t)]);
      return base(comprar().length ? '<p>O que ficou abaixo do mínimo na contagem, o que o estoque pediu e o que faltou para as lojas.</p>' + fa.map(([t, l]) => l.length ? `<h2>${TIPO[t]}</h2>` + faltasLista(l, 'compra') : '').join('') : vazio('Nada para comprar agora.'), bar(n ? nIt(n) + ' na compra.' : '', n ? 'Continuar a compra' : 'Nova compra', 'ir:comprar')) }

    // dono
    if (v.t == 'pedidos') return base(D.pedidos.map(p => cartao(p)).join('') || vazio('Nenhum pedido nos últimos dias.'));
    if (v.t == 'com') return base((comprar().length ? '<h2>Falta comprar</h2>' + faltasLista(comprar()) : '') + (preparar().length ? '<h2>Falta preparar</h2>' + faltasLista(preparar()) : '') + comprasFeitas(1) + ((D.preparados || []).length ? '<h2>Produção da Preparação</h2>' + D.preparados.map(cartaoP).join('') : ''));
    if (v.t == 'pessoas') return base(`<p>O login e a senha nascem no painel do Supabase. Aqui você diz a função e a loja, e bloqueia quem sai.</p>` + (ppl ? ppl.map((p, i) => `<button class="c" data-a="pessoa:${i}" ${p.eu ? 'disabled style="opacity:1"' : ''}><span class="h"><b>${E(p.nome || p.email)}</b><span class="st ${!p.papel ? 'y' : p.ativo ? 'g' : 'r'}">${!p.papel ? 'Sem função' : p.ativo ? 'Ativo' : 'Bloqueado'}</span></span><span class="s">${E([PAP[p.papel], p.local && loc(p.local), p.nome && p.email].filter(Boolean).join(', '))}</span></button>`).join('') : vazio('Carregando.')));
    const R = res || {pedidos: {}, itens: []}, ab = D.pedidos.filter(p => ['na_fila', 'separando'].includes(p.st)).length, ac = D.pedidos.filter(p => p.st == 'a_caminho').length, pl = {};
    R.itens.forEach(i => (pl[i.local] ||= []).push(i)); const f = v.local && pl[v.local] ? v.local : null;
    return base(`<div class="k"><div><b>${ab}</b><span>esperando no estoque</span></div><div><b>${ac}</b><span>a caminho das lojas</span></div><div><b>${comprar().length}</b><span>itens para comprar</span></div><div><b>${preparar().length}</b><span>itens para preparar</span></div><div><b>${D.compras.filter(c => c.st == 'a_chegar').length}</b><span>compras a chegar</span></div></div>
      <h2>O que foi enviado</h2><div class="seg">${[[0, 'Hoje'], [6, '7 dias'], [29, '30 dias']].map(p => `<button data-a="per:${p[0]}" class="${per == p[0] ? 'on' : ''}">${p[1]}</button>`).join('')}</div>` +
      (R.itens.length ? `<div class="seg"><button data-a="floc:" class="${f ? '' : 'on'}">Todas</button>${Object.keys(pl).map(l => `<button data-a="floc:${E(l)}" class="${f == l ? 'on' : ''}">${E(l)}</button>`).join('')}</div><div class="tw"><table><thead><tr><th>Item</th><th>Pediu</th><th>Foi</th><th>Chegou</th><th>A confirmar</th></tr></thead><tbody>${(f ? pl[f] : R.itens).map(i => `<tr><td>${f ? '' : `<b>${E(i.local)}</b>${i.marca != 'nine_nine' ? ' ' + MARCA[i.marca] : ''}<br>`}${E(i.item)} <span class="u">${E(i.medida)}</span></td><td>${N(i.pedida)}</td><td class="${+i.enviada < +i.pedida ? 'd' : ''}">${N(i.enviada)}</td><td class="${i.recebida != null && +i.recebida < i.enviada - i.a_confirmar ? 'd' : ''}">${N(i.recebida)}</td><td>${+i.a_confirmar ? N(i.a_confirmar) : ''}</td></tr>`).join('')}</tbody></table></div><button class="sec" data-a="csv">Baixar em planilha</button>` : vazio('Nenhum envio neste período.'))) }

  const PAP = {dono: 'Dono', loja: 'Loja', estoque: 'Estoque', preparacao: 'Preparação', compras: 'Compras'};
  const faltasLista = (l, k) => `<div class="g">${l.slice().sort((a, b) => (b.faltou || 0) - (a.faltou || 0)).map(f => { const q = k && (ras[k] || {})[f.item]; return `<div class="r ${q ? 'f' : ''}">${nome(f.item, [f.acabando ? (f.tem != null ? `Tem ${N(f.tem)}${min(f.item) ? `, mínimo ${N(min(f.item))}` : ''}` : 'Está acabando') + (f.sugerida ? `, comprar ${N(f.sugerida)}` : '') : '', f.faltou ? `Faltou ${N(f.faltou)} para ${(f.lojas || []).map(loc).map(E).join(', ')}` : '', f.nota ? E(f.nota) : ''].filter(Boolean).join('. '))}${k ? (q ? step(k, f.item, q) : `<button class="sec" style="width:auto;margin:0" data-a="mais:${k}:${f.item}:${Math.max(+f.faltou || 0, +f.sugerida || 0) || 1}:1">${k == 'compra' ? 'Comprar' : 'Pronto'}</button>`) + (q || k != 'compra' ? '' : `<button class="lk" data-a="dispensa:${f.item}">Não comprar</button>`) : ''}</div>` }).join('')}</div>`;
  const comprasFeitas = t => { const a = D.compras.filter(c => c.st == 'a_chegar').sort((a, b) => (a.prev || '9') < (b.prev || '9') ? -1 : 1), o = D.compras.filter(c => c.st != 'a_chegar'); return (a.length ? '<h2>A chegar</h2>' + a.map(cartaoC).join('') : t ? vazio('Nenhuma compra a chegar.') : '') + (o.length ? '<h2>Últimos 30 dias</h2>' + o.map(cartaoC).join('') : '') };

  function verPedido(p, sub, L) {
    const id = p.id, meu = p.sep == eu.id, linhas = p.it || (det[id] || {}).it, tit = (p.tipo == 'pedido' ? 'Pedido ' : 'Envio ') + p.n, onde = L == 'loja' ? ST[p.st][0] : loc(p.local); abre(id);
    if (!linhas) return sub(tit, onde, '', vazio(net ? 'Carregando.' : 'Sem internet. Este pedido abre quando a conexão voltar.'));
    const fila = naFila(id), obs = p.obs ? `<div class="obs" style="margin-bottom:10px">${E(p.obs)}</div>` : '';
    if (fila) return sub(tit, onde, '', `<div class="c new"><span class="h"><b>${E(fila.nome)}</b><span class="st y">Aguardando internet</span></span><span class="s">Está guardado neste celular e sobe sozinho.</span></div>`);
    if (L == 'estoque' && (p.st == 'separando' && meu || v.corrige && ['a_caminho', 'nao_atendido'].includes(p.st))) {
      // Enquanto separa, a parte da Preparação fica à parte: o estoque só confere o que ela entregou. Na correção, tudo volta a ser uma lista só.
      const k = 's' + id, ref = Object.fromEntries(linhas.filter(x => x[1] != null).map(x => [x[0], +x[1]])), todas = Object.keys(ref).map(Number), dp = p.st == 'separando' ? daPrep(p, linhas) : [], ids = todas.filter(i => !dp.some(x => x[0] == i)), d = ras[k] || {}, sem = !p.pr && ras['w' + id];
      const cf = p.pr ? dp.filter(x => +x[6] > 0) : [], n1 = ids.filter(i => !d[i]).length, n2 = cf.filter(x => !d[x[0]]).length, n = n1 + n2, espera = dp.length && !p.pr && !sem, algo = Object.entries(d).some(([i, x]) => x.q > 0);
      const parte = !dp.length ? '' : `<h2>${partes(dp).replace(/\d+ de /g, '')}${p.pr ? ': confira o que a Preparação entregou' : ''}</h2>` + (p.pr
        ? `<p class="s">${E(p.pr.por)} entregou ${quando(p.pr.em)}.</p>` + (n2 ? `<button class="sec" style="margin:0 0 10px" data-a="tudo:${k}:prep">Recebi tudo certo da Preparação</button>` : '') + porGrupo(dp.map(x => x[0]), i => { const x = dp.find(x => x[0] == i); return +x[6] > 0 ? decide(k, x[0], +x[6], 'Entregou', ['Recebi', 'Veio menos', 'Não veio'], MOTR, +x[6] < +x[1] ? `A loja pediu ${N(x[1])}` : '') : `<div class="r zero">${nome(x[0], 'A Preparação não tinha')}<div class="q">Pediu <b>${N(x[1])}</b></div></div>` })
        : porGrupo(dp.map(x => x[0]), i => `<div class="r ${sem ? 'zero' : ''}">${nome(i, sem ? 'Não vai neste envio' : 'A Preparação está separando')}<div class="q">Pediu <b>${N(ref[i])}</b></div></div>`) + `<button class="sec" data-a="sem:${id}">${sem ? 'Voltar a esperar a Preparação' : 'Enviar sem esses itens'}</button>`);
      return sub(tit, loc(p.local), 'var(--env)', obs + (dp.length && ids.length ? '<h2>Você separa</h2>' : '') + (n1 ? '<button class="sec" style="margin:0 0 10px" data-a="tudo:' + k + (dp.length ? ':est' : '') + '">Tem tudo: marcar o que falta marcar</button>' : '') + porGrupo(ids, i => decide(k, i, ref[i], 'Pediu', ['Tudo', 'Menos', 'Sem estoque'], MOT), i => d[i]) + parte + extras(k, todas, 'Vai junto, sem ter sido pedido') + `<button class="sec" data-a="extra:${k}">Incluir item que não foi pedido</button><button class="sec" data-a="imprime">Imprimir lista</button>` + (p.st == 'separando' ? `<button class="sec" data-a="devolve:${id}">Devolver para a fila</button>` : ''),
        bar(n1 ? (n1 == 1 ? 'Falta marcar 1 item.' : `Faltam marcar ${n1} itens.`) : espera ? `Sua parte está pronta. Falta a Preparação entregar ${nIt(dp.length)}.` : n2 ? (n2 == 1 ? 'Falta conferir 1 item da Preparação.' : `Faltam conferir ${n2} itens da Preparação.`) : algo ? 'Tudo marcado.' : 'A loja será avisada de que não há estoque.', p.st != 'separando' ? 'Salvar correção' : algo || n || espera ? 'Enviar tudo para a loja' : 'Avisar que não tem', 'enviar:' + id, n || espera)) }
    if (L == 'loja' && (p.st == 'a_caminho' || v.corrige && p.st == 'recebido')) {
      const k = 'r' + id, ref = Object.fromEntries(linhas.filter(x => +x[2] > 0).map(x => [x[0], +x[2]])), ids = Object.keys(ref).map(Number), d = ras[k] || {}, n = ids.filter(i => !d[i]).length, z = linhas.filter(x => x[1] != null && !(+x[2] > 0));
      return sub(tit, 'Confira o que chegou', 'var(--com)', obs + (n ? '<button class="sec" style="margin:0 0 10px" data-a="tudo:' + k + '">Chegou tudo certo</button>' : '') + `<div class="g">${ids.map(i => decide(k, i, ref[i], 'Enviado', ['Chegou', 'Veio menos', 'Não veio'], MOTR)).join('')}</div>` + extras(k, ids, 'Chegou sem estar no envio') + `<button class="sec" data-a="extra:${k}">Chegou algo que não está aqui</button>` + (z.length ? `<h2>O estoque não mandou</h2>${itens(z, ['Pediu'])}` : ''),
        bar(n ? (n == 1 ? 'Falta conferir 1 item.' : `Faltam conferir ${n} itens.`) : 'Tudo conferido.', p.st == 'recebido' ? 'Salvar correção' : 'Confirmar recebimento', 'receber:' + id, n)) }
    const pode = L == 'estoque' ? ['na_fila', 'separando', 'a_caminho'].includes(p.st) : L == 'loja' && p.st == 'na_fila';
    const corr = L == 'estoque' && ['a_caminho', 'nao_atendido'].includes(p.st) && p.tipo == 'pedido' || L == 'loja' && p.st == 'recebido';
    return sub(tit, onde, '', `<div class="c"><span class="h"><b>${E(loc(p.local))}</b>${tag(p.st)}</span><span class="s">${E(p.por)}, ${quando(p.em)}</span>${p.st == 'separando' ? `<span class="s">Separando: ${E(p.sepn)}</span>` : ''}${L != 'loja' && daPrep(p, linhas).length && ['na_fila', 'separando'].includes(p.st) ? `<span class="s">${p.pr ? 'A Preparação já entregou a parte dela.' : `A Preparação separa ${nIt(daPrep(p, linhas).length)} deste pedido.`}</span>` : ''}</div>` + obs + itens(L == 'loja' ? linhas : linhas.map(x => x[6] != null && +x[6] !== (x[2] == null ? null : +x[2]) ? [...x.slice(0, 4), [`Preparação separou ${N(x[6])}`, x[4] || x[7]].filter(Boolean).join('. '), x[5]] : x), ['Pediu', 'Foi', 'Chegou']) + hist(id) + (corr ? `<button class="sec" data-a="corrige:${id}">${L == 'loja' ? 'Corrigir o recebimento' : 'Corrigir o envio'}</button>` : '') + (L == 'estoque' && p.st == 'separando' && !meu ? `<button class="sec" data-a="devolve:${id}">Devolver para a fila</button>` : '') + (pode ? `<button class="sec r" data-a="cancela:${id}">Cancelar ${p.tipo == 'pedido' ? 'este pedido' : 'este envio'}</button>` : ''),
      L == 'estoque' && p.st == 'na_fila' ? bar('Ao começar, ninguém mais pega este pedido.', 'Começar a separar', 'separa:' + id) : '') }

  function verCompra(c, sub, L) {
    const id = c.id, tit = 'Compra ' + c.n; abre(id); const fila = naFila(id), recebe = L == 'estoque' ? (cat.locais.find(l => l.id == c.dest) || {}).tipo == 'estoque' : L == 'loja' && c.dest == eu.local;
    if (fila) return sub(tit, c.forn, '', `<div class="c new"><span class="h"><b>${E(fila.nome)}</b><span class="st y">Aguardando internet</span></span></div>`);
    if (recebe && (c.st == 'a_chegar' || v.corrige)) { const k = 'c' + id, ref = Object.fromEntries(c.it.filter(x => x[1] != null).map(x => [x[0], +x[1]])), ids = Object.keys(ref).map(Number), d = ras[k] || {}, n = ids.filter(i => !d[i]).length;
      return sub(tit, c.forn, 'var(--com)', (c.obs ? `<div class="obs" style="margin-bottom:10px">${E(c.obs)}</div>` : '') + `<div class="fld"><label for="hn">Número da nota</label><input id="hn" inputmode="numeric" maxlength="60" data-r="nota${id}" value="${E(ras['nota' + id] ?? c.nota ?? '')}"></div>` + (n ? '<button class="sec" style="margin:0 0 10px" data-a="tudo:' + k + '">Chegou tudo certo</button>' : '') + `<div class="g">${ids.map(i => decide(k, i, ref[i], 'Comprado', ['Chegou', 'Veio menos', 'Não veio'], MOTR)).join('')}</div>` + extras(k, ids, 'Chegou sem estar na compra') + `<button class="sec" data-a="extra:${k}">Chegou algo que não está aqui</button>`,
        bar(n ? (n == 1 ? 'Falta conferir 1 item.' : `Faltam conferir ${n} itens.`) : 'Tudo conferido.', 'Confirmar chegada', 'chegou:' + id, n)) }
    return sub(tit, c.forn, '', `<div class="c"><span class="h"><b>${E(c.forn)}</b>${tag(c.st)}</span><span class="s">Para ${E(loc(c.dest))}, ${c.st == 'a_chegar' ? prev(c.prev) : quando(c.chegou || c.em)}${c.nota ? ', nota ' + E(c.nota) : ''}</span></div>` + itens(c.it.map(x => [x[0], x[1], x[2]]), ['Comprado', 'Chegou']) + hist(id) + (recebe && c.st == 'chegou' ? `<button class="sec" data-a="corrige:${id}">Corrigir a chegada</button>` : '') + (L == 'compras' && c.st == 'a_chegar' ? `<button class="sec r" data-a="cancela:${id}">Cancelar esta compra</button>` : '')) }

  function verFila(f, sub) { // a Preparação vê só a parte dela de cada pedido
    const id = f.id, k = 'p' + id, tit = loc(f.local), sb = 'Pedido ' + f.n + ', ' + partes(f.it), obs = f.obs ? `<div class="obs" style="margin-bottom:10px">${E(f.obs)}</div>` : '';
    if (naFila(id)) return sub(tit, sb, '', '<div class="c new"><span class="h"><b>Separação entregue</b><span class="st y">Aguardando internet</span></span><span class="s">Está guardada neste celular e sobe sozinha.</span></div>');
    if (aberto1(f)) { const d = ras[k] || {}, n = f.it.filter(x => !d[x[0]]).length;
      return sub(tit, sb, 'var(--env)', obs + (n ? `<button class="sec" style="margin:0 0 10px" data-a="tudo:${k}">Tem tudo: marcar o que falta marcar</button>` : '') + porGrupo(f.it.map(x => x[0]), i => decide(k, i, +f.it.find(x => x[0] == i)[1], 'Pediu', ['Tudo', 'Menos', 'Não tem'], MOT), i => d[i]) + `<button class="sec" data-a="imprime">Imprimir lista</button>`,
        bar(n ? (n == 1 ? 'Falta marcar 1 item.' : `Faltam marcar ${n} itens.`) : 'O estoque confere e manda junto com o resto.', 'Entregar ao estoque', 'entregar:' + id, n)) }
    return sub(tit, sb, '', `<div class="c"><span class="h"><b>${E(tit)}</b>${tag(f.st)}</span><span class="s">${f.pr ? `${E(f.pr.por)} entregou ${quando(f.pr.em)}` : 'Saiu sem os itens da Preparação'}</span></div>` + obs + itens(f.it.map(x => [x[0], x[1], x[6], x[2], x[7]]), ['Pediu', 'Separou', 'Estoque enviou'])) }

  function verPreparado(p, sub, L) {
    const id = p.id, tit = 'Produção ' + p.n; abre(id); const fila = naFila(id), us = p.it.filter(x => x[3] != null);
    if (fila) return sub(tit, ST[p.st][0], '', `<div class="c new"><span class="h"><b>${E(fila.nome)}</b><span class="st y">Aguardando internet</span></span></div>`);
    return sub(tit, ST[p.st][0], '', `<div class="c"><span class="h"><b>Feito na Preparação</b>${tag(p.st)}</span><span class="s">${E(p.por)}, ${quando(p.em)}</span></div>` + itens(p.it.filter(x => x[1] != null).map(x => x.slice(0, 2)), ['Fez']) + (us.length ? '<h2>Usado no preparo</h2>' + itens(us.map(x => [x[0], x[3]]), ['Usou']) : '') + hist(id) + (L == 'loja' && p.st == 'pronto' ? `<button class="sec r" data-a="cancela:${id}">Cancelar esta produção</button>` : '')) }

  function verContagem(c, sub) { const d = det[c.id], est = (cat.locais.find(l => l.id == c.local) || {}).tipo == 'estoque', dono = eu.papel == 'dono'; abre(c.id);
    const f = x => { const e = x[3], t = +x[1]; return est ? `<td>${N(e)}</td><td class="${e != null && t < +e ? 'd' : ''}">${N(t)}</td>` : `<td>${N(t)}</td><td>${e == null ? '–' : N(r3(e - t))}</td>` };
    return sub('Contagem ' + c.n, loc(c.local), '', `<div class="c"><span class="h"><b>${E(loc(c.local))}</b>${c.mes ? `<span class="st g">Fim de ${MES(c.mes)}</span>` : ''}</span><span class="s">${E(c.por)}, ${quando(c.em)}</span></div>` + (d && d.it ? (dono ? `<p>${est ? '"Deveria ter" é a última contagem, mais o que chegou, menos o que saiu.' : '"Usou" é a última contagem, mais o que chegou, menos o que tem agora.'} O traço aparece na primeira contagem do item.</p>` : '') + `<div class="tw"><table><thead><tr><th>Item</th>${dono ? (est ? '<th>Deveria ter</th><th>Tem</th>' : '<th>Tem</th><th>Usou</th>') : '<th>Tem</th>'}${est ? '<th>Pediu</th>' : ''}</tr></thead><tbody>${d.it.map(x => `<tr><td>${E(it(x[0])[1])} <span class="u">${E(it(x[0])[2])}</span></td>${dono ? f(x) : `<td>${N(x[1])}</td>`}${est ? `<td>${+x[2] ? N(x[2]) : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : vazio(net ? 'Carregando.' : 'Sem internet. Abre quando a conexão voltar.'))) }

  function login() { const g = [...new Set(chaves().filter(k => /^hub\..+\.box\./.test(k)).map(k => { try { return JSON.parse(guarda.getItem(k)).quem } catch {} }).filter(Boolean))]; return `<div class="scr"><form class="login" data-f="login"><img alt="" src="${LOGO}"><h1>99 HUB</h1>${v.msg ? `<div class="obs" style="margin-bottom:12px">${E(v.msg)}</div>` : ''}${g.length ? `<div class="obs" style="margin-bottom:12px">Há envio guardado neste celular de: ${E(g.join(', '))}. Só sobe quando essa pessoa entrar de novo.</div>` : ''}<div class="fld"><label for="lu">Usuário</label><input id="lu" name="u" autocomplete="username" autocapitalize="none" autocorrect="off" required></div><div class="fld"><label for="ls">Senha</label><input id="ls" name="s" type="password" autocomplete="current-password" required></div><button class="big">Entrar</button></form></div>` }
  function dialogo() { if (!dlg) return ''; const g = dlg;
    if (g.t == 'descarta') return `<div class="dlg"><form><h2>Descartar ${E(g.nome)}?</h2><p>O que foi preenchido será apagado deste celular e não chega à base.</p><button type="button" class="big" data-a="jogafora:${g.k}">Descartar</button><button type="button" class="sec" data-a="fecha">Voltar</button></form></div>`;
    if (g.t == 'dispensa') g.tit = 'Não comprar ' + it(g.i)[1];
    if (g.t == 'cancela' || g.t == 'dispensa') return `<div class="dlg"><form data-f="cancela"><h2>${E(g.tit)}</h2><div class="fld"><label for="dm">Motivo</label><input id="dm" name="m" maxlength="200" required></div><button class="big">Confirmar</button><button type="button" class="sec" data-a="fecha">Voltar</button></form></div>`;
    const p = g.p; return `<div class="dlg"><form data-f="pessoa"><h2>${E(p.email)}</h2><div class="fld"><label for="pn">Nome</label><input id="pn" name="n" required maxlength="60" value="${E(p.nome || '')}"></div><div class="fld"><label for="pp">Função</label><select id="pp" name="p">${Object.entries(PAP).map(([k, n]) => `<option value="${k}" ${k == (p.papel || 'loja') ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="fld"><label for="pl">Local (loja ou Preparação)</label><select id="pl" name="l"><option value="">Nenhum</option>${cat.locais.map(l => `<option value="${l.id}" ${l.id == p.local ? 'selected' : ''}>${E(l.nome)}</option>`).join('')}</select></div><div class="fld"><label for="pa">Acesso</label><select id="pa" name="a"><option value="1">Ativo</option><option value="" ${p.papel && !p.ativo ? 'selected' : ''}>Bloqueado</option></select></div><button class="big">Salvar</button><button type="button" class="sec" data-a="fecha">Voltar</button></form></div>` }

  // Redesenha sem perder rolagem nem o que está sendo digitado.
  let dedo = false; // enquanto o dedo está no botão a tela não troca, para o toque não se perder
  function desenha(leve, forca) {
    if (!vivo) return; const f = root.contains(document.activeElement) && document.activeElement;
    if (leve && f && /INPUT|TEXTAREA|SELECT/.test(f.tagName)) { pend = true; return } pend = false;
    if (leve && dlg) return;
    if (dedo && !forca) { pend = true; return }
    const sc = root.querySelector('.scr'), y = sc && root.dataset.v == JSON.stringify(v) ? sc.scrollTop : 0, id = f && (f.id || f.dataset.q || f.dataset.n || f.dataset.busca !== undefined && 'busca'), ss = f && f.tagName == 'INPUT' && f.type != 'date' ? f.selectionStart : null;
    const fo = root.querySelector('form'), fv = fo && [fo.dataset.f, [...fo.elements].map(e => e.value)];
    root.classList.add('hub'); root.classList.toggle('wide', !!eu && eu.papel == 'dono');
    root.innerHTML = (eu ? tela() : v.t == 'abrindo' ? `<div class="scr"><div class="login" style="text-align:center"><img alt="" src="${LOGO}"><h1>99 HUB</h1><p>${E(v.msg || 'Abrindo.')}</p>${v.msg ? '<button class="big" data-a="denovo">Tentar de novo</button><button class="sec" data-a="sair">Sair</button>' : ''}</div></div>` : login()) + dialogo() + (aviso ? `<div class="toast ${aviso[1] ? 'bad' : ''}" role="status">${E(aviso[0])}</div>` : '');
    const f2 = root.querySelector('form'); if (fv && f2 && f2.dataset.f == fv[0]) [...f2.elements].forEach((e, i) => { if (e.name) e.value = fv[1][i] });
    root.dataset.v = JSON.stringify(v); const s2 = root.querySelector('.scr'); if (s2) s2.scrollTop = y;
    if (id) { const n = id == 'busca' ? root.querySelector('[data-busca]') : root.querySelector('#' + CSS.escape(id)) || root.querySelector(`[data-q="${CSS.escape(id)}"],[data-n="${CSS.escape(id)}"]`); if (n) { n.focus({preventScroll: true}); if (ss != null) try { n.setSelectionRange(ss, ss) } catch {} } } 
    if (eu && eu.papel == 'estoque' && !opt.demo) { const q = D.pedidos.filter(p => p.st == 'na_fila').length; document.title = (q ? `(${q}) ` : '') + '99 HUB' } }

  const muda = (k, i, q) => { q = Math.max(0, Math.min(99999, r3(it(i)[2] == 'kg' ? q : Math.round(q)))); const o = ras[k] ||= {}; if (/^[srcp][0-9a-f]{8}-/.test(k)) { const m = o[i] && o[i].m; o[i] = {q, m} ; if (!q && !refDe(k, i)) delete o[i] } else q ? o[i] = q : delete o[i]; salva() };
  const refDe = (k, i) => { const id = k.slice(1), l = (k[0] == 'c' ? cmp(id).it : k[0] == 'p' ? fl(id).it : ped(id).it || (det[id] || {}).it || []).find(x => x[0] == i); return l && +(k[0] == 'r' ? l[2] : l[1]) || 0 };
  const limpa = k => { delete ras[k]; salva() };
  const A = {
    ir: t => { if (t == 'direta') aberto['cdENTREGA DIRETA NA LOJA'] = true; if (['acaba', 'novo', 'contar', 'direta', 'pronto', 'min'].includes(t)) busca = ''; if (t == 'comprar') { busca = ''; ras.dest ||= (cat.locais.find(l => l.tipo == 'estoque') || {}).id } v = {t, de: v.t}; if (t == 'resumo') resumo(); if (t == 'pessoas') pessoas() },
    volta: () => { busca = ''; v = v.volta || (v.t == 'ver' && v.corrige ? {t: 'ver', id: v.id, volta: v.v2} : {t: ({comprar: 'home', acaba: 'com', contar: 'cont', min: 'cont'})[v.t] || (v.t == 'novo' && eu.papel == 'estoque' ? 'env' : v.de) || (eu.papel == 'dono' ? 'resumo' : 'home')}) },
    ver: id => { v = {t: 'ver', id, volta: v.t == 'ver' ? undefined : {...v}} },
    sair: () => { if (box.length && !confirma('Há envios guardados que ainda não subiram. Eles continuam neste celular. Sair mesmo assim?')) return; saiu() },
    grupo: (...n) => { n = n.join(':'); aberto[n] = !aberto[n] }, usa: i => { ras.usa = +i; salva() },
    mais: (k, i, s, abs) => { const o = (ras[k] || {})[i], a = o && o.q !== undefined ? o.q : o || 0; muda(k, i, abs ? +s : a + s * passo(i)) },
    dec: (k, i, q) => { (ras[k] ||= {})[i] = {q: +q}; salva() },
    tudo: (k, g) => { const id = k.slice(1), t = k[0], l = t == 'c' ? cmp(id).it : t == 'p' ? fl(id).it : ped(id).it || det[id].it, dp = g ? daPrep(ped(id), l).map(x => x[0]) : []; // g separa a parte do estoque e a da Preparação
      l.map(x => [x[0], +(t == 'r' ? x[2] : g == 'prep' ? x[6] : x[1])]).filter(([i, q]) => q > 0 && (!g || dp.includes(i) == (g == 'prep'))).forEach(([i, q]) => { (ras[k] ||= {})[i] ||= {q} }); salva() },
    sem: id => { ras['w' + id] = !ras['w' + id]; salva() },
    entregar: id => { const f = fl(id), k = 'p' + id; manda('separar_preparacao', {p_id: id, p_itens: saida(k, Object.fromEntries(f.it.map(x => [x[0], +x[1]])), MOT)}, 'Parte da Preparação, pedido ' + f.n, id); limpa(k); v = {t: 'home'}; diz('Entregue ao estoque.') },
    extra: k => { busca = ''; ras.ex = {}; v = {t: 'extra', k, volta: v} },
    incluir: k => { cheio('ex').forEach(x => (ras[k] ||= {})[x.item] = {q: x.qtd}); delete ras.ex; salva(); busca = ''; v = v.volta },
    corrige: id => { const c = cmp(id), k = (c ? 'c' : eu.papel == 'estoque' ? 's' : 'r') + id, l = c ? c.it : ped(id).it || det[id].it; ras[k] = {}; l.forEach(x => { const q = c ? x[2] : k[0] == 's' ? x[2] : x[3]; if (q != null) ras[k][x[0]] = {q: +q, m: (k[0] == 's' ? x[4] : x[5]) || undefined} }); salva(); v = {...v, corrige: 1, v2: v.volta, volta: undefined} },
    pedir: (k, m, l) => { const id = uuid(), itens = cheio(k), n = itens.length; const d = {p_id: id, p_marca: m, p_lista: l, p_itens: itens, p_obs: (ras.obs || '').trim() || null}; delete ras[k]; delete ras.obs; v = {t: casa()}; salva(); diz('Pedido guardado. Enviando ao estoque.'); manda('fazer_pedido', d, 'Pedido de ' + nIt(n), id).then(() => { if (!box.some(b => b.id == id)) diz('Pedido na fila do estoque.') }) },
    avulso: (k, m, l) => { const id = uuid(), itens = cheio(k), lo = ras.avLocal; manda('envio_avulso', {p_id: id, p_local: lo, p_marca: m, p_lista: l, p_itens: itens, p_obs: (ras.obs || '').trim() || null}, 'Envio para ' + loc(lo), id); delete ras[k]; delete ras.obs; delete ras.avLocal; salva(); v = {t: 'env'}; diz('Envio registrado.') },
    separa: async id => { if (await agora('separar', {p_id: id})) desenha() },
    devolve: async id => { if (await agora('devolver_fila', {p_id: id}, 'Voltou para a fila.')) { limpa('s' + id); limpa('w' + id); v = {t: 'home'}; desenha() } },
    enviar: id => { const p = ped(id), l = p.it || det[id].it, k = 's' + id, dp = p.st == 'separando' ? daPrep(p, l) : [], ref = Object.fromEntries(l.filter(x => x[1] != null).map(x => [x[0], +x[1]]));
      dp.forEach(x => { const o = (ras[k] ||= {}); if (!p.pr) o[x[0]] = {q: 0, m: SEMP}; else if (!(+x[6] > 0)) o[x[0]] = {q: 0, m: x[7] || MOT[0]}; else if (o[x[0]].q >= +x[6]) o[x[0]].m = x[7] || undefined; else o[x[0]].m ||= MOTR[0] });
      manda('enviar', {p_id: id, p_viu: p.st, p_itens: saida(k, ref, MOT)}, 'Envio do pedido ' + p.n, id); limpa(k); limpa('w' + id); v = v.corrige ? {t: 'ver', id, volta: {t: 'env'}} : {t: 'home'}; diz('Envio registrado.') },
    receber: id => { const p = ped(id), l = p.it || det[id].it, k = 'r' + id; manda('receber', {p_id: id, p_viu: p.st, p_itens: saida(k, Object.fromEntries(l.filter(x => +x[2] > 0).map(x => [x[0], +x[2]])), MOTR)}, 'Recebimento ' + p.n, id); limpa(k); v = {t: casa()}; diz('Recebimento confirmado.') },
    chegou: id => { const c = cmp(id), k = 'c' + id; manda('receber_compra', {p_id: id, p_viu: c.st, p_nota: ras['nota' + id] ?? c.nota ?? '', p_itens: saida(k, Object.fromEntries(c.it.filter(x => x[1] != null).map(x => [x[0], +x[1]])), MOTR)}, 'Chegada da compra ' + c.n, id); limpa(k); limpa('nota' + id); v = {t: eu.papel == 'estoque' ? 'com' : 'home'}; diz('Chegada registrada.') },
    comprar: () => { const id = uuid(); manda('registrar_compra', {p_id: id, p_fornecedor: ras.forn.trim(), p_destino: ras.dest, p_itens: cheio('compra'), p_previsao: ras.prev || null, p_obs: null}, 'Compra de ' + ras.forn, id); ['compra', 'forn', 'prev', 'dest'].forEach(limpa); v = {t: 'com'}; diz('Compra registrada.') },
    avisar: () => { cheio('acaba').forEach(x => manda('avisar_acabando', {p_item: x.item, p_qtd: x.qtd, p_nota: null}, 'Aviso de ' + it(x.item)[1])); limpa('acaba'); v = {t: 'com'}; diz('Compras foi avisado.') },
    ctipo: k => { ras.ctipo = k; busca = ''; salva() }, puso: x => { ras.puso = x; busca = ''; salva() }, fimmes: () => { ras.cmes = ras.cmes ? null : fecha(); salva() },
    contou: () => { const id = uuid(), c = ras.ct, p = ras.cp || {}, l = Object.keys(c).map(i => ({item: +i, qtd: c[i], pedir: p[i] || 0})), m = l.some(x => x.pedir); manda('contar', {p_id: id, p_itens: l, p_mes: ras.cmes && fecha() || null}, 'Contagem de ' + nIt(l.length), id); ['ct', 'cp', 'cm', 'cmes'].forEach(limpa); v = {t: 'cont'}; diz(m ? 'Contagem fechada e pedido enviado.' : 'Contagem fechada.') },
    psem: n => { ras.psem = +n; salva() },
    paes: () => { const S = semana(ras.psem || 0), l = S.flatMap(d => paes().map(i => ({dia: d, item: i, qtd: vPao(d, i, S) || 0}))); manda('salvar_paes', {p_itens: l}, 'Pães da semana de ' + dm(S[0])); if (ras.pao) S.forEach(d => paes().forEach(i => delete ras.pao[d + '|' + i])); salva(); diz('Pedido de pães salvo.') },
    chpao: () => { const f = D.compras.find(c => c.st == 'chegou' && c.it.some(x => paes().includes(x[0]))); ras.cd = Object.fromEntries(paes().map(i => [i, pao(eu.local, hoje(), i)]).filter(x => x[1] > 0)); ras.cdf = f ? f.forn : ''; ras.cdn = ''; salva(); A.ir('direta') },
    mso: x => { ras.mso = x; busca = '' },
    minimos: async () => { const m = {...ras.mn}; if (await agora('definir_minimos', {p_itens: Object.keys(m).map(i => ({item: +i, qtd: m[i]}))}, 'Estoque mínimo salvo.')) { limpa('mn'); desenha() } },
    mandar: () => { const id = uuid(), f = cheio('pf'); manda('mandar_preparados', {p_id: id, p_feitos: f, p_usados: cheio('pu'), p_obs: null}, 'Produção de ' + nIt(f.length), id); ['pf', 'pu', 'puso'].forEach(limpa); diz('Produção anotada.') },
    direta: () => { const id = uuid(), f = ras.cdf.trim(); manda('chegada_direta', {p_id: id, p_fornecedor: f, p_nota: ras.cdn || '', p_itens: cheio('cd')}, 'Chegada de ' + f, id); ['cd', 'cdf', 'cdn'].forEach(limpa); v = {t: 'home'}; diz('Chegada registrada.') },
    cancela: id => { dlg = {t: 'cancela', id, tit: 'Cancelar ' + (cmp(id) ? 'a compra ' + cmp(id).n : prd(id) ? 'a produção ' + prd(id).n : 'o ' + (ped(id).tipo == 'pedido' ? 'pedido ' : 'envio ') + ped(id).n)} },
    fecha: () => { dlg = null }, denovo: () => { entra() }, insiste: k => { const b = box.find(b => b.k == k); poe('box.' + k, {...b, erro: undefined}); leBox(); envia() },
    descarta: k => { dlg = {t: 'descarta', k, nome: box.find(b => b.k == k).nome} }, jogafora: k => { tira({k}); dlg = null },
    refaz: async k => { // devolve ao rascunho o que a base recusou
      const b = box.find(b => b.k == k), d = b.dados, dec = () => Object.fromEntries(d.p_itens.map(i => [i.item, {q: i.qtd, m: i.motivo}])), sol = () => Object.fromEntries(d.p_itens.map(i => [i.item, i.qtd]));
      try { if (!await recat()) return } catch (e) { return diz('Sem internet. Tente de novo quando a conexão voltar.', 1) }
      const f = b.fn; let fora = 0; const naLista = o => { const l = lista(d.p_lista); Object.keys(o).forEach(i => { if (!l.includes(+i)) { delete o[i]; fora++ } }); return o };
      if (f == 'fazer_pedido') { ras['ped' + d.p_marca + d.p_lista] = {...naLista(sol()), ...ras['ped' + d.p_marca + d.p_lista]}; ras.obs = d.p_obs || ras.obs; ras.usa = Math.max(0, cat.usa.filter(u => u[0] == eu.local).findIndex(u => u[1] == d.p_marca && u[2] == d.p_lista)); v = {t: 'novo'} }
      else if (f == 'envio_avulso') { ras.avulso = naLista(sol()); ras.avLocal = d.p_local; ras.obs = d.p_obs || ''; ras.usa = Math.max(0, cat.usa.filter(u => u[0] == d.p_local).findIndex(u => u[1] == d.p_marca && u[2] == d.p_lista)); v = {t: 'novo'} }
      else if (f == 'registrar_compra') { ras.compra = sol(); ras.forn = d.p_fornecedor; ras.dest = d.p_destino; ras.prev = d.p_previsao || ''; v = {t: 'comprar'} }
      else if (f == 'avisar_acabando') { ras.acaba = {[d.p_item]: d.p_qtd}; v = {t: 'acaba'} }
      else if (f == 'contar') { ras.ct = {...sol(), ...ras.ct}; ras.cp = {...Object.fromEntries(d.p_itens.filter(i => i.pedir).map(i => [i.item, i.pedir])), ...ras.cp}; ras.cmes = d.p_mes; v = {t: 'contar'} }
      else if (f == 'mandar_preparados') { ras.pf = {...sol(), ...ras.pf}; ras.pu = {...Object.fromEntries(d.p_usados.map(i => [i.item, i.qtd])), ...ras.pu}; v = {t: 'pronto'} }
      else if (f == 'salvar_paes') { ras.pao = {...Object.fromEntries(d.p_itens.map(x => [x.dia + '|' + x.item, x.qtd])), ...ras.pao}; v = {t: 'pao'} }
      else if (f == 'chegada_direta') { ras.cd = {...sol(), ...ras.cd}; ras.cdf = d.p_fornecedor; ras.cdn = d.p_nota; v = {t: 'direta'} }
      else { ras[({enviar: 's', receber: 'r', receber_compra: 'c', separar_preparacao: 'p'})[f] + b.id] = dec(); if (f == 'receber_compra') ras['nota' + b.id] = d.p_nota; const x = ped(b.id) || cmp(b.id); v = {t: 'ver', id: b.id, volta: {t: 'home'}, corrige: x && !['separando', 'a_chegar'].includes(x.st) ? 1 : undefined} }
      salva(); tira(b); diz(fora ? (fora == 1 ? '1 item saiu da lista e foi retirado.' : fora + ' itens saíram da lista e foram retirados.') : 'Confira e envie de novo.', fora) },
    dispensa: i => { dlg = {t: 'dispensa', i} }, imprime: () => print(),
    per: p => { per = +p; res = null; resumo() }, floc: (...l) => { v = {t: 'resumo', local: l.join(':')} }, pessoa: i => { dlg = {t: 'pessoa', p: ppl[i]} },
    csv: () => { if (opt.demo) return diz('Na versão de verdade, a planilha baixa aqui.'); const c = [['Loja', 'Marca', 'Item', 'Medida', 'Pediu', 'Foi', 'Chegou', 'A confirmar'], ...res.itens.map(i => [i.local, MARCA[i.marca], i.item, i.medida, i.pedida, i.enviada, i.recebida, i.a_confirmar])].map(l => l.map(x => '"' + (typeof x == 'number' ? String(x).replace('.', ',') : String(x ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&")) + '"').join(';')).join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + c], {type: 'text/csv'})); a.download = 'envios-' + hoje() + '.csv'; a.click() }
  };
  const confirma = t => opt.demo ? true : confirm(t);
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (document.activeElement && root.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) document.activeElement.blur(); const [a, ...x] = b.dataset.a.split(':'); dedo = false; A[a](...x); desenha() });
  root.addEventListener('pointerdown', () => { dedo = true });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { if (dedo) setTimeout(() => { dedo = false; if (pend) desenha(true) }, 80) }));
  const barra = () => { const m = document.createElement('template'); m.innerHTML = tela(); const a = root.querySelector('.bar'), b = m.content.querySelector('.bar'); if (a && b) a.replaceWith(b) };
  root.addEventListener('input', e => { const t = e.target; if (t.dataset.n) { const [k, i] = t.dataset.n.split(':'), x = parseFloat(t.value.replace(',', '.')); if (isNaN(x) || x < 0) delete (ras[k] || {})[i]; else (ras[k] ||= {})[i] = Math.min(99999, r3(it(i)[2] == 'kg' ? x : Math.round(x)));
      if (k == 'cp') (ras.cm ||= {})[i] = 1; if (k == 'ct' && eu.papel == 'estoque' && !(ras.cm || {})[i]) { const o = ras.cp ||= {}, q = ras.ct && ras.ct[i] != null ? repor(i, ras.ct[i]) : 0; if (q) o[i] = q; else delete o[i] }
      salva(); barra() } else if (t.dataset.q) { const [k, i] = t.dataset.q.split(':'), x = parseFloat(t.value.replace(',', '.')) || 0; muda(k, i, x); barra() } else if (t.dataset.busca !== undefined) { busca = t.value; desenha() } else if (t.dataset.r) { ras[t.dataset.r] = t.value; salva(); if (/^(forn|cdf)$/.test(t.dataset.r)) barra() } });
  root.addEventListener('change', e => { const t = e.target; if (t.dataset.n) setTimeout(() => desenha()); else if (t.dataset.q) { const [k, i] = t.dataset.q.split(':'); muda(k, i, parseFloat(t.value.replace(',', '.')) || 0); setTimeout(() => desenha()) } else if (t.dataset.m) { const [k, i] = t.dataset.m.split(':'); ras[k][i].m = t.value; salva() } else if (t.dataset.r == 'avLocal') { ras.usa = 0; delete ras.avulso; salva(); desenha() } });
  root.addEventListener('focusin', e => { if (e.target.dataset.q || e.target.dataset.n) setTimeout(() => e.target.select && e.target.select()) });
  root.addEventListener('focusout', () => setTimeout(() => { if (pend) desenha(true) }, 150));
  root.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), q = f.dataset.f, b = f.querySelector('.big'); b.disabled = true;
    if (q == 'login') { try { await api.entrar(d.u, d.s); await entra() } catch (x) { v = {t: 'login', msg: x.rede ? 'Sem internet. Tente de novo.' : x.message}; desenha() } return }
    if (q == 'cancela' && dlg.t == 'dispensa') { const i = dlg.i; dlg = null; await agora('dispensar_compra', {p_item: +i, p_motivo: d.m}, 'Saiu da lista.'); return desenha() }
    if (q == 'cancela') { const id = dlg.id, c = cmp(id), pr = prd(id); dlg = null; if (await agora(c ? 'cancelar_compra' : pr ? 'cancelar_preparados' : 'cancelar', {p_id: id, p_motivo: d.m}, 'Cancelado.')) { v = {t: c || pr && eu.papel == 'estoque' ? 'com' : pr ? 'pronto' : 'home'}; desenha() } return }
    if (await agora('cadastrar_pessoa', {p_email: dlg.p.email, p_nome: d.n.trim(), p_papel: d.p, p_local: d.l || null, p_ativo: !!d.a}, 'Salvo.')) { dlg = null; pessoas() } desenha() });

  const tique = setInterval(() => { if (!eu || document.hidden) return; leBox().some(b => !b.erro) ? envia() : puxa() }, opt.cada || 8000);
  const volta = () => { if (!eu) { if (v.t == 'abrindo') entra(); return } if (document.hidden) return; if (Date.now() - catEm > 6e5) recat().catch(() => {}); leBox().some(b => !b.erro) ? envia() : puxa() };
  addEventListener('storage', e => { if (!eu || !e.key || !e.key.startsWith('hub.' + eu.id)) return; leBox(); if (e.key == K('ras')) ras = le('ras', {}); desenha(true) });
  addEventListener('online', volta); document.addEventListener('visibilitychange', volta);
  api.logado() ? entra() : (v = {t: 'login'}, desenha());
  return {puxa: volta, fim: () => { vivo = false; clearInterval(tique) }};
}
