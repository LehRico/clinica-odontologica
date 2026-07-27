// Guarda a lista de pacientes buscada mais recentemente, para não precisar
// buscar de novo no servidor quando só queremos os dados de um paciente
// específico (ex: abrir o modal de edição).
let pacientesCarregados = [];

/**
 * Busca os pacientes no servidor e renderiza a tabela da tela de Pacientes.
 * Trata os três estados possíveis: carregando, lista vazia e erro de rede.
 */
async function carregarPacientes() {
  const corpoTabela = document.getElementById("tabela-pacientes");
  const areaEstado = document.getElementById("estado-pacientes");

  // Estado de carregamento, exibido enquanto a busca não termina.
  areaEstado.innerHTML = `<p class="carregando">Carregando pacientes...</p>`;
  corpoTabela.innerHTML = "";

  let pacientes;
  try {
    pacientes = await buscarPacientes();
    pacientesCarregados = pacientes;
  } catch (erro) {
    // Se a busca falhar (ex: JSON Server fora do ar), avisamos e paramos aqui.
    areaEstado.innerHTML = "";
    mostrarErro(erro.message);
    return;
  }

  // Busca terminou sem erro: limpa o estado de carregamento.
  areaEstado.innerHTML = "";

  renderizarTabelaPacientes();
}

/**
 * Aplica o filtro de status (todos/ativo/inativo) selecionado sobre
 * pacientesCarregados e desenha a tabela. Não busca nada no servidor —
 * só re-renderiza a partir dos dados já em memória.
 */
function renderizarTabelaPacientes() {
  const corpoTabela = document.getElementById("tabela-pacientes");
  const filtro = document.getElementById("filtro-status-paciente").value;

  const pacientesFiltrados = pacientesCarregados
    .filter((paciente) => {
      if (filtro === "ativo") return paciente.ativo === true;
      if (filtro === "inativo") return paciente.ativo === false;
      return true; // "todos"
    })
    // Ordena em ordem alfabética pelo nome (localeCompare respeita acentos do pt-BR).
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  if (pacientesCarregados.length === 0) {
    corpoTabela.innerHTML = `
      <tr>
        <td colspan="6" class="mensagem-vazia">Nenhum paciente cadastrado ainda.</td>
      </tr>
    `;
    return;
  }

  if (pacientesFiltrados.length === 0) {
    corpoTabela.innerHTML = `
      <tr>
        <td colspan="6" class="mensagem-vazia">Nenhum paciente encontrado para esse filtro.</td>
      </tr>
    `;
    return;
  }

  // Para cada paciente, monta uma linha de tabela com os dados e as ações disponíveis.
  const linhas = pacientesFiltrados.map((paciente) => {
    const textoStatus = paciente.ativo ? "Ativo" : "Inativo";
    const classeStatus = paciente.ativo ? "ativo" : "inativo";
    // O mesmo botão vira "Inativar" ou "Reativar" dependendo do estado atual.
    const textoBotaoAtivo = paciente.ativo ? "Inativar" : "Reativar";

    return `
      <tr>
        <td>${paciente.nome}</td>
        <td>${paciente.cpf}</td>
        <td>${paciente.telefone}</td>
        <td>${formatarDataBR(paciente.dataNascimento)}</td>
        <td><span class="badge ${classeStatus}">${textoStatus}</span></td>
        <td class="acoes-tabela">
          <button class="botao botao-secundario botao-pequeno" onclick="abrirEdicaoPaciente('${paciente.id}')">Editar</button>
          <button class="botao botao-secundario botao-pequeno" onclick="alternarAtivoPaciente('${paciente.id}')">${textoBotaoAtivo}</button>
        </td>
      </tr>
    `;
  });

  corpoTabela.innerHTML = linhas.join("");
}

// Sempre que o filtro de status mudar, re-renderiza sem buscar de novo no servidor.
document.getElementById("filtro-status-paciente").addEventListener("change", renderizarTabelaPacientes);

/* ============================================================
   MODAL DE CADASTRO / EDIÇÃO
   ============================================================ */

const modalPaciente = document.getElementById("modal-paciente");
const formPaciente = document.getElementById("form-paciente");
const tituloModalPaciente = document.getElementById("titulo-modal-paciente");

// Limpa o formulário e abre o modal em modo "novo paciente".
function abrirModalNovoPaciente() {
  formPaciente.reset();
  document.getElementById("paciente-id").value = "";
  tituloModalPaciente.textContent = "Novo paciente";
  modalPaciente.classList.remove("oculto");
}

// Preenche o formulário com os dados do paciente escolhido e abre o modal em modo "edição".
function abrirEdicaoPaciente(id) {
  const paciente = pacientesCarregados.find((p) => String(p.id) === String(id));

  document.getElementById("paciente-id").value = paciente.id;
  document.getElementById("paciente-nome").value = paciente.nome;
  document.getElementById("paciente-cpf").value = paciente.cpf;
  document.getElementById("paciente-telefone").value = paciente.telefone;
  document.getElementById("paciente-nascimento").value = paciente.dataNascimento;

  tituloModalPaciente.textContent = "Editar paciente";
  modalPaciente.classList.remove("oculto");
}

