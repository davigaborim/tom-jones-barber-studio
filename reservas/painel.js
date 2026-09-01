/* ==========================================================================
   O PAINEL DO BARBEIRO.

   Duas telas: a senha e a agenda. A agenda é uma semana por vez, um bloco
   por dia, e o dinheiro previsto no alto — que é o número que faz o dono
   abrir o painel.

   A regra do desenho é a mesma da tela do cliente: o que está escolhido
   fica em latão cheio, o que não está fica em vidro com contorno. Aqui
   ela vira: horário vendido é latão, horário fechado é vidro riscado.
   ========================================================================== */
(function () {
  "use strict";

  /* O servidor injeta o caminho desta barbearia na página. O palpite pela
     barra de endereços só serve para a prévia estática. */
  var BASE = window.BASE_RESERVAS ||
             "/" + (location.pathname.split("/").filter(Boolean)[0] || "");

  var pega = function (nome) { return document.querySelector("[data-" + nome + "]"); };

  var SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun",
               "jul", "ago", "set", "out", "nov", "dez"];

  var estado = { de: null, dias: [], agora: null, conflito: null };

  /* Espaço que não quebra, escrito por código de propósito: um caractere
     invisível no meio da fonte é a primeira coisa que um editor come sem
     avisar. Sem ele o valor caía pela metade para a linha de baixo, porque
     a linha da reserva é estreita. */
  var ESPACO_FIRME = String.fromCharCode(160);

  var dinheiro = function (v) {
    return "R$" + ESPACO_FIRME + v.toFixed(2).replace(".", ",").replace(",00", "");
  };

  var somaDias = function (d, n) {
    var p = d.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  };

  var curto = function (d) {
    var p = d.split("-").map(Number);
    return p[2] + " " + MESES[p[1] - 1];
  };

  var paraMin = function (hm) { return Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)); };

  async function api(caminho, opcoes) {
    /* Na prévia estática não existe servidor: um arquivo à parte responde
       no lugar dele. No ar, este desvio não acontece. */
    if (window.AGENDA_DE_MENTIRA) return window.AGENDA_DE_MENTIRA(caminho, opcoes);

    var r = await fetch(BASE + "/api" + caminho, Object.assign({
      headers: { "content-type": "application/json" },
      credentials: "same-origin"
    }, opcoes));
    var corpo = await r.json().catch(function () { return {}; });
    if (!r.ok) {
      var e = new Error(corpo.erro || "Não consegui falar com o servidor.");
      e.status = r.status;
      e.corpo = corpo;
      throw e;
    }
    return corpo;
  }

  function avisa(alvo, texto) {
    var caixa = pega(alvo);
    caixa.textContent = texto || "";
    caixa.hidden = !texto;
  }

  /* ============================== a porta ============================== */

  function mostraPorta() {
    pega("porta").hidden = false;
    pega("agenda").hidden = true;
    pega("sair").hidden = true;
  }

  async function mostraAgenda() {
    /* A semana começa no dia de hoje segundo o servidor, e é ele também
       que trava o calendário do bloqueio: fechar um pedaço de ontem não
       adianta nada. */
    if (!estado.de) {
      estado.de = await primeiroDia();
      pega("form-bloquear").data.min = estado.de;
    }
    pega("porta").hidden = true;
    pega("agenda").hidden = false;
    pega("sair").hidden = false;
    await carrega();
  }

  pega("form-entrar").addEventListener("submit", async function (evento) {
    evento.preventDefault();
    var botao = evento.target.querySelector("button");
    var senha = evento.target.senha.value;

    avisa("erro-entrar", "");
    botao.disabled = true;
    botao.textContent = "Conferindo";

    try {
      await api("/entrar", { method: "POST", body: JSON.stringify({ senha: senha }) });
      evento.target.senha.value = "";
      await mostraAgenda();
    } catch (e) {
      avisa("erro-entrar", e.message);
      botao.disabled = false;
      botao.textContent = "Abrir a agenda";
    }
  });

  pega("sair").addEventListener("click", async function () {
    try { await api("/sair", { method: "POST" }); } catch (_) {}
    mostraPorta();
  });

  /* ============================== a agenda ============================== */

  async function carrega() {
    avisa("erro", "");
    try {
      var r = await api("/agenda?de=" + estado.de + "&dias=7");
      estado.dias = r.dias;
      estado.agora = r.agora;
      desenha(r);
    } catch (e) {
      /* O cookie do painel vale doze horas. Quando vence no meio do
         expediente, a tela volta para a senha em vez de mostrar erro. */
      if (e.status === 401) return mostraPorta();
      avisa("erro", e.message);
    }
  }

  function desenha(r) {
    pega("previsto").textContent = dinheiro(r.previsto);

    var marcadas = 0;
    estado.dias.forEach(function (d) {
      marcadas += d.reservas.filter(function (x) { return x.estado === "marcada"; }).length;
    });
    pega("contagem").textContent =
      marcadas === 1 ? "1 horário marcado" : marcadas + " horários marcados";

    pega("faixa").textContent =
      curto(estado.dias[0].data) + " — " + curto(estado.dias[estado.dias.length - 1].data);

    var caixa = pega("dias");
    caixa.textContent = "";
    estado.dias.forEach(function (d) { caixa.appendChild(blocoDoDia(d)); });
  }

  /* Um bloco por dia. O dia fechado não vira uma caixa vazia: vira uma
     linha só, para a semana caber na tela sem rolar por nada. */
  function blocoDoDia(d) {
    var fechado = !d.expediente.length;
    var linhas = juntaLinhas(d);

    var bloco = document.createElement("section");
    bloco.className = "dia-bloco" + (fechado ? " dia-bloco--fechado" : "") +
                      (d.data === estado.agora.data ? " dia-bloco--hoje" : "");

    var topo = document.createElement("header");
    topo.className = "dia-bloco__topo";

    var titulo = document.createElement("h3");
    titulo.textContent = d.porExtenso;
    topo.appendChild(titulo);

    var lado = document.createElement("span");
    lado.className = "dia-bloco__lado";
    if (fechado) {
      lado.textContent = "fechado";
    } else {
      var soma = d.reservas
        .filter(function (x) { return x.estado !== "faltou"; })
        .reduce(function (s, x) { return s + (x.preco || 0); }, 0);
      lado.textContent = d.expediente.map(function (f) { return f[0] + "–" + f[1]; }).join("  ") +
                         (soma ? "   ·   " + dinheiro(soma) : "");
    }
    topo.appendChild(lado);
    bloco.appendChild(topo);

    if (fechado) return bloco;

    if (!linhas.length) {
      var vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.style.padding = "4px 0 2px";
      vazio.textContent = "Dia livre.";
      bloco.appendChild(vazio);
      return bloco;
    }

    var lista = document.createElement("ul");
    lista.className = "linhas";
    linhas.forEach(function (l) {
      lista.appendChild(l.tipo === "bloqueio" ? linhaBloqueio(l.item) : linhaReserva(l.item));
    });
    bloco.appendChild(lista);
    return bloco;
  }

  /* Reservas e bloqueios são coisas diferentes no banco, mas para quem lê
     a agenda são a mesma coisa: pedaços do dia que já foram. Por isso vão
     para a mesma lista, ordenados pela hora. */
  function juntaLinhas(d) {
    var linhas = [];
    d.reservas.forEach(function (r) { linhas.push({ hora: r.inicio, tipo: "reserva", item: r }); });
    d.bloqueios.forEach(function (b) { linhas.push({ hora: b.inicio, tipo: "bloqueio", item: b }); });
    return linhas.sort(function (a, b) { return paraMin(a.hora) - paraMin(b.hora); });
  }

  var ROTULO = { marcada: "marcada", concluida: "veio", faltou: "faltou", cancelada: "cancelou" };

  function linhaReserva(r) {
    var li = document.createElement("li");
    li.className = "linha linha--" + r.estado;

    var hora = document.createElement("span");
    hora.className = "linha__hora";
    hora.textContent = r.inicio;
    li.appendChild(hora);

    var corpo = document.createElement("div");
    corpo.className = "linha__corpo";

    var nome = document.createElement("p");
    nome.className = "linha__nome";
    nome.textContent = r.nome;

    var selo = document.createElement("span");
    selo.className = "selo selo--" + r.estado;
    selo.textContent = ROTULO[r.estado] || r.estado;
    nome.appendChild(selo);
    corpo.appendChild(nome);

    var meta = document.createElement("p");
    meta.className = "linha__meta";
    meta.textContent = (r.servicoNome || r.servico || "") +
                       "  ·  até " + r.fim +
                       (r.preco ? "  ·  " + dinheiro(r.preco) : "") +
                       "  ·  " + r.codigo;
    corpo.appendChild(meta);

    if (r.obs) {
      var obs = document.createElement("p");
      obs.className = "linha__obs";
      obs.textContent = r.obs;
      corpo.appendChild(obs);
    }

    li.appendChild(corpo);

    /* As ações do barbeiro. O telefone vira botão de WhatsApp porque é o
       que ele faz quando o cliente atrasa — antes de marcar "faltou". */
    var acoes = document.createElement("div");
    acoes.className = "linha__acoes";

    if (r.telefone) {
      var zap = document.createElement("a");
      zap.className = "mini mini--zap";
      zap.href = "https://wa.me/55" + String(r.telefone).replace(/\D/g, "").replace(/^55/, "");
      zap.target = "_blank";
      zap.rel = "noopener";
      zap.textContent = "chamar";
      acoes.appendChild(zap);
    }

    if (r.estado === "marcada") {
      acoes.appendChild(botaoEstado(r, "concluida", "veio"));
      acoes.appendChild(botaoEstado(r, "faltou", "faltou"));
      acoes.appendChild(botaoEstado(r, "cancelada", "cancelar"));
    } else {
      acoes.appendChild(botaoEstado(r, "marcada", "desfazer"));
    }

    li.appendChild(acoes);
    return li;
  }

  function botaoEstado(r, novo, texto) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "mini" + (novo === "cancelada" ? " mini--perigo" : "");
    b.textContent = texto;
    b.addEventListener("click", async function () {
      /* Cancelar tira o cliente da agenda e o horário volta a ser
         vendido: é o único que merece uma pergunta. */
      if (novo === "cancelada" &&
          !confirm("Cancelar o horário de " + r.nome + "? Ele não é avisado.")) return;

      b.disabled = true;
      try {
        await api("/estado", {
          method: "POST",
          body: JSON.stringify({ codigo: r.codigo, estado: novo })
        });
        await carrega();
      } catch (e) {
        if (e.status === 401) return mostraPorta();
        avisa("erro", e.message);
        b.disabled = false;
      }
    });
    return b;
  }

  function linhaBloqueio(b) {
    var li = document.createElement("li");
    li.className = "linha linha--bloqueio";

    var hora = document.createElement("span");
    hora.className = "linha__hora";
    hora.textContent = b.inicio;
    li.appendChild(hora);

    var corpo = document.createElement("div");
    corpo.className = "linha__corpo";
    var nome = document.createElement("p");
    nome.className = "linha__nome";
    nome.textContent = b.motivo;
    corpo.appendChild(nome);
    var meta = document.createElement("p");
    meta.className = "linha__meta";
    meta.textContent = "fechado até " + b.fim;
    corpo.appendChild(meta);
    li.appendChild(corpo);

    var acoes = document.createElement("div");
    acoes.className = "linha__acoes";
    var abrir = document.createElement("button");
    abrir.type = "button";
    abrir.className = "mini";
    abrir.textContent = "reabrir";
    abrir.addEventListener("click", async function () {
      abrir.disabled = true;
      try {
        await api("/liberar", { method: "POST", body: JSON.stringify({ id: b.id }) });
        await carrega();
      } catch (e) {
        if (e.status === 401) return mostraPorta();
        avisa("erro", e.message);
        abrir.disabled = false;
      }
    });
    acoes.appendChild(abrir);
    li.appendChild(acoes);
    return li;
  }

  /* ============================ as semanas ============================ */

  pega("anterior").addEventListener("click", function () {
    estado.de = somaDias(estado.de, -7);
    carrega();
  });
  pega("proxima").addEventListener("click", function () {
    estado.de = somaDias(estado.de, 7);
    carrega();
  });

  /* =========================== bloquear =========================== */

  function escondeConflito() {
    estado.conflito = null;
    pega("conflito").hidden = true;
    pega("conflito-lista").textContent = "";
  }

  function mostraConflito(lista) {
    var ul = pega("conflito-lista");
    ul.textContent = "";
    lista.forEach(function (c) {
      var li = document.createElement("li");
      li.textContent = c.inicio + "  ·  " + c.nome + "  ·  " + c.codigo;
      ul.appendChild(li);
    });
    pega("conflito").hidden = false;
  }

  async function bloqueia(mesmoAssim) {
    var f = pega("form-bloquear");
    var pedido = {
      data: f.data.value,
      inicio: f.inicio.value,
      fim: f.fim.value,
      motivo: f.motivo.value,
      mesmoAssim: !!mesmoAssim
    };

    if (!pedido.data || !pedido.inicio || !pedido.fim) {
      return avisa("erro-bloquear", "Preencha o dia e as duas horas.");
    }

    avisa("erro-bloquear", "");
    var botao = pega("bloquear");
    botao.disabled = true;

    try {
      await api("/bloquear", { method: "POST", body: JSON.stringify(pedido) });
      escondeConflito();
      f.motivo.value = "";
      await carrega();
    } catch (e) {
      if (e.status === 401) return mostraPorta();
      if (e.status === 409 && e.corpo && e.corpo.conflito) {
        estado.conflito = pedido;
        mostraConflito(e.corpo.conflito);
        avisa("erro-bloquear", "");
      } else {
        escondeConflito();
        avisa("erro-bloquear", e.message);
      }
    }
    botao.disabled = false;
  }

  pega("form-bloquear").addEventListener("submit", function (evento) {
    evento.preventDefault();
    escondeConflito();
    bloqueia(false);
  });

  pega("mesmo-assim").addEventListener("click", function () { bloqueia(true); });

  /* Mexer no formulário depois do aviso apaga o aviso: senão o
     "bloquear mesmo assim" continuaria na tela falando de um intervalo
     que já não é o que está escrito nos campos. */
  pega("form-bloquear").addEventListener("input", function () {
    if (estado.conflito) escondeConflito();
  });

  /* ============================== abertura ============================== */

  /* Quem manda no "hoje" é o fuso da barbearia, não o relógio de quem está
     olhando: o dono pode abrir o painel viajando. A primeira consulta pede
     um dia só porque o que interessa nela é a data que o servidor devolve. */
  async function primeiroDia() {
    try {
      var r = await api("/agenda?dias=1");
      return r.agora.data;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  (async function () {
    try {
      var s = await api("/sessao");
      if (s.barbearia) {
        /* o primeiro filho do h2 é o texto "Painel"; o <span> embaixo é a
           assinatura da Velo e continua onde está */
        pega("nome").firstChild.textContent = s.barbearia;
        pega("rodape").textContent = "painel do barbeiro";
      }
      if (s.autenticado) await mostraAgenda();
      else mostraPorta();
    } catch (_) {
      mostraPorta();
    }
  })();
})();
