/* Conversa com o Supabase: entrar, manter a sessão e chamar as funções da área "hub". */
function apiSupabase(cfg) {
  let s = null; try { s = JSON.parse(localStorage.getItem('hub.sessao')) } catch {}
  const poe = x => { s = x; x ? localStorage.setItem('hub.sessao', JSON.stringify(x)) : localStorage.removeItem('hub.sessao') };
  const erro = (m, o) => Object.assign(new Error(m), o);
  async function pede(rota, corpo, cab = {}) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); let r, j = null;
    try { r = await fetch(cfg.url + rota, {method: 'POST', signal: c.signal, headers: {apikey: cfg.chave, 'Content-Type': 'application/json', ...cab}, body: JSON.stringify(corpo)}); const x = await r.text(); try { j = x ? JSON.parse(x) : null } catch {} }
    catch { throw erro('Sem internet.', {rede: true}) } finally { clearTimeout(t) }
    if (r.status >= 500 || r.status == 429 || r.status == 408) throw erro('Servidor ocupado.', {rede: true, status: r.status});
    if (!r.ok) throw erro((j && (j.message || j.msg || j.error_description)) || 'Não deu certo.', {status: r.status, codigo: j && (j.code || j.error_code)});
    return j }
  const quem = t => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub } catch { return null } };
  let vez = 0; // muda a cada entrada e saída: resposta atrasada de uma sessão antiga é descartada
  const guarda = j => poe({u: quem(j.access_token), t: j.access_token, r: j.refresh_token, ate: Date.now() + (j.expires_in - 60) * 1000});
  let renovando;
  const renova = () => { if (renovando) return renovando; const v = vez, meu = renovando = pede('/auth/v1/token?grant_type=refresh_token', {refresh_token: s.r}).then(j => { if (v != vez) throw erro('Sessão trocada.', {velha: true}); guarda(j) }, e => { if (!e.rede) e.sessao = true, e.message = 'Entre de novo para continuar.'; throw e }).finally(() => { if (renovando == meu) renovando = null }); return meu };
  return {
    logado: () => !!s, quem: () => s && s.u, sair: () => { vez++; renovando = null; if (s) pede('/auth/v1/logout?scope=local', {}, {Authorization: 'Bearer ' + s.t}).catch(() => {}); poe(null) },
    async entrar(u, senha) { u = u.trim().toLowerCase(); if (!u.includes('@')) u += '@' + cfg.dominio;
      try { const j = await pede('/auth/v1/token?grant_type=password', {email: u, password: senha}); vez++; renovando = null; guarda(j) } catch (e) { if (!e.rede) e.message = 'Usuário ou senha não conferem.'; throw e } },
    async rpc(fn, dados = {}, nova) {
      if (!s) throw erro('Entre de novo para continuar.', {sessao: true}); const v = vez; if (Date.now() > s.ate) await renova(); if (v != vez) throw erro('Sessão trocada.', {velha: true});
      try { return await pede('/rest/v1/rpc/' + fn, dados, {Authorization: 'Bearer ' + s.t, 'Content-Profile': 'hub'}) }
      catch (e) { if (e.rede) throw e; if (e.status == 401 && !nova) { await renova(); return this.rpc(fn, dados, 1) }
        if (v != vez) e.velha = true; else if (e.status == 401 || /^Entre de novo/.test(e.message)) e.sessao = true; else if (!['P0001', '42501'].includes(e.codigo) || /permission denied/.test(e.message)) e.message = 'A base não aceitou. Confira os dados e tente de novo.'; throw e } }
  };
}
