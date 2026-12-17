$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:3000"
$adminUrl = "$baseUrl/admin/appointments"
$tutorUrl = "$baseUrl/appointments/my"

$script:aprovados = 0
$script:reprovados = 0
$script:ignorados = 0

function Testar {
    param(
        [string]$Nome,
        [scriptblock]$Teste
    )

    try {
        & $Teste
        $script:aprovados++

        Write-Host "[PASSOU] $Nome" -ForegroundColor Green
    }
    catch {
        $script:reprovados++

        Write-Host "[FALHOU] $Nome" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Yellow
    }
}

function Ignorar {
    param([string]$Nome)

    $script:ignorados++

    Write-Host "[IGNORADO] $Nome" -ForegroundColor Yellow
}

function Verificar {
    param(
        [bool]$Condicao,
        [string]$Mensagem
    )

    if (-not $Condicao) {
        throw $Mensagem
    }
}

function Autenticar {
    param([string]$Papel)

    Write-Host ""
    Write-Host "Login da conta $Papel" -ForegroundColor Cyan

    $email = Read-Host "E-mail"
    $senhaSegura = Read-Host "Senha" -AsSecureString

    $credencial = New-Object System.Net.NetworkCredential(
        "",
        $senhaSegura
    )

    $body = @{
        email = $email.Trim().ToLower()
        password = $credencial.Password
    } | ConvertTo-Json

    try {
        $login = Invoke-RestMethod `
            -Uri "$baseUrl/auth/login" `
            -Method Post `
            -ContentType "application/json" `
            -Body $body

        Verificar `
            ($login.user.papel -eq $Papel) `
            "A conta informada nao possui o papel $Papel."

        Verificar `
            (-not [string]::IsNullOrWhiteSpace($login.accessToken)) `
            "Token nao retornado."

        return @{
            Authorization = "Bearer $($login.accessToken)"
        }
    }
    finally {
        Remove-Variable body, credencial, senhaSegura `
            -ErrorAction SilentlyContinue
    }
}

function Consultar {
    param(
        [string]$Url,
        [hashtable]$Headers
    )

    $resposta = Invoke-RestMethod `
        -Uri $Url `
        -Method Get `
        -Headers $Headers

    return $resposta
}

function ObterStatus {
    param(
        [string]$Url,
        [hashtable]$Headers = @{},
        [string]$Metodo = "Get",
        [string]$Body = ""
    )

    try {
        $parametros = @{
            Uri = $Url
            Method = $Metodo
            Headers = $Headers
            UseBasicParsing = $true
            ErrorAction = "Stop"
        }

        if ($Body) {
            $parametros.Body = $Body
            $parametros.ContentType = "application/json"
        }

        $resposta = Invoke-WebRequest @parametros

        return [int]$resposta.StatusCode
    }
    catch {
        if ($null -eq $_.Exception.Response) {
            throw
        }

        return [int]$_.Exception.Response.StatusCode
    }
}

$solicitacoesUrl = "$baseUrl/solicitations"
$adminSolicitacoesUrl = "$baseUrl/admin/solicitations"

$marca = "TESTE AUTOMATIZADO RF04 - " +
    (Get-Date -Format "yyyyMMdd-HHmmss") +
    "-" + ([guid]::NewGuid().ToString("N").Substring(0, 8))

function Enviar {
    param(
        [string]$Url,
        [hashtable]$Headers,
        [string]$Metodo,
        [hashtable]$Dados
    )

    $json = $Dados | ConvertTo-Json -Depth 10

    try {
        $resposta = Invoke-RestMethod `
            -Uri $Url `
            -Headers $Headers `
            -Method $Metodo `
            -ContentType "application/json" `
            -Body $json

        return $resposta
    }
    catch {
        if ($_.ErrorDetails.Message) {
            Write-Host ""
            Write-Host "Resposta do backend:" `
                -ForegroundColor Yellow

            Write-Host $_.ErrorDetails.Message
        }

        throw
    }
}

function Etapa {
    param(
        [string]$Nome,
        [scriptblock]$Acao
    )

    $falhasAntes = $script:reprovados

    Testar $Nome $Acao

    if ($script:reprovados -gt $falhasAntes) {
        throw "Fluxo interrompido para evitar alteracoes indevidas."
    }
}

