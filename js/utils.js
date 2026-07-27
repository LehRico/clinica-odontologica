/**
 * Aplica a máscara de CPF (000.000.000-00) em cima de um texto digitado e vai inserindo pontos/traço conforme a quantidade de dígitos já digitados.
 *
 * @param {string} valor - texto atual do campo (o que o usuário já digitou)
 * @returns {string} valor formatado com a máscara
 */
function mascararCPF(valor) {
  // Mantém só os números, no máximo 11 (tamanho de um CPF).
  const numeros = valor.replace(/\D/g, "").slice(0, 11);

  // Vai montando o resultado conforme a quantidade de números disponível,
  // para não colocar ponto/traço "sobrando" enquanto o usuário ainda digita.
  let resultado = numeros;

  if (numeros.length > 9) {
    resultado = `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6, 9)}-${numeros.slice(9)}`;
  } else if (numeros.length > 6) {
    resultado = `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6)}`;
  } else if (numeros.length > 3) {
    resultado = `${numeros.slice(0, 3)}.${numeros.slice(3)}`;
  }

  return resultado;
}

/**
 * Verifica se um CPF já mascarado está com a estrutura completa

 * @param {string} cpfMascarado - ex: "123.456.789-01"
 * @returns {boolean}
 */
function cpfEstaCompleto(cpfMascarado) {
  return cpfMascarado.replace(/\D/g, "").length === 11;
}

/**
 * Aplica a máscara de telefone celular (00) 00000-0000 em cima de um texto digitado.
 * Sempre assume DDD (2 dígitos) + celular com 9 dígitos.
 *
 * @param {string} valor - texto atual do campo
 * @returns {string} valor formatado com a máscara
 */
function mascararTelefone(valor) {
  // Mantém só os números, no máximo 11 (2 do DDD + 9 do celular).
  const numeros = valor.replace(/\D/g, "").slice(0, 11);

  let resultado = numeros;

  if (numeros.length > 7) {
    resultado = `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
  } else if (numeros.length > 2) {
    resultado = `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
  } else if (numeros.length > 0) {
    resultado = `(${numeros}`;
  }

  return resultado;
}

/**
 * Verifica se um telefone já mascarado está completo (DDD + 9 dígitos = 11 números).
 *
 * @param {string} telefoneMascarado - ex: "(11) 98765-4321"
 * @returns {boolean}
 */
function telefoneEstaCompleto(telefoneMascarado) {
  return telefoneMascarado.replace(/\D/g, "").length === 11;
}

/**
 * Formata uma data no formato ISO ("1990-04-12", como vem do banco/input type=date) para o formato brasileiro ("12/04/1990").
 *
 * Feito com split (sem usar o objeto Date) para não sofrer com o problema de fuso horário: "1990-04-12" 
 * 
 * @param {string} dataIso - ex: "1990-04-12"
 * @returns {string} ex: "12/04/1990"
 */
function formatarDataBR(dataIso) {
  const [ano, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/**
 * Formata um número no padrão monetário brasileiro (ex: 1599.9 -> "1.599,90").
 * Usa toLocaleString, que já cuida do separador de milhar (.) e decimal (,).
 *
 * @param {number} valor
 * @returns {string} valor formatado, sem o prefixo "R$" (adicione na hora de exibir)
 */
function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ============================================================
   MENU LATERAL EM MOBILE (drawer)
   Presente em todas as páginas: botão hambúrguer abre o menu lateral
   como um painel deslizante, com um overlay escurecido atrás.
   ============================================================ */

const botaoAbrirMenu = document.getElementById("btn-abrir-menu");
const menuLateral = document.getElementById("menu-lateral");
const overlayMenu = document.getElementById("overlay-menu");

function abrirMenuLateral() {
  menuLateral.classList.add("aberto");
  overlayMenu.classList.add("aberto");
}

function fecharMenuLateral() {
  menuLateral.classList.remove("aberto");
  overlayMenu.classList.remove("aberto");
}

if (botaoAbrirMenu) {
  botaoAbrirMenu.addEventListener("click", abrirMenuLateral);
  overlayMenu.addEventListener("click", fecharMenuLateral);
}

/* ============================================================
   FEEDBACK VISUAL (SweetAlert2)
   Centraliza aqui todo alerta/confirmação do sistema, para manter
   o mesmo visual (ícone, cores, botões) em todas as telas.
   ============================================================ */

// Mensagem de sucesso após uma ação (ex: salvar, concluir, cancelar).
function mostrarSucesso(mensagem) {
  Swal.fire({
    icon: "success",
    title: "Tudo certo!",
    text: mensagem,
    confirmButtonColor: "#c1553d",
  });
}

// Mensagem de erro (ex: falha de rede, violação de regra de negócio).
function mostrarErro(mensagem) {
  Swal.fire({
    icon: "error",
    title: "Ops, algo deu errado",
    text: mensagem,
    confirmButtonColor: "#c1553d",
  });
}

// Aviso simples, sem indicar sucesso ou erro (ex: lista vazia, atenção a uma regra).
function mostrarAviso(mensagem) {
  Swal.fire({
    icon: "warning",
    title: "Atenção",
    text: mensagem,
    confirmButtonColor: "#c1553d",
  });
}

/**
 * Pede confirmação antes de uma ação irreversível ou importante
 * (ex: inativar paciente, excluir dentista, concluir/cancelar consulta).
 *
 * @param {string} mensagem - pergunta mostrada ao usuário
 * @returns {Promise<boolean>} true se o usuário confirmou, false se cancelou
 */
async function confirmarAcao(mensagem) {
  const resultado = await Swal.fire({
    icon: "question",
    title: "Confirmar ação",
    text: mensagem,
    showCancelButton: true,
    confirmButtonText: "Sim, confirmar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#c1553d",
    cancelButtonColor: "#5c5548",
  });

  return resultado.isConfirmed;
}
