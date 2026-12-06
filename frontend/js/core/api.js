/**
 * NeuraField — api.js
 * Cliente HTTP único para conversar com o backend.
 * Todas as páginas devem usar NF.api em vez de fetch direto.
 */
(function () {
  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = NF.session.getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch(NF.config.API_URL + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    let data = {};
    try { data = await res.json(); } catch { /* resposta sem corpo */ }

    if (!res.ok) {
      const err = new Error(data.erro || 'Erro de comunicação com o servidor.');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  NF.api = {
    get:    (p)    => request('GET', p),
    post:   (p, b) => request('POST', p, b),
    put:    (p, b) => request('PUT', p, b),
    patch:  (p, b) => request('PATCH', p, b),
    delete: (p)    => request('DELETE', p),

    // Endpoints previstos (ver backend/src/routes). Os marcados TODO ainda não existem.
    auth: {
      login:     (email, senha)       => request('POST', '/auth/login', { email, senha }),
      cadastro:  (nome, email, senha) => request('POST', '/auth/cadastro', { nome, email, senha }),
      recuperar: (email)              => request('POST', '/recuperar-senha', { email }),
    },
    usuario: {
      perfil:        ()     => request('GET', '/usuarios/perfil'),
      atualizar:     (d)    => request('PATCH', '/usuarios/perfil', d),        // TODO backend
      trocarSenha:   (d)    => request('PUT', '/usuarios/senha', d),           // TODO backend
      preferencias:  (d)    => request('PUT', '/usuarios/preferencias', d),    // TODO backend
    },
    apiKeys: {
      listar:  ()   => request('GET', '/api-keys'),                            // TODO backend
      criar:   (d)  => request('POST', '/api-keys', d),                        // TODO backend
      revogar: (id) => request('DELETE', '/api-keys/' + id),                   // TODO backend
    },
    produtos: { listar: () => request('GET', '/produtos') },                   // TODO backend
    planos:   { listar: () => request('GET', '/planos') },                     // TODO backend
  };
})();