function VerificarSolicitacao {
    param(
        [string]$Id,
        [string]$StatusEsperado
    )

    $detalhe = Consultar `
        "$adminSolicitacoesUrl/$Id" `
        $adminHeaders

    Verificar `
        ($detalhe.status -eq $StatusEsperado) `
        "Solicitacao deveria estar $StatusEsperado."

    $ultimoHistorico = $detalhe.historicos |
        Select-Object -Last 1

    Verificar `
        ($ultimoHistorico.statusNovo -eq $StatusEsperado) `
        "Historico nao corresponde ao status esperado."
}

function CriarSolicitacaoTeste {
    param([string]$Identificacao)

    $nova = Enviar `
        $solicitacoesUrl `
        $tutorHeaders `
        "Post" `
        @{
            animalId = $animal.id
            servicoId = $servico.id
            observacoes = "$marca - $Identificacao"
        }

    Write-Host "Solicitacao criada: $($nova.protocolo)"

    Verificar `
        (-not [string]::IsNullOrWhiteSpace($nova.id)) `
        "Solicitacao sem ID."

    Verificar `
        ($nova.status -eq "PENDENTE") `
        "Status inicial incorreto."

    return $nova
}

function AprovarSolicitacao {
    param([string]$Id)

    $null = Enviar `
        "$adminSolicitacoesUrl/$Id/status" `
        $adminHeaders `
        "Patch" `
        @{
            status = "APROVADA"
            observacao = $marca
        }

    VerificarSolicitacao $Id "APROVADA"
}

function DadosAgendamento {
    param(
        [string]$SolicitacaoId,
        [string]$HoraInicio,
        [string]$HoraFim
    )

    return @{
        solicitacaoId = $SolicitacaoId
        data = $dataTeste
        horaInicio = $HoraInicio
        horaFim = $HoraFim
        local = $marca
        responsavelUsuarioId = $responsavel.id
    }
}

