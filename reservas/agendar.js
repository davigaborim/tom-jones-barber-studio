/* ==========================================================================
   A tela de agendar. Quatro escolhas, uma de cada vez: serviço, dia, hora,
   nome. O passo seguinte só existe depois que o anterior foi respondido,
   então nunca há mais de uma pergunta na tela.
   ========================================================================== */
(function () {
  "use strict";

  /* Quem manda é o servidor: ele injeta o caminho completo desta
     barbearia na página, prefixo do proxy incluído. O palpite a partir da
     barra de endereços só vale para a prévia estática, onde não há
     servidor nenhum para perguntar. */
  var BASE = window.BASE_RESERVAS ||
             "/" + (location.pathname.split("/").filter(Boolean)[0] || "");

  var pega = function (nome) { return document.querySelector("[data-" + nome + "]"); };
  var estado = { cfg: null, servico: null, data: null, hora: null };

  var SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun",
               "jul", "ago", "set", "out", "nov", "dez"];

  var dinheiro = function (v) {
    return "R$ " + v.toFixed(2).replace(".", ",").replace(",00", "");
  };
  var duracao = function (m) {
    return m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : "")
                   : m + " min";
  };

  async function api(caminho, opcoes) {
    /* Na prévia estática não existe servidor: um arquivo à parte responde
       no lugar dele, com as mesmas regras de expediente. No ar, este
       desvio não acontece. */
    if (window.AGENDA_DE_MENTIRA) return window.AGENDA_DE_MENTIRA(caminho, opcoes);

    var r = await fetch(BASE + "/api" + caminho, Object.assign({
      headers: { "content-type": "application/json" }
    }, opcoes));
    var corpo = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(corpo.erro || "Não consegui falar com o servidor.");
    return corpo;
  }

  function avisa(texto) {
    var caixa = pega("erro");
    caixa.textContent = texto || "";
    caixa.hidden = !texto;
  }

  var semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mostra(nome) { document.querySelector('[data-passo="' + nome + '"]').hidden = false; }

  /* Arrasta a página até o passo que acabou de abrir. Sem isto o passo
     seguinte aparecia embaixo, fora da tela, e a pessoa ficava olhando
     para a escolha que já tinha feito sem saber que algo tinha
     acontecido. O quadro de espera é para medir a posição depois de o
     passo deixar de estar escondido. */
  function arrasta(nome) {
    var alvo = document.querySelector('[data-passo="' + nome + '"]');
    if (!alvo) return;
    requestAnimationFrame(function () {
      alvo.scrollIntoView({ behavior: semMovimento ? "auto" : "smooth", block: "start" });
    });
  }
  function esconde(nomes) {
    nomes.forEach(function (n) { document.querySelector('[data-passo="' + n + '"]').hidden = true; });
  }
  function marca(botao) {
    [].forEach.call(botao.closest("ul, div").querySelectorAll("[aria-pressed]"), function (b) {
      b.setAttribute("aria-pressed", "false");
    });
    botao.setAttribute("aria-pressed", "true");
  }

  /* ------------------------------ serviços ------------------------------ */

  /* Recolher a lista é o que dá espaço para a página se arrastar até o
     passo seguinte: sobra só o cartão escolhido, e o "trocar" ao lado do
     rótulo devolve os outros. */
  function recolheServicos(sim) {
    pega("lista-servicos").classList.toggle("servicos--escolhido", sim);
    pega("trocar").hidden = !sim;
  }

  function desenhaServicos() {
    var caixa = pega("lista-servicos");
    caixa.innerHTML = "";

    estado.cfg.servicos.forEach(function (s) {
      var item = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "servico";
      b.setAttribute("aria-pressed", "false");
      b.innerHTML =
        '<span class="servico__marca" aria-hidden="true"></span>' +
        '<span class="servico__corpo">' +
          '<span class="servico__topo">' +
            '<span class="servico__nome"></span>' +
            '<span class="servico__preco"></span>' +
          '</span>' +
          '<span class="servico__min"></span>' +
          '<span class="servico__desc"></span>' +
        '</span>';
      b.querySelector(".servico__nome").textContent = s.nome;
      b.querySelector(".servico__min").textContent = duracao(s.minutos);
      b.querySelector(".servico__preco").textContent = dinheiro(s.preco);
      // a descrição é opcional no JSON da barbearia: sem ela o cartão
      // continua inteiro, só mais curto
      var desc = b.querySelector(".servico__desc");
      if (s.descricao) desc.textContent = s.descricao; else desc.remove();

      b.addEventListener("click", function () {
        estado.servico = s; estado.data = null; estado.hora = null;
        marca(b); avisa("");
        recolheServicos(true);
        esconde(["hora", "dados"]);
        mostra("dia");
        arrasta("dia");
        // de novo quando os dias chegam: no primeiro arrasto a lista
        // ainda era um "vendo a agenda" de uma linha, e a página não
        // tinha altura para chegar até o passo
        carregaDias().then(function () { arrasta("dia"); });
      });

      item.appendChild(b);
      caixa.appendChild(item);
    });
  }

  /* -------------------------------- dias -------------------------------- */

  async function carregaDias() {
    var caixa = pega("lista-dias");
    caixa.innerHTML = '<p class="carregando">vendo a agenda</p>';

    var r;
    try {
      r = await api("/dias?servico=" + encodeURIComponent(estado.servico.id) + "&dias=21");
    } catch (e) { caixa.innerHTML = ""; return avisa(e.message); }

    caixa.innerHTML = "";
    var algum = false;

    r.dias.forEach(function (dia, indice) {
      var partes = dia.data.split("-").map(Number);
      var semana = new Date(Date.UTC(partes[0], partes[1] - 1, partes[2])).getUTCDay();

      var b = document.createElement("button");
      b.type = "button";
      b.className = "dia";
      b.disabled = dia.vagas === 0;
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = '<span class="dia__semana"></span><span class="dia__num"></span>' +
                    '<span class="dia__mes"></span>';
      b.querySelector(".dia__semana").textContent = SEMANA[semana];
      b.querySelector(".dia__num").textContent = partes[2];
      // o mês só aparece no primeiro cartão e quando o mês vira: é a
      // única vez em que essa informação muda
      var viraMes = indice === 0 || partes[2] === 1;
      b.querySelector(".dia__mes").textContent = viraMes ? MESES[partes[1] - 1] : "";
      b.setAttribute("aria-label", dia.vagas
        ? dia.vagas + " horários livres em " + partes[2] + "/" + partes[1]
        : "sem horário em " + partes[2] + "/" + partes[1]);

      if (dia.vagas) algum = true;
      b.addEventListener("click", function () {
        estado.data = dia.data; estado.hora = null;
        marca(b); avisa("");
        document.querySelector('[data-passo="dados"]').hidden = true;
        mostra("hora");
        arrasta("hora");
        carregaHorarios().then(function () { arrasta("hora"); });
      });
      caixa.appendChild(b);
    });

    if (!algum) avisa("Sem horário nos próximos 21 dias para esse serviço.");
  }

  /* ------------------------------ horários ------------------------------ */

  async function carregaHorarios() {
    var caixa = pega("lista-horas");
    caixa.innerHTML = '<p class="carregando">procurando</p>';

    var r;
    try {
      r = await api("/horarios?servico=" + encodeURIComponent(estado.servico.id) +
                    "&data=" + encodeURIComponent(estado.data));
    } catch (e) { caixa.innerHTML = ""; return avisa(e.message); }

    caixa.innerHTML = "";
    if (!r.horarios.length) {
      caixa.innerHTML = '<p class="vazio">Esse dia lotou.</p>';
      return;
    }

    r.horarios.forEach(function (hora) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hora";
      b.textContent = hora;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        estado.hora = hora;
        marca(b);
        mostra("dados");
        arrasta("dados");
        document.querySelector("#nome").focus({ preventScroll: true });
      });
      caixa.appendChild(b);
    });
  }

  /* ------------------------------- dados ------------------------------- */

  // vai formatando enquanto a pessoa digita, aceitando só dígitos
  function mascara(campo) {
    campo.addEventListener("input", function () {
      var d = campo.value.replace(/\D/g, "").slice(0, 11);
      if (d.length > 7) {
        var corte = d.length > 10 ? 7 : 6;
        campo.value = "(" + d.slice(0, 2) + ") " + d.slice(2, corte) + "-" + d.slice(corte);
      } else if (d.length > 2) {
        campo.value = "(" + d.slice(0, 2) + ") " + d.slice(2);
      } else {
        campo.value = d;
      }
    });
  }

  async function confirma(evento) {
    evento.preventDefault();
    var form = pega("formulario");
    var botao = pega("confirmar");

    if (!estado.servico || !estado.data || !estado.hora) return avisa("Falta escolher dia e hora.");

    botao.disabled = true;
    botao.textContent = "Reservando";
    avisa("");

    try {
      var reserva = await api("/reservar", {
        method: "POST",
        body: JSON.stringify({
          servico: estado.servico.id, data: estado.data, inicio: estado.hora,
          nome: form.nome.value, telefone: form.telefone.value
        })
      });
      mostraConfirmacao(reserva);
    } catch (e) {
      avisa(e.message);
      // o erro mais comum é "levaram esse horário": recarregar a lista
      // evita que a pessoa bata de novo na mesma porta
      if (/horário/i.test(e.message)) carregaHorarios();
    } finally {
      botao.disabled = false;
      botao.textContent = "Confirmar";
    }
  }

  /* ---------------------------- confirmação ----------------------------
     O .ics é o lembrete: entra no calendário do celular e avisa duas horas
     antes, que é o que a barbearia não tem como fazer sozinha. */

  function montaIcs(r) {
    var p = r.data.split("-");
    var dia = p[0] + p[1] + p[2];
    var linhas = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Velo//PT-BR", "BEGIN:VEVENT",
      "UID:" + r.codigo + "@velo",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
      "DTSTART;TZID=" + estado.cfg.fuso + ":" + dia + "T" + r.inicio.replace(":", "") + "00",
      "DTEND;TZID=" + estado.cfg.fuso + ":" + dia + "T" + r.fim.replace(":", "") + "00",
      "SUMMARY:" + r.servico + ", " + estado.cfg.nome,
      "LOCATION:" + String(estado.cfg.endereco || "").replace(/,/g, "\\,"),
      "DESCRIPTION:Código " + r.codigo,
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY",
      "DESCRIPTION:Barbearia daqui a duas horas", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ];
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(linhas.join("\r\n"));
  }

  function mostraConfirmacao(r) {
    pega("escolha").hidden = true;
    pega("form-cancelar").hidden = true;
    pega("abre-cancelar").hidden = true;
    pega("pronto").hidden = false;

    pega("codigo").textContent = r.codigo;
    pega("quando").textContent = r.porExtenso + ", " + r.inicio;
    pega("servico").textContent = r.servico + ", " + dinheiro(r.preco);
    pega("endereco").textContent = estado.cfg.endereco || estado.cfg.cidade;

    var ics = pega("ics");
    ics.href = montaIcs(r);
    ics.setAttribute("download", "horario-" + r.codigo + ".ics");

    if (estado.cfg.whatsapp) {
      pega("zap").href = "https://wa.me/" + estado.cfg.whatsapp + "?text=" +
        encodeURIComponent("Marquei pelo site: " + r.servico + ", " + r.porExtenso +
                           " às " + r.inicio + ". Código " + r.codigo + ".");
    } else {
      pega("zap").hidden = true;
    }
    scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------------------- cancelamento ---------------------------- */

  async function cancela(evento) {
    evento.preventDefault();
    var form = pega("form-cancelar");
    var aviso = pega("erro-cancelar");

    try {
      await api("/cancelar", {
        method: "POST",
        body: JSON.stringify({ codigo: form.codigo.value, telefone: form.telefone.value })
      });
      aviso.hidden = false;
      aviso.classList.add("recado--bom");
      aviso.textContent = "Cancelado. O horário voltou para a agenda.";
      form.reset();
      if (estado.servico && estado.data) carregaHorarios();
    } catch (e) {
      aviso.hidden = false;
      aviso.classList.remove("recado--bom");
      aviso.textContent = e.message;
    }
  }

  /* ------------------------------- partida ------------------------------- */

  async function comeca() {
    try {
      estado.cfg = await api("/config");
    } catch (e) {
      return avisa("Não consegui carregar a agenda. Tente recarregar a página.");
    }

    document.title = "Agendar, " + estado.cfg.nome;
    pega("nome").textContent = estado.cfg.nome;

    if (estado.cfg.site) {
      var voltar = pega("site");
      voltar.href = estado.cfg.site;
      voltar.hidden = false;
    }
    pega("endereco-rodape").textContent =
      [estado.cfg.endereco, estado.cfg.cidade].filter(Boolean).join(", ");

    desenhaServicos();
    mascara(document.querySelector("#telefone"));
    mascara(document.querySelector("#fone-cancelar"));

    pega("trocar").addEventListener("click", function () {
      recolheServicos(false);
      pega("lista-servicos").scrollIntoView({
        behavior: semMovimento ? "auto" : "smooth", block: "start"
      });
    });

    pega("formulario").addEventListener("submit", confirma);
    pega("form-cancelar").addEventListener("submit", cancela);
    pega("abre-cancelar").addEventListener("click", function () {
      var form = pega("form-cancelar");
      form.hidden = !form.hidden;
      if (!form.hidden) form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  comeca();
})();
