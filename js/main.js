/* ==========================================================================
   Nada aqui é obrigatório para ler o site. Sem JavaScript a página segue
   inteira, com os blocos visíveis e os links funcionando.
   ========================================================================== */
(function () {
  "use strict";

  var d = window.DADOS || {};
  var doc = document.documentElement;

  doc.classList.add("js");

  var semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ----- contato -----------------------------------------------------------
     Os números estão escritos à mão no HTML para funcionarem sem script e
     para o Google ler sem executar nada. Quando o script roda, ele
     reescreve tudo a partir do dados.js, que é a fonte. */

  function formata(digitos) {
    var n = String(digitos).replace(/\D/g, "").replace(/^55/, "");
    var meio = n.length > 10 ? 7 : 6;
    return "(" + n.slice(0, 2) + ") " + n.slice(2, meio) + "-" + n.slice(meio);
  }

  if (d.whatsapp) {
    var zap = "https://wa.me/" + d.whatsapp +
              (d.recado ? "?text=" + encodeURIComponent(d.recado) : "");
    [].forEach.call(document.querySelectorAll("[data-zap]"), function (a) {
      a.href = zap; a.target = "_blank"; a.rel = "noopener";
    });
    [].forEach.call(document.querySelectorAll("[data-tel]"), function (a) {
      a.href = "tel:+" + d.whatsapp;
      a.textContent = formata(d.whatsapp);
    });
  }

  /* Na prévia do GitHub Pages não existe servidor de reservas: a
     demonstração mora numa pasta ao lado. Em produção vale o endereço do
     dados.js. */
  var reservas = location.hostname.endsWith(".github.io") ? "reservas/" : d.reservas;
  if (reservas) {
    [].forEach.call(document.querySelectorAll("[data-reservas]"), function (a) {
      a.href = reservas;
    });
  }

  /* ----- cabeçalho ------------------------------------------------------- */

  var topo = document.querySelector(".topo");
  function marcaTopo() { topo.classList.toggle("desceu", scrollY > 8); }

  /* ----- a tesoura --------------------------------------------------------
     A emenda é uma caixa da altura exata do corte: o triângulo que a
     diagonal recorta cabe dentro dela. Então a linha vai do canto de baixo
     à esquerda ao canto de cima à direita, e a tesoura só precisa andar de
     um canto ao outro conforme a página sobe.

     Tudo por translate3d: é transformação, então a placa de vídeo resolve
     sem repintar a página. */

  var emenda = document.querySelector(".emenda");
  var tesoura = document.querySelector(".tesoura");
  var geometria = { largura: 0, altura: 0 };

  function medir() {
    if (!emenda) return;
    geometria.largura = emenda.clientWidth;
    geometria.altura = emenda.clientHeight;
    tesoura.style.setProperty(
      "--giro", (-Math.atan2(geometria.altura, geometria.largura) * 180 / Math.PI) + "deg"
    );
  }

  function moveTesoura() {
    if (!emenda || semMovimento) return;

    var caixa = emenda.getBoundingClientRect();
    var alturaTela = innerHeight;

    // 0 quando a emenda entra pela base da tela, 1 quando chega à metade
    var p = (alturaTela * 0.94 - caixa.top) / (alturaTela * 0.44);
    p = p < 0 ? 0 : p > 1 ? 1 : p;

    // getBoundingClientRect, e não offsetWidth: offsetWidth é propriedade
    // de elemento HTML e não existe em <svg>, o que devolvia NaN e
    // deixava a tesoura parada no canto
    var caixaTesoura = tesoura.getBoundingClientRect();

    // presa dentro da página: no fim do corte, a metade direita dela
    // passava da borda e alargava o documento em alguns pixels
    var x = p * geometria.largura - caixaTesoura.width / 2;
    x = Math.max(0, Math.min(x, geometria.largura - caixaTesoura.width));
    tesoura.style.setProperty("--x", x + "px");
    tesoura.style.setProperty("--y", (geometria.altura * (1 - p) - caixaTesoura.height / 2) + "px");

    // some nas pontas: antes de começar a cortar e depois de terminar
    tesoura.style.opacity = p <= 0.01 || p >= 0.97 ? 0 : 1;
    emenda.classList.toggle("cortando", p > 0.01 && p < 0.97);
  }

  /* ----- laço de rolagem --------------------------------------------------
     Um requestAnimationFrame só, compartilhado. Ler getBoundingClientRect
     direto no evento de scroll obriga o navegador a recalcular o layout
     dezenas de vezes por segundo, e é isso que faz o site engasgar. */

  var agendado = false;
  function aoRolar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () {
      marcaTopo();
      moveTesoura();
      agendado = false;
    });
  }

  addEventListener("scroll", aoRolar, { passive: true });
  addEventListener("resize", function () { medir(); aoRolar(); });

  medir();
  marcaTopo();
  moveTesoura();

  /* ----- entrada dos blocos ---------------------------------------------- */

  var alvos = [].slice.call(document.querySelectorAll(".aparece"));

  if (semMovimento || !("IntersectionObserver" in window)) {
    alvos.forEach(function (a) { a.classList.add("veio"); });
    return;
  }

  var olho = new IntersectionObserver(function (itens) {
    itens.forEach(function (i) {
      if (!i.isIntersecting) return;
      i.target.classList.add("veio");
      olho.unobserve(i.target);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });

  alvos.forEach(function (a) { olho.observe(a); });
})();