function CriarAgendamentoTeste {
    param(
        [string]$SolicitacaoId,
        [string]$HoraInicio,
        [string]$HoraFim
    )

    $dados = DadosAgendamento `
        $SolicitacaoId `
        $HoraInicio `
        $HoraFim

    $novo = Enviar `
        $adminUrl `
        $adminHeaders `
        "Post" `
        $dados

    Verificar `
        (-not [string]::IsNullOrWhiteSpace($novo.id)) `
        "Agendamento sem ID."

    Verificar `
        ($novo.status -eq "AGENDADO") `
        "Status inicial do agendamento incorreto."

    return $novo
}

function AlterarStatusTeste {
    param(
        [string]$Id,
        [string]$NovoStatus,
        [string]$Motivo = ""
    )

    $dados = @{
        status = $NovoStatus
    }

    if ($Motivo) {
        $dados.motivoCancelamento = $Motivo
    }

    $resultado = Enviar `
        "$adminUrl/$Id/status" `
        $adminHeaders `
        "Patch" `
        $dados

    Verificar `
        ($resultado.status -eq $NovoStatus) `
        "Status do agendamento nao atualizado."

    return $resultado
}

Clear-Host

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " RF04 - FLUXO INTEGRADO COMPLETO" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

Write-Host ""
Write-Host "Identificacao: $marca"

Write-Host "ATENCAO: execute somente em ambiente de testes." `
    -ForegroundColor Yellow

Write-Host "Este script cria 2 solicitacoes e 4 agendamentos."
Write-Host "Os registros permanecerao no banco."
Write-Host "Os registros serao contabilizados nos relatorios."
Write-Host "Nenhum registro anterior sera alterado."
Write-Host "Em caso de falha, investigue antes de executar novamente."

$confirmacao = Read-Host "Digite SIM para continuar"

if ($confirmacao -ne "SIM") {
    Write-Host "Execucao cancelada."
    exit 0
}

try {
    $adminHeaders = Autenticar "ADMIN"
    $tutorHeaders = Autenticar "TUTOR"

    $animais = @(
        Consultar "$baseUrl/animals/my-animals" $tutorHeaders |
            Where-Object { $_.ativo -eq $true }
    )

    $servicos = @(
        Consultar "$baseUrl/services" $tutorHeaders |
            Where-Object { $_.ativo -eq $true }
    )

    $opcoes = Consultar `
        "$adminUrl/responsaveis" `
        $adminHeaders

    Verificar `
        ($animais.Count -gt 0) `
        "Nenhum animal ativo disponivel."

    Verificar `
        ($servicos.Count -gt 0) `
        "Nenhum servico ativo disponivel."

    $animal = $animais | Select-Object -First 1

    $servico = $servicos |
        Where-Object {
            $_.nome -match "vacina"
        } |
        Select-Object -First 1

    if (-not $servico) {
        $servico = $servicos |
            Select-Object -First 1
    }

    $responsavel = $opcoes.responsaveis |
        Where-Object { $_.papel -eq "ADMIN" } |
        Select-Object -First 1

    Verificar `
        ($null -ne $responsavel) `
        "Nenhum administrador responsavel disponivel."

# Procura um dia realmente livre.
$dataTeste = $null

$todosAgendamentos = @(
    Consultar $adminUrl $adminHeaders
)

for ($i = 1; $i -le 30; $i++) {
    $dia = (Get-Date).AddDays($i).ToString("yyyy-MM-dd")

    $inicioDia = [DateTimeOffset]::Parse(
        "${dia}T00:00:00-03:00"
    )

    $fimDia = $inicioDia.AddDays(1)

    $existentes = @(
        $todosAgendamentos | Where-Object {
            $inicioExistente = [DateTimeOffset]::Parse(
                [string]$_.inicio
            )

            $fimExistente = [DateTimeOffset]::Parse(
                [string]$_.fim
            )

            $inicioExistente -lt $fimDia -and
            $fimExistente -gt $inicioDia
        }
    )

    if ($existentes.Count -eq 0) {
        $dataTeste = $dia
        break
    }
}

Verificar `
    ($null -ne $dataTeste) `
    "Nenhum dia livre encontrado."

    Write-Host ""
    Write-Host "Animal: $($animal.nome)"
    Write-Host "Servico: $($servico.nome)"
    Write-Host "Responsavel: $($responsavel.nome)"
    Write-Host "Data de teste: $dataTeste"
    Write-Host ""

    # ========================================
    # CRIACAO E APROVACAO
    # ========================================

    Etapa "01 - Criar primeira solicitacao" {
        $script:solicitacao1 = CriarSolicitacaoTeste "A"
    }

    Etapa "02 - Historico inicial registrado" {
        VerificarSolicitacao $solicitacao1.id "PENDENTE"
    }

    Etapa "03 - Aprovar primeira solicitacao" {
        AprovarSolicitacao $solicitacao1.id
    }

    Etapa "04 - Criar segunda solicitacao" {
        $script:solicitacao2 = CriarSolicitacaoTeste "B"

        Verificar `
            ($solicitacao1.id -ne $solicitacao2.id) `
            "Solicitacoes com IDs iguais."

        Verificar `
            ($solicitacao1.protocolo -ne $solicitacao2.protocolo) `
            "Protocolos duplicados."
    }

    Etapa "05 - Aprovar segunda solicitacao" {
        AprovarSolicitacao $solicitacao2.id
    }

    # ========================================
    # RN32 E INTEGRACAO
    # ========================================

    Etapa "06 - Criar agendamento com responsavel" {
        $script:agendamento1 = CriarAgendamentoTeste `
            $solicitacao1.id "08:00" "09:00"

        Verificar `
            ($agendamento1.responsavelUsuarioId -eq $responsavel.id) `
            "Responsavel incorreto."
    }

    Etapa "07 - Solicitacao atualizada para AGENDADA" {
        VerificarSolicitacao $solicitacao1.id "AGENDADA"
    }

    Etapa "08 - Agendamento duplicado bloqueado" {
        $dados = DadosAgendamento `
            $solicitacao1.id "10:00" "11:00"

        $status = ObterStatus `
            $adminUrl `
            $adminHeaders `
            "Post" `
            ($dados | ConvertTo-Json)

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    # ========================================
    # RN33 - CONFLITOS
    # ========================================

    Etapa "09 - Conflito de horario identico bloqueado" {
        $dados = DadosAgendamento `
            $solicitacao2.id "08:00" "09:00"

        $status = ObterStatus `
            $adminUrl `
            $adminHeaders `
            "Post" `
            ($dados | ConvertTo-Json)

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    Etapa "10 - Conflito parcial bloqueado" {
        $dados = DadosAgendamento `
            $solicitacao2.id "08:30" "09:30"

        $status = ObterStatus `
            $adminUrl `
            $adminHeaders `
            "Post" `
            ($dados | ConvertTo-Json)

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    Etapa "11 - Conflito nao altera solicitacao" {
        VerificarSolicitacao $solicitacao2.id "APROVADA"
    }

    Etapa "12 - Horario consecutivo permitido" {
        $script:agendamento2 = CriarAgendamentoTeste `
            $solicitacao2.id "09:00" "10:00"

        VerificarSolicitacao $solicitacao2.id "AGENDADA"
    }

    # ========================================
    # CONSULTA DO TUTOR
    # ========================================

    Etapa "13 - Tutor visualiza seus novos agendamentos" {
        $lista = @(
            Consultar $tutorUrl $tutorHeaders
        )

        $ids = @(
            $lista | ForEach-Object { $_.id }
        )

        Verificar `
            ($agendamento1.id -in $ids) `
            "Primeiro agendamento ausente."

        Verificar `
            ($agendamento2.id -in $ids) `
            "Segundo agendamento ausente."
    }

    Etapa "14 - Tutor detalha o agendamento correto" {
        $detalhe = Consultar `
            "$tutorUrl/$($agendamento1.id)" `
            $tutorHeaders

        Verificar `
            ($detalhe.id -eq $agendamento1.id) `
            "ID incorreto."

        Verificar `
            ($detalhe.solicitacao.protocolo -eq $solicitacao1.protocolo) `
            "Protocolo incorreto."

        Verificar `
            ($detalhe.status -eq "AGENDADO") `
            "Status incorreto."
    }

    Etapa "15 - Privacidade do detalhamento" {
        $detalhe = Consultar `
            "$tutorUrl/$($agendamento1.id)" `
            $tutorHeaders

        $json = $detalhe | ConvertTo-Json -Depth 20

        $campos = @(
            "senhaHash",
            "email",
            "cpf",
            "telefone",
            "observacoes",
            "organizacaoId",
            "criadoPorId"
        )

        foreach ($campo in $campos) {
            Verificar `
                ($json -notmatch ('"' + $campo + '"\s*:')) `
                "Campo interno exposto: $campo"
        }
    }

    # ========================================
    # CONFIRMACAO E CANCELAMENTO
    # ========================================

    Etapa "16 - Confirmar primeiro agendamento" {
        $null = AlterarStatusTeste `
            $agendamento1.id "CONFIRMADO"

        VerificarSolicitacao $solicitacao1.id "AGENDADA"
    }

    Etapa "17 - Cancelamento sem motivo bloqueado" {
        $status = ObterStatus `
            "$adminUrl/$($agendamento1.id)/status" `
            $adminHeaders `
            "Patch" `
            '{"status":"CANCELADO"}'

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    Etapa "18 - Cancelar com motivo" {
        $cancelado = AlterarStatusTeste `
            $agendamento1.id `
            "CANCELADO" `
            "$marca - Cancelamento"

        $detalhe = Consultar `
            "$tutorUrl/$($agendamento1.id)" `
            $tutorHeaders

        Verificar `
            ($detalhe.status -eq "CANCELADO") `
            "Cancelamento nao visivel ao tutor."

        Verificar `
            ($detalhe.motivoCancelamento -eq "$marca - Cancelamento") `
            "Motivo nao registrado."

        Verificar `
            ($null -ne $detalhe.canceladoEm) `
            "Data do cancelamento ausente."
    }

    Etapa "19 - Solicitacao retorna para APROVADA" {
        VerificarSolicitacao $solicitacao1.id "APROVADA"
    }

    Etapa "20 - Reagendar apos cancelamento" {
        $script:agendamento3 = CriarAgendamentoTeste `
            $solicitacao1.id "08:00" "09:00"

        VerificarSolicitacao $solicitacao1.id "AGENDADA"
    }

    # ========================================
    # NAO COMPARECIMENTO
    # ========================================

    Etapa "21 - Registrar nao comparecimento" {
        $null = AlterarStatusTeste `
            $agendamento2.id "NAO_COMPARECEU"

        VerificarSolicitacao $solicitacao2.id "APROVADA"
    }

    Etapa "22 - Reagendar apos nao comparecimento" {
        $script:agendamento4 = CriarAgendamentoTeste `
            $solicitacao2.id "09:00" "10:00"

        VerificarSolicitacao $solicitacao2.id "AGENDADA"
    }

    # ========================================
    # RN34 - REALIZACAO
    # ========================================

    Etapa "23 - Realizar primeiro atendimento" {
        $null = AlterarStatusTeste `
            $agendamento3.id "REALIZADO"
    }

    Etapa "24 - Solicitacao concluida automaticamente" {
        VerificarSolicitacao $solicitacao1.id "CONCLUIDA"
    }

    Etapa "25 - Realizar segundo atendimento" {
        $null = AlterarStatusTeste `
            $agendamento4.id "REALIZADO"

        VerificarSolicitacao $solicitacao2.id "CONCLUIDA"
    }

    Etapa "26 - Agendamento realizado nao pode ser alterado" {
        $status = ObterStatus `
            "$adminUrl/$($agendamento3.id)/status" `
            $adminHeaders `
            "Patch" `
            '{"status":"CONFIRMADO"}'

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    Etapa "27 - Agendamento cancelado nao pode ser reativado" {
        $status = ObterStatus `
            "$adminUrl/$($agendamento1.id)/status" `
            $adminHeaders `
            "Patch" `
            '{"status":"CONFIRMADO"}'

        Verificar `
            ($status -eq 400) `
            "Esperado HTTP 400. Recebido $status."
    }

    Etapa "28 - Tutor visualiza atendimento realizado" {
        $detalhe = Consultar `
            "$tutorUrl/$($agendamento3.id)" `
            $tutorHeaders

        Verificar `
            ($detalhe.status -eq "REALIZADO") `
            "Status final incorreto."

        Verificar `
            ($detalhe.solicitacao.status -eq "CONCLUIDA") `
            "Solicitacao nao concluida."
    }

    Etapa "29 - Historico completo da primeira solicitacao" {
        $detalhe = Consultar `
            "$adminSolicitacoesUrl/$($solicitacao1.id)" `
            $adminHeaders

        $esperados = @(
            "PENDENTE",
            "APROVADA",
            "AGENDADA",
            "AGENDADA",
            "APROVADA",
            "AGENDADA",
            "CONCLUIDA"
        )

        $registrados = @(
            $detalhe.historicos |
                ForEach-Object { $_.statusNovo }
        )

        Verificar `
            (($registrados -join ",") -eq ($esperados -join ",")) `
            "Sequencia do historico incorreta."
    }

    Etapa "30 - Historico completo da segunda solicitacao" {
        $detalhe = Consultar `
            "$adminSolicitacoesUrl/$($solicitacao2.id)" `
            $adminHeaders

        $esperados = @(
            "PENDENTE",
            "APROVADA",
            "AGENDADA",
            "APROVADA",
            "AGENDADA",
            "CONCLUIDA"
        )

        $registrados = @(
            $detalhe.historicos |
                ForEach-Object { $_.statusNovo }
        )

        Verificar `
            (($registrados -join ",") -eq ($esperados -join ",")) `
            "Sequencia do historico incorreta."
    }
}
catch {
    Write-Host ""
    Write-Host "EXECUCAO INTERROMPIDA" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Yellow

    if ($script:reprovados -eq 0) {
        $script:reprovados++
    }
}
finally {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " RESULTADO FINAL" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan

    Write-Host "Identificacao: $marca"

    if ($solicitacao1) {
        Write-Host "Protocolo A: $($solicitacao1.protocolo)"
    }

    if ($solicitacao2) {
        Write-Host "Protocolo B: $($solicitacao2.protocolo)"
    }

    Write-Host "Aprovados: $script:aprovados" -ForegroundColor Green
    Write-Host "Reprovados: $script:reprovados" -ForegroundColor Red
    Write-Host "Total planejado: 30"

    Remove-Variable adminHeaders, tutorHeaders `
        -ErrorAction SilentlyContinue
}

if ($script:reprovados -gt 0) {
    exit 1
}

Write-Host "Fluxo completo aprovado!" -ForegroundColor Green

exit 0