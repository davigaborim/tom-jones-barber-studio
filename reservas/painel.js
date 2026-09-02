/* ==========================================================================
   O PAINEL DO BARBEIRO.

   Duas telas: a senha e o painel. O painel é um mês inteiro carregado de
   uma vez, mostrado de dois jeitos ao mesmo tempo:

     à esquerda   o dia — a lista que ele olha o expediente inteiro
     à direita    o mês — o calendário em mapa de calor e os números

   Uma consulta só alimenta as duas colunas. Pedir dia a dia deixaria o
   calendário piscando a cada clique, e o mês inteiro do servidor cabe
   numa resposta.
   ========================================================================== */
(function () {
  "use strict";

  /* O servidor injeta o caminho desta barbearia na página. O palpite pela
     barra de endereços só serve para a prévia estática. */
  var BASE = window.BASE_RESERVAS ||
             "/" + (location.pathname.split("/").filter(Boolean)[0] || "");

  var pega = function (nome) { return document.querySelector("[data-" + nome + "]"); };

  var SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
               "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  /* hoje      o que o servidor chama de hoje, no fuso da barbearia
     mes       o primeiro dia do mês que está na tela
     dia       o dia aberto na coluna da esquerda
     porData   os dias do mês indexados pela data, para achar sem varrer
     previsto  guardado porque o clique no calendário redesenha o mês sem
               consultar o servidor de novo */
  var estado = {
    hoje: null, mes: null, dia: null,
    dias: [], porData: {}, previsto: 0, conflito: null
  };

  /* Espaço que não quebra, escrito por código de propósito: um caractere
     invisível no meio da fonte é a primeira coisa que um editor come sem
     avisar. Sem ele o valor caía pela metade para a linha de baixo. */
  var ESPACO_FIRME = String.fromCharCode(160);

  var dinheiro = function (v) {
    return "R$" + ESPACO_FIRME + v.toFixed(2).replace(".", ",").replace(",00", "");
  };

  var partes = function (d) { return d.split("-").map(Number); };
  var diaDaSemana = function (d) {
    var p = partes(d);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  };
  var primeiroDoMes = function (d) { return d.slice(0, 8) + "01"; };
  var quantosDias = function (mes) {
    var p = partes(mes);
    return new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
  };
  var somaMeses = function (mes, n) {
    var p = partes(mes);
    return new Date(Date.UTC(p[0], p[1] - 1 + n, 1)).toISOString().slice(0, 10);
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

  function limpa(no) { while (no.firstChild) no.removeChild(no.firstChild); }

  function cria(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  /* ============================== a porta ============================== */

  function mostraPorta() {
    pega("porta").hidden = false;
    pega("agenda").hidden = true;
    pega("sair").hidden = true;
  }

  async function mostraPainel() {
    if (!estado.hoje) {
      estado.hoje = await hojeDoServidor();
      estado.mes = primeiroDoMes(estado.hoje);
      estado.dia = estado.hoje;
      /* fechar um pedaço de ontem não adianta nada */
      pega("form-bloquear").data.min = estado.hoje;
    }
    pega("porta").hidden = true;
    pega("agenda").hidden = false;
    pega("sair").hidden = false;
    await carrega();
  }

  pega("form-entrar").addEventListener("submit", async function (evento) {
    evento.preventDefault();
    var botao = evento.target.querySelector("button");

    avisa("erro-entrar", "");
    botao.disabled = true;
    botao.textContent = "Conferindo";

    try {
      await api("/entrar", {
        method: "POST",
        body: JSON.stringify({ senha: evento.target.senha.value })
      });
      evento.target.senha.value = "";
      await mostraPainel();
    } catch (e) {
      avisa("erro-entrar", e.message);
    }
    botao.disabled = false;
    botao.textContent = "Abrir a agenda";
  });

  pega("sair").addEventListener("click", async function () {
    try { await api("/sair", { method: "POST" }); } catch (_) {}
    mostraPorta();
  });

  /* ========================= o mês, de uma vez ========================= */

  async function carrega() {
    avisa("erro", "");
    try {
      var r = await api("/agenda?de=" + estado.mes + "&dias=" + quantosDias(estado.mes));
      estado.dias = r.dias;
      estado.hoje = r.agora.data;
      estado.previsto = r.previsto;
      estado.porData = {};
      r.dias.forEach(function (d) { estado.porData[d.data] = d; });

      /* Trocar de mês leva o dia aberto junto: se o dia que estava na tela
         não existe mais neste mês, abre hoje — ou o dia 1, quando o mês na
         tela não é o corrente. */
      if (!estado.porData[estado.dia]) {
        estado.dia = estado.porData[estado.hoje] ? estado.hoje : estado.dias[0].data;
      }

      desenhaMes();
      desenhaDia();
    } catch (e) {
      /* O cookie do painel vale doze horas. Quando vence no meio do
         expediente, a tela volta para a senha em vez de mostrar erro. */
      if (e.status === 401) return mostraPorta();
      avisa("erro", e.message);
    }
  }

  var marcadasDe = function (d) {
    return d.reservas.filter(function (r) { return r.estado !== "cancelada"; });
  };

  /* ---------------------------- o calendário ----------------------------
     O mapa de calor. Cinco faixas, não um degradê contínuo: com degradê
     ninguém compara dois dias de olho. A faixa mais alta é sempre o dia
     mais cheio do mês, então o desenho se ajusta a uma barbearia parada e
     a uma lotada sem precisar de número mágico. */

  function desenhaMes() {
    pega("previsto").textContent = dinheiro(estado.previsto);

    var total = 0, maior = 0;
    estado.dias.forEach(function (d) {
      var n = marcadasDe(d).length;
      total += n;
      if (n > maior) maior = n;
    });
    pega("contagem").textContent =
      total === 1 ? "1 horário marcado" : total + " horários marcados";

    var mesAtual = partes(estado.mes)[1];
    pega("mes-nome").textContent = MESES[mesAtual - 1] + " de " + partes(estado.mes)[0];

    var grade = pega("calendario");
    limpa(grade);

    /* os quadradinhos vazios até o dia 1 cair na coluna certa */
    for (var i = 0; i < diaDaSemana(estado.mes); i++) {
      grade.appendChild(cria("span", "vazia"));
    }

    estado.dias.forEach(function (d) {
      var quantas = marcadasDe(d).length;
      var fechado = !d.expediente.length;

      var b = cria("button", "cal", String(partes(d.data)[2]));
      b.type = "button";
      b.dataset.calor = String(faixa(quantas, maior));
      if (fechado) b.classList.add("cal--fechado");
      if (d.data === estado.hoje) b.classList.add("cal--hoje");
      if (d.bloqueios.length) b.classList.add("cal--bloqueado");
      b.setAttribute("aria-pressed", d.data === estado.dia ? "true" : "false");
      b.setAttribute("aria-label",
        partes(d.data)[2] + " de " + MESES[mesAtual - 1] + ", " +
        (fechado ? "fechado" : quantas + " marcados"));

      b.addEventListener("click", function () {
        estado.dia = d.data;
        desenhaMes();
        desenhaDia();
      });

      grade.appendChild(b);
    });

    desenhaMetricas();
  }

  /* Zero é zero; o resto se divide em quatro faixas do dia mais cheio. */
  function faixa(quantas, maior) {
    if (!quantas || !maior) return 0;
    return Math.min(4, Math.ceil((quantas / maior) * 4));
  }

  pega("mes-anterior").addEventListener("click", function () {
    estado.mes = somaMeses(estado.mes, -1);
    carrega();
  });
  pega("mes-proximo").addEventListener("click", function () {
    estado.mes = somaMeses(estado.mes, 1);
    carrega();
  });

  /* ----------------------------- as métricas -----------------------------
     Duas perguntas: em que dia da semana eu vendo mais, e em que hora.
     A primeira decide se vale abrir na segunda; a segunda, se vale chamar
     alguém para ajudar no pico. */

  function desenhaMetricas() {
    var porSemana = [0, 0, 0, 0, 0, 0, 0];
    var abertosPorSemana = [0, 0, 0, 0, 0, 0, 0];
    var porHora = {};
    var total = 0, receita = 0;

    estado.dias.forEach(function (d) {
      var s = diaDaSemana(d.data);
      if (d.expediente.length) abertosPorSemana[s]++;
      marcadasDe(d).forEach(function (r) {
        porSemana[s]++;
        total++;
        receita += r.preco || 0;
        var h = r.inicio.slice(0, 2);
        porHora[h] = (porHora[h] || 0) + 1;
      });
    });

    var lista = pega("metricas");
    limpa(lista);

    if (!total) {
      lista.appendChild(cria("p", "vazio", "Nenhuma reserva neste mês ainda."));
      return;
    }

    /* O dia da semana campeão é por média, não por soma: um mês com cinco
       sábados e quatro sextas faria o sábado ganhar só por ter aparecido
       uma vez a mais no calendário. */
    var melhorDia = 0, melhorMedia = -1;
    for (var s = 0; s < 7; s++) {
      if (!abertosPorSemana[s]) continue;
      var media = porSemana[s] / abertosPorSemana[s];
      if (media > melhorMedia) { melhorMedia = media; melhorDia = s; }
    }

    var melhorHora = null, pico = 0;
    Object.keys(porHora).sort().forEach(function (h) {
      if (porHora[h] > pico) { pico = porHora[h]; melhorHora = h; }
    });

    item(lista, "Dia mais cheio", SEMANA[melhorDia],
         melhorMedia.toFixed(1).replace(".", ",") + " cortes por " + SEMANA[melhorDia]);

    if (melhorHora !== null) {
      item(lista, "Horário de pico", melhorHora + "h",
           pico + (pico === 1 ? " reserva no mês" : " reservas no mês"));
    }

    item(lista, "Ticket médio", dinheiro(receita / total),
         total + (total === 1 ? " corte no mês" : " cortes no mês"));
  }

  function item(lista, rotulo, valor, nota) {
    var bloco = cria("div", "metrica");
    bloco.appendChild(cria("dt", null, rotulo));
    var dd = cria("dd");
    dd.appendChild(cria("strong", "metrica__valor", valor));
    if (nota) dd.appendChild(cria("span", "metrica__nota", nota));
    bloco.appendChild(dd);
    lista.appendChild(bloco);
  }

  /* ============================== o dia ============================== */

  function desenhaDia() {
    var d = estado.porData[estado.dia];
    if (!d) return;

    var ehHoje = d.data === estado.hoje;
    pega("dia-rotulo").textContent = ehHoje ? "Hoje" : SEMANA[diaDaSemana(d.data)];
    pega("dia-titulo").textContent =
      partes(d.data)[2] + " de " + MESES[partes(d.data)[1] - 1];
    pega("hoje").hidden = ehHoje;

    /* o formulário de bloquear já aponta para o dia que está aberto */
    pega("form-bloquear").data.value = d.data;

    var fechado = !d.expediente.length;
    var soma = marcadasDe(d)
      .filter(function (r) { return r.estado !== "faltou"; })
      .reduce(function (s, r) { return s + (r.preco || 0); }, 0);

    pega("dia-resumo").textContent = fechado
      ? "Fechado."
      : d.expediente.map(function (f) { return f[0] + "–" + f[1]; }).join("  ") +
        (soma ? "   ·   " + dinheiro(soma) : "");

    var caixa = pega("dia-lista");
    limpa(caixa);
    if (fechado) return;

    var linhas = juntaLinhas(d);
    if (!linhas.length) {
      caixa.appendChild(cria("p", "vazio", "Dia livre."));
      return;
    }

    var lista = cria("ul", "linhas");
    linhas.forEach(function (l) {
      lista.appendChild(l.tipo === "bloqueio" ? linhaBloqueio(l.item) : linhaReserva(l.item));
    });
    caixa.appendChild(lista);
  }

  pega("hoje").addEventListener("click", function () {
    estado.dia = estado.hoje;
    /* voltar para hoje pode ser voltar de mês, não só de dia */
    if (primeiroDoMes(estado.hoje) !== estado.mes) {
      estado.mes = primeiroDoMes(estado.hoje);
      return carrega();
    }
    desenhaMes();
    desenhaDia();
  });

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
    var li = cria("li", "linha linha--" + r.estado);
    li.appendChild(cria("span", "linha__hora", r.inicio));

    var corpo = cria("div", "linha__corpo");
    var nome = cria("p", "linha__nome", r.nome);
    nome.appendChild(cria("span", "selo selo--" + r.estado, ROTULO[r.estado] || r.estado));
    corpo.appendChild(nome);

    corpo.appendChild(cria("p", "linha__meta",
      (r.servicoNome || r.servico || "") +
      "  ·  até " + r.fim +
      (r.preco ? "  ·  " + dinheiro(r.preco) : "") +
      "  ·  " + r.codigo));

    if (r.obs) corpo.appendChild(cria("p", "linha__obs", r.obs));
    li.appendChild(corpo);

    /* As ações do barbeiro. O telefone vira botão de WhatsApp porque é o
       que ele faz quando o cliente atrasa — antes de marcar "faltou". */
    var acoes = cria("div", "linha__acoes");

    if (r.telefone) {
      var zap = cria("a", "mini mini--zap", "chamar");
      zap.href = "https://wa.me/55" + String(r.telefone).replace(/\D/g, "").replace(/^55/, "");
      zap.target = "_blank";
      zap.rel = "noopener";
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
    var b = cria("button", "mini" + (novo === "cancelada" ? " mini--perigo" : ""), texto);
    b.type = "button";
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
    var li = cria("li", "linha linha--bloqueio");
    li.appendChild(cria("span", "linha__hora", b.inicio));

    var corpo = cria("div", "linha__corpo");
    corpo.appendChild(cria("p", "linha__nome", b.motivo));
    corpo.appendChild(cria("p", "linha__meta", "fechado até " + b.fim));
    li.appendChild(corpo);

    var acoes = cria("div", "linha__acoes");
    var abrir = cria("button", "mini", "reabrir");
    abrir.type = "button";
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

  /* =========================== fechar um pedaço =========================== */

  function escondeConflito() {
    estado.conflito = null;
    pega("conflito").hidden = true;
    limpa(pega("conflito-lista"));
  }

  function mostraConflito(lista) {
    var ul = pega("conflito-lista");
    limpa(ul);
    lista.forEach(function (c) {
      ul.appendChild(cria("li", null, c.inicio + "  ·  " + c.nome + "  ·  " + c.codigo));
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
      /* o dia bloqueado passa a ser o dia aberto: é onde ele quer conferir
         que o bloqueio caiu no lugar certo */
      estado.dia = pedido.data;
      if (primeiroDoMes(pedido.data) !== estado.mes) estado.mes = primeiroDoMes(pedido.data);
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

  /* Mexer no formulário depois do aviso apaga o aviso: senão o "bloquear
     mesmo assim" continuaria na tela falando de um intervalo que já não é
     o que está escrito nos campos. */
  pega("form-bloquear").addEventListener("input", function () {
    if (estado.conflito) escondeConflito();
  });

  /* ============================== abertura ============================== */

  /* Quem manda no "hoje" é o fuso da barbearia, não o relógio de quem está
     olhando: o dono pode abrir o painel viajando. A primeira consulta pede
     um dia só porque o que interessa nela é a data que o servidor devolve. */
  async function hojeDoServidor() {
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
      if (s.autenticado) await mostraPainel();
      else mostraPorta();
    } catch (_) {
      mostraPorta();
    }
  })();
})();
