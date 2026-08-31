/* Fonte única dos dados de contato do estúdio.
   Trocar aqui muda todos os links e todos os números da página de uma vez —
   o HTML tem cópias escritas à mão só para o caso de o JS não carregar. */
window.DADOS = {

  // só dígitos, com 55 na frente: é o formato que o wa.me exige
  whatsapp: "5567992659409",

  // o texto que já vai escrito na conversa quando a pessoa clica
  recado: "Olá! Vim pelo site e queria marcar um horário no Tom Jones Barber Studio.",

  // endereço do sistema de reservas. A landing continua funcionando sem ele:
  // se a resposta falhar, ficam valendo os preços escritos no HTML.
  reservas: "https://reservas.velobarbearia.com.br/tom-jones",

  // deixe vazio enquanto não houver medição contratada
  medicao: { plausivel: "" }
};