// Fecha o modal, usado tanto pelo botão "Cancelar" quanto após salvar com sucesso.
function fecharModalPaciente() {
  modalPaciente.classList.add("oculto");
}

// Liga o botão "+ Novo paciente" à abertura do modal em modo criação.
document.getElementById("btn-novo-paciente").addEventListener("click", abrirModalNovoPaciente);

// Liga o botão "Cancelar" do formulário ao fechamento do modal.
document.getElementById("btn-cancelar-paciente").addEventListener("click", fecharModalPaciente);

/*================ENVIO DO FORMULÁRIO=====================*/
/*             (criar ou editar paciente) */
formPaciente.addEventListener("submit", async function (event) {
  //Impede o navegador de recarregar a pagina ao dar submit.
  event.preventDefault()

  //Lê os valores digitados
  const idDigitado = document.getElementById("paciente-id").value
  const nome = document.getElementById("paciente-nome").value.trim()
  const cpf = document.getElementById("paciente-cpf").value.trim()
  const telefone = document.getElementById("paciente-telefone").value.trim()
  const dataNascimento = document.getElementById("paciente-nascimento").value

  //Se o campo oculto tem um valor, estamos editando, senão, é uma paciente novo.
  // O id é mantido como string, pois o JSON Server pode gerar ids não numéricos.
  const estaEditando = idDigitado !== ''
  const idSendoEditado = estaEditando ? idDigitado : null

  //validação: nenhum cmapo pode ficar vazio
  if(nome === '' || cpf === '' || telefone === '' || dataNascimento === ''){
    mostrarErro("Preencha todos os campos antes de salvar.")
    return
  }

  //validação: CPF deve estar com a estrutura certa
  if(!cpfEstaCompleto(cpf)){
    mostrarErro("O CPF precisa estar completo (ex: 000.000.000-00)")
    return
  }

  //validação: telefone deve estar com a estrutura certa (DDD + 9 dígitos)
  if(!telefoneEstaCompleto(telefone)){
    mostrarErro("O telefone precisa estar completo, com DDD (ex: (00) 00000-0000).")
    return
  }

  //validação: CPF não pode ser duplicado, ignorando próprio registro em edição
  const cpfDuplicado = pacientesCarregados.some(
    (p) => p.cpf === cpf && String(p.id) !== String(idSendoEditado)
  )
  if(cpfDuplicado){
    mostrarErro("Já existe um paciente cadastrado com esse CPF")
    return
  }

  //validação: data de nascimento não pode ser futura
  const hoje = new Date().toISOString().split("T")[0] // formato "AAAA-MM-DD", igual ao input
  if(dataNascimento > hoje){
    mostrarErro("A data de nscimento não pode ser uma data futura")
    return
  }

  //Monta o objeto que será enviado ao servidor
  const dadosPaciente = {
    nome,
    cpf,
    telefone,
    dataNascimento,
    //Todo paciente novo entra como ativo, na edição, mantemos o valor que já existia
    ativo: estaEditando
      ? pacientesCarregados.find((p) => String(p.id) === String(idSendoEditado)).ativo
      : true,
  }

  //Chama a API: cria ou atualiza, dependendo do modo
  try{
    if(estaEditando){
      await atualizarPaciente(idSendoEditado, dadosPaciente)
    } else {
      await criarPaciente(dadosPaciente)
    }
  } catch (erro){
    mostrarErro(erro.message)
    return
  }

  //Sucesso: fecha o modal, recarrega a tabela e avisa o usuário
  fecharModalPaciente()
  await carregarPacientes()
  mostrarSucesso("Paciente salvo com sucesso")
})

/*==============INATIVAR/REATIVAR PACIENTE===============*/

async function alternarAtivoPaciente(id){
  const paciente = pacientesCarregados.find((p) => String(p.id) === String(id))

  //Mensagem de confirmação muda conforme o estado atual do paciente
  const acao = paciente.ativo ? "inativar" : "reativar"
  const confirmado = await confirmarAcao(`Deseja realmente ${acao} este paciente?`)

  if(!confirmado){
    return //usuário cancelou, não faz nada
  }

  //Monta o objeto completo 
  const dadosAtualizados = {
    nome: paciente.nome,
    cpf: paciente.cpf,
    telefone: paciente.telefone,
    dataNascimento: paciente.dataNascimento,
    ativo: !paciente.ativo,
  }

  try{
    await atualizarPaciente(id, dadosAtualizados)
  } catch(erro){
    mostrarErro(erro.message)
    return
  }

  await carregarPacientes()
  mostrarSucesso(`Paciente ${acao === "inativar" ? "inativado" : "reativado"} com sucesso`)
}
// Carrega a tabela assim que a página é aberta.
carregarPacientes();
